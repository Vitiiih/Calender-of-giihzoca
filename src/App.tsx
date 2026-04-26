import * as React from "react";
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { 
  isSameDay, 
  parseISO,
  format
} from "date-fns";
import { ptBR, enUS, es, fr, it, de } from "date-fns/locale";
import { 
  CalendarDays,
  DollarSign,
  TrendingUp,
  Share2
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  signOut, 
  linkWithPopup,
  User as FirebaseUser,
  GoogleAuthProvider,
  FacebookAuthProvider,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  ConfirmationResult,
  linkWithCredential,
  EmailAuthProvider,
  PhoneAuthProvider
} from "firebase/auth";
import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot, 
  updateDoc,
  query,
  collection,
  where
} from "./lib/firestoreProxy";
import { auth, db, googleProvider, facebookProvider } from "./firebase";
import socket from "./lib/socket";
import { cn, USER_COLORS } from "./lib/utils";
import { translations, Language } from "./translations";

// --- New Imports ---
import { User, CalendarData, WorkDay, Expense, Income, FinanceRecord } from "./types";
import { LoginScreen } from "./components/LoginScreen";
import { PendingScreen } from "./components/PendingScreen";
import { CalendarView } from "./components/CalendarView";
import { FinanceView } from "./components/FinanceView";
import { GoalsView } from "./components/GoalsView";
import { ShareView } from "./components/ShareView";
import { DayModal } from "./components/DayModal";
import { Settings as SettingsComponent } from "./components/Settings";

export default function App() {
  const [language, setLanguage] = useState<Language>(() => {
    const saved = localStorage.getItem("worksync_language");
    if (saved) return saved as Language;
    
    const browserLang = navigator.language.split('-')[0];
    const supportedLanguages: Language[] = ['pt', 'en', 'es', 'fr', 'it', 'de'];
    if (supportedLanguages.includes(browserLang as Language)) {
      return browserLang as Language;
    }
    return "pt";
  });

  const t = useCallback((key: keyof (typeof translations)['pt']) => {
    const langObj = translations[language] || translations.pt;
    const value = (langObj as any)[key] || (translations.pt as any)[key];
    return typeof value === 'string' ? value : String(key);
  }, [language]);

  const currentLocale = useMemo(() => {
    const locales: Record<Language, any> = { pt: ptBR, en: enUS, es: es, fr: fr, it: it, de: de };
    return locales[language] || ptBR;
  }, [language]);

  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem("worksync_user");
    if (!saved) return null;
    try {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed === 'object' && parsed.id) return parsed as User;
    } catch (e) {
      console.error("Error parsing user from localStorage", e);
    }
    return null;
  });

  const [calendarId, setCalendarId] = useState<string>(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const urlId = urlParams.get("calendarId");
    if (urlId) {
      localStorage.setItem("worksync_calendar_id", urlId);
      return urlId;
    }
    const saved = localStorage.getItem("worksync_calendar_id");
    if (saved && saved !== "default-calendar") return saved;
    const newId = `cal_${Date.now().toString(36)}_${Math.random().toString(36).substring(2, 9)}`;
    localStorage.setItem("worksync_calendar_id", newId);
    return newId;
  });

  const [calendarData, setCalendarData] = useState<CalendarData>({
    id: calendarId,
    name: "Meu Calendário",
    workDays: [],
    expenses: [],
    templates: []
  });

  const [calendarMode, setCalendarMode] = useState<"work" | "expenses">("work");
  const [activeTab, setActiveTab] = useState<"calendar" | "finance" | "share" | "goals" | "settings">("calendar");
  const [direction, setDirection] = useState(0);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [inviteError, setInviteError] = useState<string | null>(null);

  // --- Invitation Logic ---
  const handleValidateInvite = useCallback(async (code: string) => {
    setIsLoading(true);
    setInviteError(null);
    try {
      const inviteDoc = await getDoc(doc(db, "invites", code));
      if (inviteDoc.exists()) {
        const inviteData = inviteDoc.data();
        const calId = inviteData.calendarId;
        setCalendarId(calId);
        localStorage.setItem("worksync_calendar_id", calId);
        return true;
      } else {
        setInviteError(t('invalid_invite_code'));
        return false;
      }
    } catch (error) {
      console.error("Invite error:", error);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const inviteCode = urlParams.get("invite");
    if (inviteCode) {
      handleValidateInvite(inviteCode).then(success => {
        if (success) {
          const newUrl = window.location.pathname;
          window.history.replaceState({}, '', newUrl);
        }
      });
    }
  }, [handleValidateInvite]);

  // --- Firebase Auth ---

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fUser) => {
      setFirebaseUser(fUser);
      setIsAuthLoading(false);

      if (fUser) {
        const userDoc = await getDoc(doc(db, "users", fUser.uid));
        if (userDoc.exists()) {
          const userData = userDoc.data() as User;
          setUser(userData);
          if (userData.language) {
            setLanguage(userData.language);
            localStorage.setItem("worksync_language", userData.language);
          }
          localStorage.setItem("worksync_user", JSON.stringify(userData));
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const getAuthErrorMessage = (error: any, defaultMsg: string) => {
    if (error?.code === 'auth/operation-not-allowed') {
      return "Operação não permitida: Você precisa ativar este provedor de login (Google, E-mail, Facebook ou Telefone) lá no Console do Firebase em 'Authentication' > 'Sign-in method'.";
    }
    if (error?.code === 'auth/popup-closed-by-user') {
      return "Login cancelado pelo usuário.";
    }
    if (error?.code === 'auth/account-exists-with-different-credential') {
      return "Erro: Esse e-mail já está sendo usado por outro provedor. Tente fazer login usando o Google ou o E-mail em vez do Facebook.";
    }
    if (error?.code === 'auth/popup-blocked') {
      return "Erro: O pop-up foi bloqueado pelo seu navegador. Por favor, permita pop-ups para este site.";
    }
    if (error?.code === 'auth/unauthorized-domain') {
      return "Erro de domínio: Este site não está autorizado no Firebase. Adicione o link atual nos 'Domínios Autorizados' lá no Firebase Console.";
    }
    return `${defaultMsg} Detalhe: ${error?.message || "Erro desconhecido"}`;
  };

  const handleSocialLogin = async (provider: GoogleAuthProvider | FacebookAuthProvider) => {
    setIsLoading(true);
    try {
      const result = await signInWithPopup(auth, provider);
      const fUser = result.user;
      
      const userDoc = await getDoc(doc(db, "users", fUser.uid));
      if (!userDoc.exists()) {
        const newUser: User = {
          id: fUser.uid,
          name: fUser.displayName || "Usuário",
          color: USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)],
          syncTheme: true,
          darkMode: false,
          firebaseUid: fUser.uid
        };
        await setDoc(doc(db, "users", fUser.uid), newUser);
        setUser(newUser);
      } else {
        setUser(userDoc.data() as User);
      }
    } catch (error: any) {
      console.error("Login error:", error);
      alert(getAuthErrorMessage(error, "Erro ao fazer login. Verifique as configurações do Firebase."));
    } finally {
      setIsLoading(false);
    }
  };

  const handleLinkAccount = async (provider: GoogleAuthProvider | FacebookAuthProvider) => {
    if (!user) return;
    try {
      let fUser = auth.currentUser;
      if (!fUser) {
        const result = await signInWithPopup(auth, provider);
        fUser = result.user;
      } else {
        const result = await linkWithPopup(fUser, provider);
        fUser = result.user;
      }
      
      const updatedUser = { ...user, firebaseUid: fUser.uid };
      if (!updatedUser.name || updatedUser.name === "U" || updatedUser.name === "Usuário") {
        updatedUser.name = fUser.displayName || updatedUser.name;
      }
      setUser(updatedUser);
      await setDoc(doc(db, "users", fUser.uid), updatedUser);
      localStorage.setItem("worksync_user", JSON.stringify(updatedUser));
      return true;
    } catch (error: any) {
      console.error("Linking error:", error);
      alert(getAuthErrorMessage(error, "Erro ao conectar à nuvem."));
      return false;
    }
  };

  const handleLinkEmail = async (email: string, pass: string) => {
    if (!user) return false;
    try {
      let fUser = auth.currentUser;
      if (!fUser) {
        const result = await createUserWithEmailAndPassword(auth, email, pass).catch(async (e) => {
          if (e.code === 'auth/email-already-in-use') {
            return await signInWithEmailAndPassword(auth, email, pass);
          }
          throw e;
        });
        fUser = result.user;
      } else {
        const credential = EmailAuthProvider.credential(email, pass);
        const result = await linkWithCredential(fUser, credential);
        fUser = result.user;
      }

      const updatedUser = { ...user, firebaseUid: fUser.uid };
      setUser(updatedUser);
      await setDoc(doc(db, "users", fUser.uid), updatedUser);
      localStorage.setItem("worksync_user", JSON.stringify(updatedUser));
      return true;
    } catch (error: any) {
      console.error("Email linking error:", error);
      alert(getAuthErrorMessage(error, "Erro ao conectar E-mail."));
      return false;
    }
  };

  const handleLinkPhone = async (phoneNumber: string, appVerifier: RecaptchaVerifier) => {
    try {
      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
      return confirmationResult;
    } catch (error: any) {
      console.error("Phone linking error:", error);
      alert(getAuthErrorMessage(error, "Erro ao enviar SMS para o telefone."));
      return null;
    }
  };

  const handleVerifyLinkCode = async (confirmationResult: ConfirmationResult, code: string) => {
    if (!user) return false;
    try {
      const result = await confirmationResult.confirm(code);
      let fUser = result.user;

      if (auth.currentUser && auth.currentUser.uid !== fUser.uid) {
        const credential = PhoneAuthProvider.credential(confirmationResult.verificationId, code);
        const linkResult = await linkWithCredential(auth.currentUser, credential);
        fUser = linkResult.user;
      }
      
      const updatedUser = { ...user, firebaseUid: fUser.uid };
      setUser(updatedUser);
      await setDoc(doc(db, "users", fUser.uid), updatedUser);
      localStorage.setItem("worksync_user", JSON.stringify(updatedUser));
      return true;
    } catch (error: any) {
      console.error("Code verification error:", error);
      alert(getAuthErrorMessage(error, "Código de verificação falhou."));
      return false;
    }
  };

  const handleLogout = useCallback(() => {
    setUser(null);
    localStorage.removeItem("worksync_user");
  }, []);

  const handleEmailLogin = async (email: string, pass: string, isSignUp: boolean) => {
    setIsLoading(true);
    try {
      let result;
      if (isSignUp) {
        result = await createUserWithEmailAndPassword(auth, email, pass);
      } else {
        result = await signInWithEmailAndPassword(auth, email, pass);
      }
      const fUser = result.user;
      const userDoc = await getDoc(doc(db, "users", fUser.uid));
      if (!userDoc.exists()) {
        const newUser: User = {
          id: fUser.uid,
          name: email.split('@')[0],
          color: USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)],
          syncTheme: true,
          darkMode: false,
          firebaseUid: fUser.uid
        };
        await setDoc(doc(db, "users", fUser.uid), newUser);
        setUser(newUser);
      } else {
        setUser(userDoc.data() as User);
      }
    } catch (error: any) {
      console.error("Email login error:", error);
      alert(getAuthErrorMessage(error, "Erro de autenticação por e-mail."));
    } finally {
      setIsLoading(false);
    }
  };

  const handlePhoneLogin = async (phoneNumber: string, appVerifier: RecaptchaVerifier) => {
    setIsLoading(true);
    try {
      const confirmationResult = await signInWithPhoneNumber(auth, phoneNumber, appVerifier);
      return confirmationResult;
    } catch (error: any) {
      console.error("Phone login error:", error);
      alert(getAuthErrorMessage(error, "Erro no login por telefone."));
      return null;
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async (confirmationResult: ConfirmationResult, code: string) => {
    setIsLoading(true);
    try {
      const result = await confirmationResult.confirm(code);
      const fUser = result.user;
      const userDoc = await getDoc(doc(db, "users", fUser.uid));
      if (!userDoc.exists()) {
        const newUser: User = {
          id: fUser.uid,
          name: "Usuário",
          color: USER_COLORS[Math.floor(Math.random() * USER_COLORS.length)],
          syncTheme: true,
          darkMode: false,
          firebaseUid: fUser.uid
        };
        await setDoc(doc(db, "users", fUser.uid), newUser);
        setUser(newUser);
      } else {
        setUser(userDoc.data() as User);
      }
    } catch (error: any) {
      console.error("Code verification error:", error);
      alert(getAuthErrorMessage(error, "Falha ao validar o código."));
    } finally {
      setIsLoading(false);
    }
  };

  const handleTabChange = (newTab: "calendar" | "finance" | "share" | "goals" | "settings") => {
    const allTabs: ("calendar" | "finance" | "goals" | "share" | "settings")[] = ["calendar", "finance", "goals", "share", "settings"];
    const availableTabs = allTabs.filter(t => t !== 'goals' || user?.showGoals);
    const newIndex = availableTabs.indexOf(newTab);
    const currentIndex = availableTabs.indexOf(activeTab as any);
    
    if (newIndex !== -1 && currentIndex !== -1) {
      setDirection(newIndex > currentIndex ? 1 : -1);
    }
    setActiveTab(newTab);
  };

  const primaryColor = useMemo(() => {
    if (!user) return "#2563eb"; 
    return user.syncTheme ? user.color : (user.themeColor || "#2563eb");
  }, [user]);

  const isDarkMode = user ? (user.darkMode || false) : true;

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);

  // --- Data Sync ---

  useEffect(() => {
    if (!calendarId) return;

    // Listen to calendar metadata
    const unsubMeta = onSnapshot(doc(db, "calendars", calendarId), (doc) => {
      if (doc.exists()) {
        const data = doc.data();
        setCalendarData(prev => ({
          ...prev,
          id: doc.id,
          name: data.name || "Calendário",
          ownerId: data.ownerId,
          users: data.users || [],
          pendingUsers: data.pendingUsers || [],
          templates: data.templates || []
        }));
      }
    });

    // Listen to work days for current year/month range (Simplified for now to all, but restricted in next step if needed)
    // Actually, to fully satisfy " lazy load", we should filter by currentMonth.
    const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).toISOString();
    const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0, 23, 59, 59).toISOString();

    const qWork = query(collection(db, "calendars", calendarId, "workDays"), where("date", ">=", start), where("date", "<=", end));
    const unsubWork = onSnapshot(qWork, (snapshot) => {
      const works = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as WorkDay));
      setCalendarData(prev => ({ ...prev, workDays: works }));
    });

    const qExp = query(collection(db, "calendars", calendarId, "expenses"), where("date", ">=", start), where("date", "<=", end));
    const unsubExp = onSnapshot(qExp, (snapshot) => {
      const exps = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Expense));
      setCalendarData(prev => ({ ...prev, expenses: exps }));
    });

    const qInc = query(collection(db, "calendars", calendarId, "incomes"), where("date", ">=", start), where("date", "<=", end));
    const unsubInc = onSnapshot(qInc, (snapshot) => {
      const incs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Income));
      setCalendarData(prev => ({ ...prev, incomes: incs }));
    });

    const qRegs = query(collection(db, "calendars", calendarId, "registrosFinanceiros"), where("data", ">=", start), where("data", "<=", end));
    const unsubRegs = onSnapshot(qRegs, (snapshot) => {
      const regs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as FinanceRecord));
      setCalendarData(prev => ({ ...prev, registrosFinanceiros: regs }));
    });

    return () => {
      unsubMeta();
      unsubWork();
      unsubExp();
      unsubInc();
      unsubRegs();
    }
  }, [calendarId, currentMonth]);

  const updateCalendar = useCallback(async (newData: CalendarData) => {
    setCalendarData(newData);
    const { workDays, expenses, incomes, registrosFinanceiros, ...meta } = newData;
    if (calendarId) {
      try {
        await setDoc(doc(db, "calendars", calendarId), meta, { merge: true });
      } catch (error) {
        console.error("Error updating meta:", error);
      }
    }
  }, [calendarId]);

  const onAddFinanceRecord = useCallback(async (record: any, type: string) => {
    if (!calendarId) return;
    
    // Check if it's the new FinanceRecord type
    if ("tipo" in record && "valor" in record) {
      setCalendarData(prev => ({
        ...prev,
        registrosFinanceiros: [...(prev.registrosFinanceiros || []), record as FinanceRecord]
      }));
      try {
        await setDoc(doc(db, "calendars", calendarId, "registrosFinanceiros", record.id), record);
      } catch (error) {
        console.error("Error saving finance record:", error);
      }
      return;
    }

    // Legacy fallback just in case
    setCalendarData(prev => {
      if (type === "expense") {
        return { ...prev, expenses: [...(prev.expenses || []), record as Expense] };
      } else {
        return { ...prev, incomes: [...(prev.incomes || []), record as Income] };
      }
    });

    try {
      if (type === "expense") {
        await setDoc(doc(db, "calendars", calendarId, "expenses", record.id), record);
      } else {
        await setDoc(doc(db, "calendars", calendarId, "incomes", record.id), record);
      }
    } catch (error) {
      console.error("Error saving finance record:", error);
    }
  }, [calendarId]);

  const onSaveDay = useCallback(async (workDays: any[], expenses: any[], incomes: any[] = []) => {
    if (!calendarId) return;

    // Optimistic local update
    setCalendarData(prev => {
      const newWorkDays = [...(prev.workDays || [])];
      const newExpenses = [...(prev.expenses || [])];
      const newIncomes = [...(prev.incomes || [])];

      workDays.forEach(wd => {
        const idx = newWorkDays.findIndex(w => w.id === wd.id);
        if (idx >= 0) newWorkDays[idx] = wd;
        else newWorkDays.push(wd);
      });

      expenses.forEach(exp => {
        const idx = newExpenses.findIndex(e => e.id === exp.id);
        if (idx >= 0) newExpenses[idx] = exp;
        else newExpenses.push(exp);
      });

      incomes.forEach(inc => {
        const idx = newIncomes.findIndex(i => i.id === inc.id);
        if (idx >= 0) newIncomes[idx] = inc;
        else newIncomes.push(inc);
      });

      return {
        ...prev,
        workDays: newWorkDays,
        expenses: newExpenses,
        incomes: newIncomes
      };
    });

    try {
      for (const wd of workDays) {
        await setDoc(doc(db, "calendars", calendarId, "workDays", wd.id), wd);
      }
      for (const exp of expenses) {
        await setDoc(doc(db, "calendars", calendarId, "expenses", exp.id), exp);
      }
      for (const inc of incomes) {
        await setDoc(doc(db, "calendars", calendarId, "incomes", inc.id), inc);
      }
    } catch (error) {
      console.error("Error saving day data:", error);
    }
  }, [calendarId]);

  const handleLogin = useCallback((name: string, color: string) => {
    const newUser: User = { 
      id: Math.random().toString(36).substr(2, 9), 
      name, 
      color,
      syncTheme: true,
      themeColor: color,
      darkMode: false
    };
    setUser(newUser);
    localStorage.setItem("worksync_user", JSON.stringify(newUser));

    const updatedUsers = [...(calendarData.users || [])];
    const isMember = updatedUsers.find(u => u.id === newUser.id);

    if (!isMember) {
      updatedUsers.push({ id: newUser.id, name: newUser.name, color: newUser.color });
      updateCalendar({ ...calendarData, users: updatedUsers });
    }
  }, [calendarData, updateCalendar]);

  const handleUpdateUser = useCallback(async (updates: Partial<User>) => {
    if (!user) return;
    const updatedUser = { ...user, ...updates };
    setUser(updatedUser);
    localStorage.setItem("worksync_user", JSON.stringify(updatedUser));

    if (auth.currentUser) {
      try {
        await updateDoc(doc(db, "users", auth.currentUser.uid), updates);
      } catch (error) {
        console.error("Error updating user in Firestore:", error);
      }
    }

    if (updates.color || updates.name) {
      const updatedUsers = (calendarData.users || []).map(u => 
        u.id === user.id ? { ...u, name: updatedUser.name, color: updatedUser.color } : u
      );
      updateCalendar({ ...calendarData, users: updatedUsers });
    }
  }, [user, calendarData, updateCalendar]);

  const isMember = useMemo(() => (calendarData.users || []).some(u => u.id === user?.id), [calendarData.users, user?.id]);
  const isPending = useMemo(() => (calendarData.pendingUsers || []).some(u => u.id === user?.id), [calendarData.pendingUsers, user?.id]);
  const isAdmin = useMemo(() => calendarData.ownerId === user?.id, [calendarData.ownerId, user?.id]);

  useEffect(() => {
    if (user && calendarId) {
      const users = calendarData.users || [];
      const pending = calendarData.pendingUsers || [];
      const isUserMember = users.some(u => u.id === user.id);
      const isUserPending = pending.some(u => u.id === user.id);

      if (!isUserMember && !isUserPending) {
        if (!calendarData.ownerId) {
          updateCalendar({
            ...calendarData,
            ownerId: user.id,
            users: [...users, { id: user.id, name: user.name, color: user.color }]
          });
        } else {
          updateCalendar({
            ...calendarData,
            pendingUsers: [...pending, { id: user.id, name: user.name, color: user.color }]
          });
        }
      }
    }
  }, [user, calendarId, calendarData.ownerId]);

  const [tabs] = useState([
    { id: 'calendar', icon: CalendarDays, label: 'calendar' },
    { id: 'finance', icon: DollarSign, label: 'finance' },
    { id: 'goals', icon: TrendingUp, label: 'meta_financeira' },
    { id: 'share', icon: Share2, label: 'share' },
    { id: 'settings', icon: 'settings', label: 'settings' }
  ]);

  if (!user) {
    return (
      <LoginScreen 
        onLogin={handleLogin} 
        onSocialLogin={handleSocialLogin}
        onEmailLogin={handleEmailLogin}
        onPhoneLogin={handlePhoneLogin}
        onVerifyCode={handleVerifyCode}
        onValidateInvite={handleValidateInvite}
        isLoading={isLoading}
        inviteError={inviteError}
        calendarUsers={calendarData.users || []} 
        t={t}
      />
    );
  }

  if (isPending) {
    return (
      <PendingScreen 
        user={user}
        isDarkMode={isDarkMode}
        primaryColor={primaryColor}
        onLogout={handleLogout}
        t={t}
      />
    );
  }

  const mainRef = useRef<HTMLElement>(null);

  return (
    <div className={cn(
      "min-h-screen flex flex-col transition-all duration-300 pb-24 selection:bg-blue-500/30 overflow-x-hidden",
      isDarkMode 
        ? "bg-[#050505] text-white selection:text-blue-200" 
        : "bg-[#FAFAFA] text-slate-900 selection:text-blue-900"
    )}>
      {/* Decorative Background Elements */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className={cn(
          "absolute -top-[20%] -left-[10%] w-[70%] h-[70%] rounded-full blur-[120px] opacity-20 transition-colors duration-1000",
          isDarkMode ? "bg-blue-900/40" : "bg-blue-100/60"
        )} />
        <div className={cn(
          "absolute -bottom-[10%] -right-[5%] w-[60%] h-[60%] rounded-full blur-[100px] opacity-10 transition-colors duration-1000",
          isDarkMode ? "bg-purple-900/30" : "bg-purple-100/40"
        )} />
      </div>

      {/* Header */}
      <header className={cn(
        "px-6 py-5 sticky top-0 z-40 flex justify-between items-center transition-all duration-300 backdrop-blur-2xl border-b",
        isDarkMode 
          ? "bg-black/60 border-white/[0.03] shadow-[0_4px_20px_-10px_rgba(0,0,0,0.5)]" 
          : "bg-white/70 border-slate-200/60 shadow-[0_4px_20px_-10px_rgba(0,0,0,0.05)]"
      )}>
        <div className="flex flex-col group cursor-default">
          <h1 className="font-display font-black text-2xl tracking-tighter transition-all group-hover:tracking-normal duration-200">
            <span className={cn(
              "text-gradient bg-linear-to-br",
              isDarkMode ? "from-white via-slate-200 to-slate-400" : "from-slate-900 via-slate-700 to-slate-600"
            )}>WorkSync</span>
          </h1>
          <p className="tech-label mt-[-2px] tracking-[0.25em]">
            {calendarData.name}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => handleTabChange("calendar")}
            className={cn(
              "w-10 h-10 rounded-2xl flex items-center justify-center transition-all active:scale-90 hover:scale-105",
              isDarkMode 
                ? "bg-white/[0.03] text-slate-400 hover:text-white border border-white/[0.05] hover:bg-white/[0.08]" 
                : "bg-white text-slate-500 border border-slate-200/60 shadow-soft hover:bg-slate-50 hover:text-slate-900"
            )}
          >
            <CalendarDays size={18} strokeWidth={2} />
          </button>
          <button 
            onClick={() => handleTabChange("settings")}
            className="w-10 h-10 rounded-2xl flex items-center justify-center text-white text-sm font-black border shadow-lg transition-all active:scale-90 hover:scale-110 hover:rotate-3"
            style={{ 
              backgroundColor: user.color, 
              borderColor: isDarkMode ? "rgba(255,255,255,0.15)" : "rgba(0,0,0,0.08)",
              boxShadow: `0 8px 16px -4px ${user.color}44`
            }}
          >
            {user && (user.name || "U").charAt(0).toUpperCase()}
          </button>
        </div>
      </header>

      <main ref={mainRef} className="flex-1 w-full max-w-[500px] mx-auto px-4 relative z-10 pb-[120px] min-h-[max(100dvh,850px)]">
        <AnimatePresence mode="wait" custom={direction}>
          <motion.div
            key={activeTab}
            custom={direction}
            initial={{ opacity: 0, x: direction * 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: direction * -20 }}
            transition={{ duration: 0.2, ease: "easeInOut" }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.1}
            onDragEnd={(_, info) => {
              const threshold = 50;
              const allTabs: ("calendar" | "finance" | "goals" | "share" | "settings")[] = ["calendar", "finance", "goals", "share", "settings"];
              const availableTabs = allTabs.filter(t => t !== 'goals' || user.showGoals);
              const currentIndex = availableTabs.indexOf(activeTab as any);
              
              if (info.offset.x > threshold && currentIndex > 0) {
                handleTabChange(availableTabs[currentIndex - 1]);
              } else if (info.offset.x < -threshold && currentIndex < availableTabs.length - 1) {
                handleTabChange(availableTabs[currentIndex + 1]);
              }
            }}
            className="w-full"
          >
            {activeTab === "calendar" ? (
              <CalendarView 
                currentMonth={currentMonth}
                setCurrentMonth={setCurrentMonth}
                calendarData={calendarData}
                updateCalendar={updateCalendar}
                user={user}
                onDateClick={(date) => {
                  setSelectedDate(date);
                  setIsModalOpen(true);
                }}
                primaryColor={primaryColor}
                isDarkMode={isDarkMode}
                t={t}
                currentLocale={currentLocale}
                calendarMode={calendarMode}
                setCalendarMode={setCalendarMode}
              />
            ) : activeTab === "finance" ? (
              <FinanceView 
                calendarData={calendarData}
                updateCalendar={updateCalendar}
                onAddFinanceRecord={onAddFinanceRecord}
                primaryColor={primaryColor}
                isDarkMode={isDarkMode}
                t={t}
                currentLocale={currentLocale}
                currentMonth={currentMonth}
              />
            ) : activeTab === "goals" ? (
              <GoalsView 
                calendarData={calendarData}
                user={user}
                isDarkMode={isDarkMode}
                primaryColor={primaryColor}
                onUpdateUser={handleUpdateUser}
                t={t}
              />
            ) : activeTab === "share" ? (
              <ShareView 
                calendarId={calendarId}
                calendarData={calendarData}
                updateCalendar={updateCalendar}
                primaryColor={primaryColor}
                isDarkMode={isDarkMode}
                isAdmin={isAdmin}
                t={t}
              />
            ) : (
              <SettingsComponent 
                user={user}
                onUpdateUser={handleUpdateUser}
                onLogout={handleLogout}
                onLinkAccount={handleLinkAccount}
                onLinkEmail={handleLinkEmail}
                onLinkPhone={handleLinkPhone}
                onVerifyLinkCode={handleVerifyLinkCode}
                isDarkMode={isDarkMode}
                calendarId={calendarId}
                calendarUsers={calendarData.users || []}
                firebaseUser={firebaseUser}
                language={language}
                onUpdateLanguage={(lang) => {
                  setLanguage(lang);
                  handleUpdateUser({ language: lang });
                }}
                t={t}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Navigation Bar */}
      <nav className={cn(
        "fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-[480px] h-[76px] px-6 flex justify-around items-center z-[100] transition-all duration-300 backdrop-blur-3xl rounded-[32px] border",
        isDarkMode 
          ? "bg-[#090909]/80 border-white/[0.05] shadow-[0_20px_40px_rgba(0,0,0,0.6)]" 
          : "bg-white/80 border-slate-200/60 shadow-[0_20px_40px_rgba(0,0,0,0.08)]"
      )}>
        {[
          { id: 'calendar', icon: CalendarDays, label: t('calendar') },
          { id: 'finance', icon: DollarSign, label: t('finance') },
          ...(user?.showGoals ? [{ id: 'goals', icon: TrendingUp, label: t('meta_financeira') }] : []),
          ...(isMember ? [{ id: 'share', icon: Share2, label: t('share') }] : [])
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button 
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 group transition-all duration-200",
                isActive ? "scale-110" : "opacity-40 hover:opacity-100"
              )}
            >
              <div className={cn(
                "p-3 rounded-2xl transition-all duration-200",
                isActive 
                  ? "bg-blue-500/10 text-blue-500 shadow-[0_0_20px_rgba(59,130,246,0.2)]" 
                  : "text-slate-500"
              )} style={isActive ? { color: primaryColor, backgroundColor: `${primaryColor}15` } : {}}>
                <tab.icon size={22} strokeWidth={isActive ? 2.5 : 2} />
              </div>
              
              {isActive && (
                <motion.div 
                  layoutId="active-dot"
                  className="w-1 h-1 rounded-full absolute -bottom-2"
                  style={{ backgroundColor: primaryColor }}
                />
              )}

              {tab.id === 'share' && (calendarData.pendingUsers || []).length > 0 && (
                <div className="absolute top-1 right-1 w-4 h-4 bg-amber-500 rounded-full border-2 border-white dark:border-black flex items-center justify-center text-[8px] font-black text-white">
                  {(calendarData.pendingUsers || []).length}
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <AnimatePresence>
        {isModalOpen && selectedDate && (
          <DayModal 
            date={selectedDate}
            user={user}
            calendarData={calendarData}
            updateCalendar={updateCalendar}
            onClose={() => setIsModalOpen(false)}
            initialTab={calendarMode === 'expenses' ? 'expenses' : 'commitments'}
            onSave={(workDays, expenses, incomes = []) => {
              // Extract all dates affected by incoming workDays
              const affectedWorkDates = workDays.map(wd => format(parseISO(wd.date), "yyyy-MM-dd"));
              
              const updatedWorkDays = [...(calendarData.workDays || [])].filter(wd => {
                const wdDateStr = format(parseISO(wd.date), "yyyy-MM-dd");
                const isAffected = affectedWorkDates.includes(wdDateStr);
                
                // If it's an affected date, only keep entries for OTHER users 
                // OR entries of different types (if we don't want to overwrite EVERYTHING)
                // Actually, the requirement says "easy for users to quickly fill recurring work schedules".
                // So if I'm saving "Work", I should probably override existing "Work" on those days.
                if (isAffected && wd.userId === user.id) {
                  // Check if the incoming workDays has an entry of the same type for this date
                  const hasSameType = workDays.some(nwd => 
                    format(parseISO(nwd.date), "yyyy-MM-dd") === wdDateStr && 
                    (nwd.type === wd.type || (!nwd.type && wd.type === 'work') || (!wd.type && nwd.type === 'work'))
                  );
                  return !hasSameType;
                }
                return true;
              });

              // Expenses still only apply to the selected date as per requirements (mostly)
              const updatedExpenses = [...(calendarData.expenses || [])].filter(e => !isSameDay(parseISO(e.date), selectedDate));
              const updatedIncomes = [...(calendarData.incomes || [])].filter(i => !isSameDay(parseISO(i.date), selectedDate));
              
              onSaveDay(workDays, expenses, incomes);
              
              setCalendarData(prev => ({
                ...prev,
                workDays: [...updatedWorkDays, ...workDays],
                expenses: [...updatedExpenses, ...expenses],
                incomes: [...updatedIncomes, ...incomes]
              }));
              
              setIsModalOpen(false);
            }}
            primaryColor={primaryColor}
            isDarkMode={isDarkMode}
            t={t}
            currentLocale={currentLocale}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
