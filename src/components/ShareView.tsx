import * as React from "react";
import { useState, memo } from "react";
import { 
  Share2, 
  Link as LinkIcon, 
  Check, 
  Copy, 
  Trash2, 
  CalendarDays, 
  Users 
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { cn } from "../lib/utils";
import { CalendarData } from "../types";

interface ShareViewProps {
  calendarId: string;
  calendarData: CalendarData;
  updateCalendar: (d: CalendarData) => void;
  primaryColor: string;
  isDarkMode: boolean;
  isAdmin: boolean;
  t: (key: string) => string;
}

export const ShareView = memo(({ 
  calendarId, 
  calendarData, 
  updateCalendar, 
  primaryColor, 
  isDarkMode, 
  isAdmin, 
  t 
}: ShareViewProps) => {
  const [copied, setCopied] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<"invite" | "pending">("invite");
  const inviteLink = `${window.location.origin}?calendarId=${calendarId}`;

  const handleCopy = () => {
    navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleAccept = (user: { id: string, name: string, color: string }) => {
    const users = [...(calendarData.users || []), user];
    const pending = (calendarData.pendingUsers || []).filter(u => u.id !== user.id);
    updateCalendar({ ...calendarData, users, pendingUsers: pending });
  };

  const handleDecline = (userId: string) => {
    const pending = (calendarData.pendingUsers || []).filter(u => u.id !== userId);
    updateCalendar({ ...calendarData, pendingUsers: pending });
  };

  const pendingCount = (calendarData.pendingUsers || []).length;

  return (
    <div className="space-y-8 pb-10">
      <div className="text-center space-y-3">
        <div 
          className="w-20 h-20 rounded-4xl mx-auto flex items-center justify-center text-white shadow-premium relative group transition-transform hover:scale-105"
          style={{ backgroundColor: primaryColor }}
        >
          <div className="absolute inset-0 rounded-4xl bg-white/20 animate-pulse group-hover:animate-none opacity-0 group-hover:opacity-100 transition-opacity" />
          <Share2 size={36} strokeWidth={2.5} />
        </div>
        <h2 className={cn(
          "text-3xl font-black font-display tracking-tight text-gradient",
          isDarkMode ? "from-white to-slate-400" : "from-slate-900 to-slate-600"
        )}>{t('share')}</h2>
        <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">{t('invite_members_msg') || "Convide membros para seu calendário"}</p>
      </div>

      {/* Internal Tabs */}
      <div className={cn(
        "p-1.5 rounded-3xl flex items-center gap-1.5 border backdrop-blur-md",
        isDarkMode ? "bg-white/5 border-white/5" : "bg-slate-100/50 border-slate-200"
      )}>
        <button 
          onClick={() => setActiveSubTab("invite")}
          className={cn(
            "flex-1 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all active:scale-95",
            activeSubTab === "invite" 
              ? (isDarkMode ? "bg-white/10 text-white shadow-xl" : "bg-white text-slate-900 shadow-premium")
              : "text-slate-400 hover:text-slate-300"
          )}
        >
          {t('invite_tab')}
        </button>
        <button 
          onClick={() => setActiveSubTab("pending")}
          className={cn(
            "flex-1 py-3 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all relative active:scale-95",
            activeSubTab === "pending" 
              ? (isDarkMode ? "bg-white/10 text-white shadow-xl" : "bg-white text-slate-900 shadow-premium")
              : "text-slate-400 hover:text-slate-300"
          )}
        >
          {t('pending_tab')}
          {pendingCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-amber-500 text-white text-[10px] flex items-center justify-center rounded-xl border-2 border-black font-black">
              {pendingCount}
            </span>
          )}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {activeSubTab === "invite" ? (
          <motion.div 
            key="invite-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-8"
          >
            <div className={cn(
              "p-8 rounded-4xl border relative overflow-hidden",
              isDarkMode ? "bg-[#111111] border-white/5" : "bg-white border-slate-200/60 shadow-premium"
            )}>
              <div className="space-y-4 relative z-10">
                <div className="flex items-center justify-between px-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('share_link') || "Link de Convite"}</label>
                  <div className="flex items-center gap-1.5 bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/10">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[8px] font-black text-emerald-500 uppercase tracking-widest">Ativo</span>
                  </div>
                </div>
                <div className={cn(
                  "flex items-center gap-3 p-4 rounded-3xl border transition-all group focus-within:ring-2",
                  isDarkMode ? "bg-black border-white/5" : "bg-slate-50 border-slate-200"
                )} style={{ "--tw-ring-color": `${primaryColor}40` } as any}>
                  <LinkIcon className="text-slate-400" size={18} />
                  <input 
                    type="text" 
                    readOnly 
                    value={inviteLink}
                    className="bg-transparent border-none focus:outline-none text-xs font-bold text-slate-500 flex-1 truncate"
                  />
                  <button 
                    onClick={handleCopy}
                    className="p-3 rounded-2xl transition-all active:scale-90 shadow-lg flex items-center justify-center"
                    style={{ backgroundColor: copied ? "#10b981" : primaryColor, color: "white" }}
                  >
                    {copied ? <Check size={20} strokeWidth={3} /> : <Copy size={20} strokeWidth={3} />}
                  </button>
                </div>
              </div>

              <div className={cn(
                "mt-8 pt-6 border-t relative z-10",
                isDarkMode ? "border-white/5" : "border-slate-100"
              )}>
                <div className="flex items-center gap-5">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm",
                    isDarkMode ? "bg-white/5 text-slate-400" : "bg-slate-100 text-slate-500"
                  )}>
                    <CalendarDays size={24} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className={cn(
                      "text-xs font-black font-display uppercase tracking-widest",
                      isDarkMode ? "text-slate-200" : "text-slate-900"
                    )}> {t('calendar')} </p>
                    <p className="text-[10px] font-mono text-slate-400 truncate">{calendarId}</p>
                  </div>
                </div>
              </div>
              
              <div className="absolute top-0 right-0 w-32 h-32 bg-linear-to-bl from-white/5 to-transparent rounded-full -translate-y-1/2 translate-x-1/2 pointer-events-none" />
            </div>

            <div className="space-y-4 px-1">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                <span className="w-1 h-1 rounded-full bg-slate-400" />
                {t('all_members')}
              </h3>
              <div className="grid grid-cols-1 gap-3">
                {(calendarData.users || []).map(u => (
                  <div 
                    key={u.id}
                    className={cn(
                      "p-5 rounded-4xl border flex items-center justify-between transition-all hover:scale-[1.01]",
                      isDarkMode ? "bg-[#111111] border-white/5" : "bg-white border-slate-200/60 shadow-premium"
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div 
                        className="w-12 h-12 rounded-3xl flex items-center justify-center text-white text-lg font-black font-display shadow-lg"
                        style={{ backgroundColor: u.color }}
                      >
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex flex-col">
                        <span className={cn("text-base font-black font-display tracking-tight", isDarkMode ? "text-slate-200" : "text-slate-900")}>{u.name}</span>
                        <div className="flex items-center gap-1.5">
                          {calendarData.ownerId === u.id ? (
                            <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest bg-amber-500/10 px-1.5 py-0.5 rounded-md">Admin</span>
                          ) : (
                            <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest bg-slate-400/10 px-1.5 py-0.5 rounded-md">Member</span>
                          )}
                          <div className="w-1 h-1 rounded-full bg-slate-300" />
                          <span className="text-[8px] font-black text-slate-400 uppercase tracking-widest">Active</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 bg-emerald-500/10 px-3 py-1.5 rounded-2xl border border-emerald-500/10">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                      <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Online</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="pending-tab"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-6"
          >
            <div className="px-2 space-y-1">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{t('pending_approval')}</h3>
              <p className="text-[10px] text-slate-500 font-medium">{t('pending_msg')}</p>
            </div>
            
            {(calendarData.pendingUsers || []).length === 0 ? (
              <div className={cn(
                "p-16 rounded-4xl border border-dashed text-center space-y-4",
                isDarkMode ? "border-white/10 bg-white/[0.02]" : "border-slate-200 bg-slate-50/50"
              )}>
                <div className="w-16 h-16 rounded-3xl bg-slate-500/10 flex items-center justify-center mx-auto text-slate-400">
                  <Users size={32} strokeWidth={1.5} />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-black text-slate-400 uppercase tracking-wider">{t('no_pending')}</p>
                  <p className="text-[10px] text-slate-500">{t('no_pending_desc') || "Novas solicitações aparecerão aqui"}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {(calendarData.pendingUsers || []).map(u => (
                  <div 
                    key={u.id}
                    className={cn(
                      "p-5 rounded-4xl border flex items-center justify-between transition-all hover:scale-[1.01]",
                      isDarkMode ? "bg-[#111111] border-white/5" : "bg-white border-slate-200/60 shadow-premium"
                    )}
                  >
                    <div className="flex items-center gap-4">
                      <div 
                        className="w-12 h-12 rounded-3xl flex items-center justify-center text-white text-lg font-black font-display shadow-lg"
                        style={{ backgroundColor: u.color }}
                      >
                        {u.name.charAt(0).toUpperCase()}
                      </div>
                      <span className={cn("text-base font-black font-display tracking-tight text-gradient from-slate-900 to-slate-500", isDarkMode && "from-white to-slate-400")}>{u.name}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleAccept(u)}
                        className="px-4 py-2.5 rounded-2xl bg-emerald-500 text-white text-[10px] font-black uppercase tracking-widest shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
                      >
                        {t('accept')}
                      </button>
                      <button 
                        onClick={() => handleDecline(u.id)}
                        className={cn(
                          "p-2.5 rounded-2xl border transition-all active:scale-95 shadow-sm group",
                          isDarkMode ? "bg-white/5 border-white/5 text-slate-400" : "bg-white border-slate-200 text-slate-400"
                        )}
                      >
                        <Trash2 size={16} className="group-hover:text-red-500" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className={cn(
        "p-6 rounded-3xl border border-dashed text-center space-y-2",
        isDarkMode ? "border-white/10" : "border-slate-200"
      )}>
        <p className="text-xs font-bold text-slate-400">{t('notes')}</p>
        <p className="text-[10px] text-slate-400 leading-relaxed">
          {activeSubTab === "invite" 
            ? t('link_account_msg') 
            : t('pending_msg')}
        </p>
      </div>
    </div>
  );
});
