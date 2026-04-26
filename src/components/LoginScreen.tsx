import * as React from "react";
import { useState, useMemo, memo } from "react";
import { 
  Calendar as CalendarIcon, 
  X, 
  Mail, 
  Smartphone, 
  Lock, 
  ChevronRight, 
  ChevronLeft,
  Share2
} from "lucide-react";
import { motion } from "motion/react";
import { RecaptchaVerifier } from "firebase/auth";
import { auth, googleProvider, facebookProvider } from "../firebase";
import { cn, USER_COLORS } from "../lib/utils";

interface LoginScreenProps {
  onLogin: (name: string, color: string) => void;
  onSocialLogin: (provider: any) => void;
  onEmailLogin: (email: string, pass: string, isSignUp: boolean) => void;
  onPhoneLogin: (phone: string, verifier: any) => Promise<any>;
  onVerifyCode: (result: any, code: string) => void;
  onValidateInvite?: (code: string) => Promise<boolean>;
  isLoading?: boolean;
  inviteError?: string | null;
  calendarUsers: any[];
  t: (key: string) => string;
}

export const LoginScreen = memo(({ 
  onLogin, 
  onSocialLogin, 
  onEmailLogin,
  onPhoneLogin,
  onVerifyCode,
  onValidateInvite,
  isLoading = false,
  inviteError = null,
  calendarUsers,
  t
}: LoginScreenProps) => {
  const [name, setName] = useState("");
  const [color, setColor] = useState("");
  const [authMode, setAuthMode] = useState<"initial" | "email" | "phone" | "verify" | "invite">("initial");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignUp, setIsSignUp] = useState(false);
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [confirmationResult, setConfirmationResult] = useState<any>(null);
  const [inviteCodeInput, setInviteCodeInput] = useState("");

  const takenColors = useMemo(() => calendarUsers.map(u => u.color), [calendarUsers]);

  const handlePhoneSubmit = async () => {
    if (!phone) return;
    const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
      size: 'invisible'
    });
    const result = await onPhoneLogin(phone, verifier);
    if (result) {
      setConfirmationResult(result);
      setAuthMode("verify");
    }
  };

  const handleInviteSubmit = async () => {
    if (!inviteCodeInput || !onValidateInvite) return;
    const success = await onValidateInvite(inviteCodeInput);
    if (success) {
      setAuthMode("initial");
    }
  };

  return (
    <div className="min-h-[100dvh] bg-black flex flex-col items-center p-4 sm:p-8 overflow-y-auto">
      <div id="recaptcha-container"></div>
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-sm bg-[#111111] p-6 sm:p-8 rounded-[32px] shadow-2xl border border-white/5 my-auto"
      >
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-20 h-20 bg-white/5 rounded-[28px] flex items-center justify-center text-white mb-6 shadow-2xl border border-white/10 rotate-3">
            <CalendarIcon size={40} />
          </div>
          <h1 className="text-4xl font-black text-white mb-2 tracking-tight">WorkSync</h1>
          <p className="text-slate-400 font-medium text-sm">{t('app_description')}</p>
        </div>
        
        <div className="space-y-6">
          {authMode === "initial" ? (
            <>
              <div className="space-y-3">
                <button 
                  onClick={() => onSocialLogin(googleProvider)}
                  disabled={isLoading}
                  className="w-full bg-white hover:bg-white/90 text-black font-bold py-4 rounded-2xl border transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {isLoading ? <span className="animate-pulse w-5 h-5 rounded-full" /> : (
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.1c-.22-.66-.35-1.36-.35-2.1s.13-1.44.35-2.1V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l3.66-2.84z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  )}
                  {t('login_google')}
                </button>
                <div className="pt-2">
                  <button 
                    onClick={() => setAuthMode("invite")}
                    className="w-full bg-white/5 hover:bg-white/10 text-white font-bold py-4 rounded-2xl border border-white/10 transition-all flex items-center justify-center gap-2"
                  >
                    <Share2 size={16} className="text-amber-400" />
                    {t('enter_with_invite_code')}
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <button onClick={() => setAuthMode("initial")} className="p-2 text-slate-400 hover:text-white transition-colors">
                  <ChevronLeft size={20} />
                </button>
                <h2 className="text-lg font-bold text-white">{t('invite_code')}</h2>
              </div>
              
              <div className="relative">
                <input 
                  type="text" 
                  placeholder={t('invite_code')}
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                  className="w-full px-5 py-4 bg-black border border-white/10 rounded-2xl focus:outline-none text-white font-bold text-center tracking-widest uppercase"
                />
              </div>

              {inviteError && (
                <p className="text-xs text-red-500 font-bold text-center">{inviteError}</p>
              )}

              <button 
                onClick={handleInviteSubmit}
                disabled={!inviteCodeInput || isLoading}
                className="w-full bg-amber-500 text-black font-black py-4 rounded-2xl shadow-xl active:scale-95 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
                ) : (
                  <Share2 size={18} />
                )}
                {t('validate_invite')}
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
});
