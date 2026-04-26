import * as React from "react";
import { useState, useMemo, useEffect } from "react";
import { 
  User as UserIcon, 
  Trash2, 
  Save, 
  ChevronLeft, 
  Smartphone, 
  Mail, 
  Lock, 
  Check, 
  LogOut, 
  X, 
  Palette, 
  Moon, 
  Sun,
  Languages,
  Download,
  Upload,
  Share2,
  Copy,
  Plus
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { User } from "../types";
import { Language } from "../translations";
import { auth, googleProvider, facebookProvider, db } from "../firebase";
import { RecaptchaVerifier } from "firebase/auth";
import { setDoc, doc, collection, query, where, onSnapshot, deleteDoc, getDocs } from "../lib/firestoreProxy";
import { cn, USER_COLORS } from "../lib/utils";

interface SettingsProps {
  user: User;
  onUpdateUser: (u: Partial<User>) => void;
  onLogout: () => void;
  onLinkAccount: (provider: any) => void;
  onLinkEmail: (email: string, pass: string) => Promise<boolean>;
  onLinkPhone: (phone: string, verifier: any) => Promise<any>;
  onVerifyLinkCode: (result: any, code: string) => Promise<boolean>;
  isDarkMode: boolean;
  calendarId: string;
  calendarUsers: any[];
  firebaseUser: any;
  language: Language;
  onUpdateLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

export const Settings = ({ 
  user, 
  onUpdateUser, 
  onLogout, 
  onLinkAccount,
  onLinkEmail,
  onLinkPhone,
  onVerifyLinkCode,
  isDarkMode, 
  calendarId,
  calendarUsers,
  firebaseUser,
  language,
  onUpdateLanguage,
  t
}: SettingsProps) => {
  const [activeSubTab, setActiveSubTab] = useState<"profile" | "app" | "invites">("profile");
  const [name, setName] = useState(user.name);
  const [selectedColor, setSelectedColor] = useState(user.color);
  const [linkMode, setLinkMode] = useState<"initial" | "email" | "phone" | "verify">("initial");
  const [linkEmail, setLinkEmail] = useState("");
  const [linkPassword, setLinkPassword] = useState("");
  const [linkPhone, setLinkPhone] = useState("");
  const [linkCode, setLinkCode] = useState("");
  const [confirmationResult, setConfirmationResult] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [invites, setInvites] = useState<any[]>([]);

  useEffect(() => {
    if (activeSubTab === "invites" && calendarId) {
      const q = query(collection(db, "invites"), where("calendarId", "==", calendarId));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
        setInvites(docs);
      });
      return () => unsubscribe();
    }
  }, [activeSubTab, calendarId]);

  const generateInvite = async () => {
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    setIsLoading(true);
    try {
      await setDoc(doc(db, "invites", code), {
        code,
        calendarId,
        createdBy: user.id,
        createdAt: new Date().toISOString()
      });
    } catch (error) {
      console.error("Error generating invite:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteInvite = async (code: string) => {
    try {
      await deleteDoc(doc(db, "invites", code));
    } catch (error) {
      console.error("Error deleting invite:", error);
    }
  };

  const copyInviteLink = (code: string) => {
    const link = `${window.location.origin}${window.location.pathname}?invite=${code}`;
    navigator.clipboard.writeText(link);
    alert(t('invite_link_copied'));
  };
  const [isLangExpanded, setIsLangExpanded] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const takenColors = useMemo(() => 
    calendarUsers.filter(u => u.id !== user.id).map(u => u.color), 
    [calendarUsers, user.id]
  );

  const languages: { code: Language; name: string; flag: string }[] = [
    { code: 'pt', name: 'Português', flag: '🇧🇷' },
    { code: 'en', name: 'English', flag: '🇺🇸' },
    { code: 'es', name: 'Español', flag: '🇪🇸' },
    { code: 'fr', name: 'Français', flag: '🇫🇷' },
    { code: 'it', name: 'Italiano', flag: '🇮🇹' },
    { code: 'de', name: 'Deutsch', flag: '🇩🇪' }
  ];

  const currentLang = languages.find(l => l.code === language) || languages[0];

  const handleSave = () => {
    onUpdateUser({ name, color: selectedColor });
    setHasUnsavedChanges(false);
    // Visual feedback usually via some toast, but here we can just rely on the UI updating
  };

  const handleSocialLink = async (provider: any) => {
    setIsLoading(true);
    await onLinkAccount(provider);
    setIsLoading(false);
  };

  const handleClearData = () => {
    if (window.confirm(t('confirm_clear_data'))) {
      localStorage.clear();
      window.location.reload();
    }
  };

  const handlePhoneLink = async () => {
    if (!linkPhone) return;
    setIsLoading(true);
    try {
      const verifier = new RecaptchaVerifier(auth, 'recaptcha-container-link', {
        size: 'invisible'
      });
      const result = await onLinkPhone(linkPhone, verifier);
      if (result) {
        setConfirmationResult(result);
        setLinkMode("verify");
      }
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyCode = async () => {
    if (!linkCode || !confirmationResult) return;
    setIsLoading(true);
    const success = await onVerifyLinkCode(confirmationResult, linkCode);
    if (success) {
      setLinkMode("initial");
    }
    setIsLoading(false);
  };

  const handleEmailLink = async () => {
    if (!linkEmail || !linkPassword) return;
    setIsLoading(true);
    const success = await onLinkEmail(linkEmail, linkPassword);
    if (success) {
      setLinkMode("initial");
    }
    setIsLoading(false);
  };

  const handleExport = () => {
    const data: Record<string, string> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("worksync_")) {
        data[key] = localStorage.getItem(key) || "";
      }
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `worksync_backup_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (typeof data === 'object' && data !== null) {
           Object.keys(data).forEach(key => {
             if (key.startsWith("worksync_")) {
               localStorage.setItem(key, data[key]);
             }
           });
           window.location.reload();
        } else {
          throw new Error("Invalid data format");
        }
      } catch (err) {
        console.error("Erro ao importar dados:", err);
        alert("Arquivo de backup inválido.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-8 pb-10">
      <div className="text-center space-y-3">
        <div className="flex items-center justify-center gap-2 mb-2">
           <div className="w-8 h-[2px] rounded-full bg-blue-500/20" />
           <span className="tech-label tracking-[0.4em] opacity-40">{t('settings')}</span>
           <div className="w-8 h-[2px] rounded-full bg-blue-500/20" />
        </div>
        <h2 className={cn(
          "text-4xl font-display font-black tracking-tighter",
          isDarkMode ? "text-slate-100" : "text-slate-900"
        )}>{t('personalize_experience')}</h2>
      </div>

      <div className="flex bg-slate-500/5 p-1.5 rounded-[32px] gap-1 max-w-[340px] mx-auto">
        {[
          { id: 'profile', icon: UserIcon, label: t('me') },
          { id: 'invites', icon: Share2, label: t('invitations') },
          { id: 'app', icon: Palette, label: t('app_settings') }
        ].map(st => (
          <button
            key={st.id}
            onClick={() => setActiveSubTab(st.id as any)}
            className={cn(
              "flex-1 py-3.5 rounded-[24px] flex flex-col items-center gap-1 transition-all duration-500 relative overflow-hidden group",
              activeSubTab === st.id 
                ? (isDarkMode ? "bg-white/10 text-white shadow-xl" : "bg-white text-blue-600 shadow-premium") 
                : "text-slate-500 hover:text-slate-400"
            )}
          >
            <st.icon size={18} strokeWidth={activeSubTab === st.id ? 2.5 : 2} className="relative z-10 transition-transform group-active:scale-90" />
            <span className="text-[9px] font-black uppercase tracking-widest relative z-10">{st.label}</span>
          </button>
        ))}
      </div>

      <div className="space-y-6">
        <AnimatePresence mode="wait">
          {activeSubTab === 'profile' && (
            <motion.div 
              key="profile-tab"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              {/* User Profile Card */}
        <div className={cn(
          "p-8 rounded-[40px] border transition-all duration-300 relative overflow-hidden",
          isDarkMode 
            ? "bg-black/40 border-white/[0.03] shadow-2xl" 
            : "bg-white border-slate-200/60 shadow-premium"
        )}>
           <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)', backgroundSize: '24px 24px' }} />

          <div className="flex items-center gap-5 mb-8 relative z-10">
             <div className={cn(
              "w-16 h-16 rounded-[24px] flex items-center justify-center text-white font-tech font-black text-3xl shadow-2xl transition-all duration-300 hover:scale-110",
              "rotate-3 hover:rotate-0"
            )} style={{ backgroundColor: selectedColor, boxShadow: `0 12px 24px -6px ${selectedColor}66` }}>
              {name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h3 className={cn(
                "text-lg font-display font-black",
                isDarkMode ? "text-slate-200" : "text-slate-900"
              )}>{t('user_settings')}</h3>
              <p className="tech-label tracking-widest opacity-40">
                ID: {user.id.substring(0, 8)}...
              </p>
            </div>
          </div>

          <div className="space-y-6 relative z-10">
            <div>
              <label className="tech-label mb-3 ml-1 block">
                {t('name')}
              </label>
              <input 
                type="text" 
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setHasUnsavedChanges(true);
                }}
                className={cn(
                  "w-full px-5 py-4 rounded-2xl border transition-all duration-500 font-display font-bold text-lg focus:outline-none focus:ring-4",
                  isDarkMode 
                    ? "bg-black/40 border-white/5 text-white focus:ring-white/5 focus:border-white/10" 
                    : "bg-slate-50/50 border-slate-200/60 text-slate-900 focus:ring-blue-100/50 focus:border-blue-200"
                )}
              />
            </div>

            <div>
              <label className="tech-label mb-4 ml-1 block">
                {t('primary_color')}
              </label>
              <div className="grid grid-cols-5 gap-3">
                {USER_COLORS.map((c) => {
                  const isTaken = takenColors.includes(c);
                  return (
                    <button
                      key={c}
                      onClick={() => {
                        if (!isTaken) {
                          setSelectedColor(c);
                          setHasUnsavedChanges(true);
                        }
                      }}
                      disabled={isTaken}
                      className={cn(
                        "w-full aspect-square rounded-[18px] border-4 transition-all duration-500 relative shadow-sm",
                        selectedColor === c 
                          ? (isDarkMode ? "border-white scale-110 shadow-lg" : "border-slate-900 scale-110 shadow-lg") 
                          : "border-transparent hover:scale-105",
                        isTaken && "opacity-20 cursor-not-allowed grayscale scale-90"
                      )}
                      style={{ backgroundColor: c }}
                    >
                      {isTaken && <X size={12} className="absolute inset-0 m-auto text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <AnimatePresence>
            {hasUnsavedChanges && (
              <motion.button 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                onClick={handleSave}
                className="w-full mt-8 py-5 rounded-2xl bg-blue-600 text-white tech-label tracking-[0.2em] flex items-center justify-center gap-3 shadow-xl shadow-blue-600/30 hover:scale-[1.02] active:scale-95 transition-all"
              >
                <Save size={18} strokeWidth={2.5} />
                {t('save')}
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Sync Card */}
        <div className={cn(
          "p-6 rounded-2xl border shadow-sm space-y-4 overflow-hidden relative",
          isDarkMode ? "bg-slate-900/50 border-white/5" : "bg-white border-slate-200"
        )}>
           <div className="flex items-center gap-4 mb-2">
            <div className={cn(
              "w-12 h-12 rounded-2xl flex items-center justify-center",
              isDarkMode ? "bg-white/5 text-slate-400" : "bg-slate-100 text-slate-500"
            )}>
              <UserIcon size={24} />
            </div>
            <div>
              <h3 className={cn(
                "text-sm font-bold",
                isDarkMode ? "text-slate-200" : "text-slate-900"
              )}>{t('account_sync')}</h3>
              <div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                  {firebaseUser ? t('cloud_data') : t('local_data')}
                </p>
              </div>
            </div>
          </div>

          {!firebaseUser ? (
            <div className="space-y-4 pt-2">
               <div className={cn(
                "p-4 rounded-xl border border-dashed text-center space-y-2",
                isDarkMode ? "bg-white/5 border-white/10" : "bg-slate-50 border-slate-200"
              )}>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider leading-relaxed">
                  {t('link_account_msg')}
                </p>
              </div>

               <AnimatePresence mode="wait">
                {linkMode === "initial" ? (
                  <motion.div 
                    key="initial"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <button 
                        onClick={() => handleSocialLink(googleProvider)}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[10px] font-black uppercase tracking-widest text-white disabled:opacity-50"
                      >
                         {isLoading ? <span className="animate-pulse w-4 h-4 rounded-full bg-white/50" /> : (
                         <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                          <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z"/>
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                        </svg>
                        )}
                        Google
                      </button>
                      <button 
                        onClick={() => handleSocialLink(facebookProvider)}
                        disabled={isLoading}
                        className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#1877F2] hover:bg-[#1877F2]/90 transition-all text-[10px] font-black uppercase tracking-widest text-white disabled:opacity-50"
                      >
                        {isLoading ? <span className="animate-pulse w-4 h-4 rounded-full bg-white/50" /> : (
                        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                        )}
                        Facebook
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                       <button 
                        onClick={() => setLinkMode("email")}
                        className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white"
                      >
                        <Mail size={16} />
                        E-mail
                      </button>
                      <button 
                        onClick={() => setLinkMode("phone")}
                        className="flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 transition-all text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white"
                      >
                        <Smartphone size={16} />
                        Telefone
                      </button>
                    </div>
                  </motion.div>
                ) : linkMode === "email" ? (
                  <motion.div 
                    key="email"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-3"
                  >
                     <div className="flex items-center gap-2 mb-2">
                        <button onClick={() => setLinkMode("initial")} className="p-1 text-slate-400 hover:text-white">
                          <ChevronLeft size={16} />
                        </button>
                        <span className="text-[10px] font-black text-slate-200 uppercase tracking-widest">{t('link_email')}</span>
                      </div>
                      <div className="space-y-2">
                        <div className="relative">
                          <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
                          <input 
                            type="email" 
                            placeholder={t('email_placeholder')}
                            value={linkEmail}
                            onChange={e => setLinkEmail(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-black border border-white/10 rounded-xl text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-white/5"
                          />
                        </div>
                        <div className="relative">
                          <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
                          <input 
                            type="password" 
                            placeholder={t('password_placeholder')}
                            value={linkPassword}
                            onChange={e => setLinkPassword(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-black border border-white/10 rounded-xl text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-white/5"
                          />
                        </div>
                        <button 
                          onClick={handleEmailLink}
                          disabled={isLoading || !linkEmail || !linkPassword}
                          className="w-full py-3 bg-white text-black font-black rounded-xl text-[10px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50"
                        >
                          {isLoading ? t('linking') : t('confirm_link')}
                        </button>
                      </div>
                  </motion.div>
                ) : linkMode === "phone" ? (
                  <motion.div 
                    key="phone"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-3"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <button onClick={() => setLinkMode("initial")} className="p-1 text-slate-400 hover:text-white">
                        <ChevronLeft size={16} />
                      </button>
                      <span className="text-[10px] font-black text-slate-200 uppercase tracking-widest">{t('phone')}</span>
                    </div>
                    <div className="space-y-2">
                       <div className="relative">
                          <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={14} />
                          <input 
                            type="tel" 
                            placeholder="+55 11 99999-9999"
                            value={linkPhone}
                            onChange={e => setLinkPhone(e.target.value)}
                            className="w-full pl-10 pr-4 py-3 bg-black border border-white/10 rounded-xl text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-white/5"
                          />
                        </div>
                        <div id="recaptcha-container-link"></div>
                        <button 
                          onClick={handlePhoneLink}
                          disabled={isLoading || !linkPhone}
                          className="w-full py-3 bg-white text-black font-black rounded-xl text-[10px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50"
                        >
                          {isLoading ? "Enviando..." : "Enviar Código SMS"}
                        </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div 
                    key="verify"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-3"
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <button onClick={() => setLinkMode("phone")} className="p-1 text-slate-400 hover:text-white">
                        <ChevronLeft size={16} />
                      </button>
                      <span className="text-[10px] font-black text-slate-200 uppercase tracking-widest">{t('verify_code')}</span>
                    </div>
                    <div className="space-y-2">
                      <input 
                        type="text" 
                        placeholder={t('verify_code')}
                        value={linkCode}
                        onChange={e => setLinkCode(e.target.value)}
                        className="w-full px-4 py-3 bg-black border border-white/10 rounded-xl text-sm font-black text-white focus:outline-none text-center tracking-[0.5em]"
                      />
                      <button 
                        onClick={handleVerifyCode}
                        disabled={isLoading || !linkCode}
                        className="w-full py-3 bg-white text-black font-black rounded-xl text-[10px] uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50"
                      >
                        {isLoading ? t('linking') : t('confirm_link')}
                      </button>
                    </div>
                  </motion.div>
                )}
               </AnimatePresence>
            </div>
          ) : (
             <div className="space-y-3 pt-2">
                <div className={cn(
                  "flex items-center justify-between p-4 rounded-xl border transition-all",
                  isDarkMode ? "bg-emerald-500/5 border-emerald-500/20" : "bg-emerald-50 border-emerald-100"
                )}>
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/20 flex items-center justify-center text-emerald-500 shadow-sm">
                      <Check size={20} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">{t('completed')}</p>
                      <p className={cn(
                        "text-xs font-bold truncate max-w-[150px]",
                        isDarkMode ? "text-slate-300" : "text-slate-700"
                      )}>
                        {user.name} ({firebaseUser.email || firebaseUser.phoneNumber || "Conectado via Redes"})
                      </p>
                    </div>
                  </div>
                </div>
                
                <button 
                  onClick={onLogout}
                  className="w-full py-4 rounded-xl border border-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest hover:bg-red-500/5 transition-all flex items-center justify-center gap-2"
                >
                  <LogOut size={16} />
                  {t('logout')}
                </button>
              </div>
          )}
        </div>
      </motion.div>
    )}

          {activeSubTab === 'invites' && (
            <motion.div 
              key="invites-tab"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              {/* Invitations Management Card */}
              <div className={cn(
                "p-8 rounded-[40px] border transition-all duration-300 relative overflow-hidden",
                isDarkMode 
                  ? "bg-black/40 border-white/[0.03] shadow-2xl" 
                  : "bg-white border-slate-200/60 shadow-premium"
              )}>
                <div className="absolute inset-0 opacity-[0.03] pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)', backgroundSize: '24px 24px' }} />
                
                <div className="flex items-center justify-between gap-4 mb-8 relative z-10">
                  <div className="flex items-center gap-4">
                    <div className={cn(
                      "w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-200 hover:rotate-12",
                      isDarkMode ? "bg-white/[0.05] text-amber-400" : "bg-amber-50 text-amber-600 shadow-soft"
                    )}>
                      <Share2 size={24} strokeWidth={2} />
                    </div>
                    <div>
                      <h3 className={cn(
                        "text-lg font-display font-black",
                        isDarkMode ? "text-slate-200" : "text-slate-900"
                      )}>{t('invitations')}</h3>
                      <p className="tech-label tracking-widest opacity-40">
                        {calendarId.substring(0, 12)}...
                      </p>
                    </div>
                  </div>

                  <button 
                    onClick={generateInvite}
                    disabled={isLoading}
                    className="w-10 h-10 rounded-xl bg-blue-500 text-white flex items-center justify-center shadow-lg active:scale-90 transition-all disabled:opacity-50"
                  >
                    {isLoading ? (
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Plus size={20} strokeWidth={3} />
                    )}
                  </button>
                </div>

                <div className="space-y-4 relative z-10">
                  {invites.length === 0 ? (
                    <div className={cn(
                      "p-8 rounded-3xl border border-dashed text-center space-y-3",
                      isDarkMode ? "bg-white/[0.02] border-white/10" : "bg-slate-50 border-slate-200"
                    )}>
                      <p className="text-sm font-medium opacity-40 italic">{t('no_pending')}</p>
                    </div>
                  ) : (
                    invites.map((invite) => (
                      <div 
                        key={invite.id}
                        className={cn(
                          "p-5 rounded-3xl border flex items-center justify-between transition-all duration-300 group hover:scale-[1.01]",
                          isDarkMode ? "bg-white/[0.03] border-white/5 hover:bg-white/5" : "bg-slate-50/50 border-slate-200/60 shadow-soft hover:bg-slate-100"
                        )}
                      >
                        <div>
                          <p className={cn("text-lg font-mono font-black tracking-widest uppercase", isDarkMode ? "text-slate-200" : "text-slate-900")}>
                            {invite.code}
                          </p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                            {new Date(invite.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => copyInviteLink(invite.code)}
                            className="p-3 rounded-xl bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all active:scale-90"
                            title={t('copy_invite_link')}
                          >
                            <Copy size={16} />
                          </button>
                          <button 
                            onClick={() => deleteInvite(invite.code)}
                            className="p-3 rounded-xl bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all active:scale-90"
                          >
                            <X size={16} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </motion.div>
          )}

          {activeSubTab === 'app' && (
            <motion.div 
              key="app-tab"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
              className="space-y-6"
            >
              {/* App Settings Card */}
              <div className={cn(
                "p-8 rounded-[40px] border transition-all duration-700 relative",
                isDarkMode 
                  ? "bg-black/40 border-white/[0.03] shadow-2xl" 
                  : "bg-white border-slate-200/60 shadow-premium"
              )}>
                <div className="flex items-center gap-4 mb-8">
                   <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center transition-transform duration-500 hover:rotate-12",
                    isDarkMode ? "bg-white/[0.05] text-blue-400" : "bg-blue-50 text-blue-600 shadow-soft"
                  )}>
                    <Palette size={24} strokeWidth={2} />
                  </div>
                  <div>
                    <h3 className={cn(
                      "text-lg font-display font-black",
                      isDarkMode ? "text-slate-200" : "text-slate-900"
                    )}>{t('app_settings')}</h3>
                    <p className="tech-label tracking-widest opacity-40">
                      {t('theme')} & {t('language')}
                    </p>
                  </div>
                </div>

                <div className="space-y-6">
                  <div className={cn(
                    "flex items-center justify-between p-5 rounded-3xl border transition-all duration-500",
                    isDarkMode ? "bg-white/[0.03] border-white/5" : "bg-slate-50/50 border-slate-200/60 shadow-soft"
                  )}>
                    <div className="flex items-center gap-4">
                      <div className={cn(
                         "w-10 h-10 rounded-xl flex items-center justify-center",
                         isDarkMode ? "bg-white/[0.05] text-slate-400" : "bg-white text-amber-500 shadow-sm"
                      )}>
                        {user.darkMode ? <Moon size={20} strokeWidth={2} /> : <Sun size={20} strokeWidth={2} />}
                      </div>
                      <span className={cn("text-sm font-display font-black", isDarkMode ? "text-slate-300" : "text-slate-700")}>
                        {t('dark_mode')}
                      </span>
                    </div>
                    <button 
                      onClick={() => onUpdateUser({ darkMode: !user.darkMode })}
                      className={cn(
                        "w-14 h-8 rounded-full transition-all duration-300 relative inner-shadow",
                        user.darkMode ? "bg-blue-600" : "bg-slate-200"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-6 h-6 rounded-full bg-white transition-all duration-300 shadow-xl flex items-center justify-center",
                        user.darkMode ? "left-7" : "left-1"
                      )}>
                         {user.darkMode ? <Moon size={10} className="text-blue-600" /> : <Sun size={10} className="text-amber-500" />}
                      </div>
                    </button>
                  </div>

                  <div className="relative">
                    <button 
                      onClick={() => setIsLangExpanded(!isLangExpanded)}
                      className={cn(
                        "w-full p-5 rounded-3xl border flex items-center justify-between transition-all duration-500 group overflow-hidden",
                        isDarkMode ? "bg-white/[0.03] border-white/5 hover:bg-white/[0.05]" : "bg-slate-50/50 border-slate-200/60 shadow-soft hover:bg-slate-50"
                      )}
                    >
                      <div className="flex items-center gap-4 relative z-10">
                        <div className="w-10 h-10 rounded-xl bg-white dark:bg-white/5 flex items-center justify-center shadow-sm text-xl">
                          {currentLang.flag}
                        </div>
                        <div className="text-left">
                          <p className="tech-label tracking-widest opacity-40 lowercase mb-1">{t('language')}</p>
                          <span className={cn("text-sm font-display font-black", isDarkMode ? "text-slate-300" : "text-slate-700")}>
                            {currentLang.name}
                          </span>
                        </div>
                      </div>
                      <ChevronLeft size={18} className={cn("text-slate-400 transition-transform duration-500", isLangExpanded ? "rotate-[270deg]" : "rotate-180")} />
                    </button>

                    <AnimatePresence>
                      {isLangExpanded && (
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.95, y: -20 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: -20 }}
                          className={cn(
                            "absolute top-full left-0 right-0 mt-3 z-50 rounded-[32px] border shadow-2xl overflow-hidden p-2",
                            isDarkMode ? "bg-slate-900 border-white/10" : "bg-white border-slate-200 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.25)]"
                          )}
                        >
                          {languages.map((lang) => (
                            <button 
                              key={lang.code}
                              onClick={() => {
                                onUpdateLanguage(lang.code);
                                setIsLangExpanded(false);
                              }}
                              className={cn(
                                "w-full p-4 flex items-center gap-4 transition-all rounded-2xl group",
                                language === lang.code 
                                  ? (isDarkMode ? "bg-white/10" : "bg-blue-50") 
                                  : "hover:bg-slate-500/5"
                              )}
                            >
                              <span className="text-xl group-hover:scale-125 transition-transform">{lang.flag}</span>
                              <span className={cn(
                                "text-sm font-display font-black",
                                language === lang.code ? "text-blue-500" : (isDarkMode ? "text-slate-300" : "text-slate-700")
                              )}>{lang.name}</span>
                              {language === lang.code && <Check size={16} className="ml-auto text-blue-500" strokeWidth={3} />}
                            </button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Data Management Card */}
              <div className={cn(
                "p-6 rounded-2xl border shadow-sm space-y-6",
                isDarkMode ? "bg-slate-900/50 border-white/5" : "bg-white border-slate-200"
              )}>
                <div className="flex items-center gap-4">
                   <div className={cn(
                    "w-10 h-10 rounded-xl flex items-center justify-center",
                    isDarkMode ? "bg-white/5 text-emerald-400" : "bg-emerald-50 text-emerald-600"
                  )}>
                    <Download size={20} />
                  </div>
                  <div>
                    <h3 className={cn(
                      "text-sm font-bold",
                      isDarkMode ? "text-slate-200" : "text-slate-900"
                    )}>{t('data_management')}</h3>
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                      Backup & Restauração
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                   <button 
                      onClick={handleExport}
                      className={cn(
                        "p-4 rounded-xl border flex flex-col items-center gap-2 transition-all active:scale-95 group",
                        isDarkMode ? "bg-black border-white/5 hover:bg-white/5" : "bg-slate-50 border-slate-100 hover:bg-slate-100"
                      )}
                    >
                      <Download size={20} className="text-emerald-500 group-hover:bounce" />
                      <div className="text-center">
                        <p className={cn("text-[10px] font-black uppercase tracking-widest", isDarkMode ? "text-slate-200" : "text-slate-900")}>
                          {t('export_data')}
                        </p>
                        <p className="text-[8px] text-slate-400 font-bold mt-0.5">{t('export_desc')}</p>
                      </div>
                    </button>

                    <label className={cn(
                      "p-4 rounded-xl border flex flex-col items-center gap-2 transition-all active:scale-95 group cursor-pointer",
                      isDarkMode ? "bg-black border-white/5 hover:bg-white/5" : "bg-slate-50 border-slate-100 hover:bg-slate-100"
                    )}>
                      <input 
                        type="file" 
                        accept=".json" 
                        onChange={handleImport} 
                        className="hidden" 
                      />
                      <Upload size={20} className="text-blue-500 group-hover:bounce" />
                      <div className="text-center">
                        <p className={cn("text-[10px] font-black uppercase tracking-widest", isDarkMode ? "text-slate-200" : "text-slate-900")}>
                          {t('import_data')}
                        </p>
                        <p className="text-[8px] text-slate-400 font-bold mt-0.5">{t('import_desc')}</p>
                      </div>
                    </label>
                </div>
              </div>

              {/* Danger Zone */}
              <div className={cn(
                "p-6 rounded-2xl border border-red-500/20 shadow-sm space-y-4",
                isDarkMode ? "bg-red-500/5" : "bg-red-50/30"
              )}>
                <div>
                  <h3 className="text-sm font-bold text-red-500">Zona de Perigo</h3>
                  <p className="text-[10px] text-red-400 font-bold uppercase tracking-wider">{t('irreversible_actions')}</p>
                </div>
                
                <button 
                  onClick={handleClearData}
                  className="w-full py-4 rounded-xl bg-red-500 text-white font-black text-[10px] uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg shadow-red-500/20 active:scale-95 transition-all"
                >
                  <Trash2 size={16} />
                  {t('clear_all_data')}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default Settings;
