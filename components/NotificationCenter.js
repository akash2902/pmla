'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { Bell, Heart, AlertTriangle, ShieldCheck, Mail, Sparkles, CheckSquare, X } from 'lucide-react';
import { useNotificationStore } from '@/store/useNotificationStore';

export default function NotificationCenter({ isOpen, onClose }) {
  const { notifications, markNotificationsAsRead } = useNotificationStore();

  const handleMarkAllRead = () => {
    markNotificationsAsRead();
  };

  const getIcon = (type) => {
    switch (type) {
      case 'upvote':
        return <Heart size={14} className="fill-amber-500 text-amber-500" />;
      case 'authority':
        return <ShieldCheck size={14} className="text-blue-500" />;
      case 'success':
        return <Sparkles size={14} className="text-emerald-500" />;
      default:
        return <AlertTriangle size={14} className="text-red-500" />;
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="absolute top-16 right-4 w-80 z-50 select-none pointer-events-none">
          
          {/* Invisible click backdrop to close */}
          <div className="fixed inset-0 z-40 pointer-events-auto cursor-default" onClick={onClose} />

          {/* Core Panel Card */}
          <motion.div
            initial={{ opacity: 0, y: -15, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -15, scale: 0.95 }}
            className="relative z-50 glass-panel p-4 rounded-3xl border border-white/60 shadow-2xl flex flex-col gap-3 pointer-events-auto max-h-96 overflow-y-auto no-scrollbar"
          >
            {/* Header controls */}
            <div className="flex justify-between items-center pb-2 border-b border-slate-100 dark:border-slate-800/80">
              <div className="flex items-center gap-1.5">
                <Bell size={15} className="text-amber-500" />
                <span className="text-xs font-black text-slate-800 dark:text-slate-200">
                  Notification Center
                </span>
              </div>
              <button
                onClick={handleMarkAllRead}
                className="text-[9.5px] font-black text-amber-600 hover:text-amber-700 bg-amber-500/10 px-2 py-1 rounded-lg"
              >
                Mark Read
              </button>
            </div>

            {/* Notifications Feed */}
            <div className="flex flex-col gap-2.5">
              {notifications.length === 0 ? (
                <div className="text-center py-8 text-slate-400 flex flex-col items-center justify-center gap-1.5">
                  <Mail size={24} className="text-slate-300" />
                  <span className="text-xs font-bold text-slate-500">Inbox is empty</span>
                  <span className="text-[9px] text-slate-400">You&apos;re all caught up!</span>
                </div>
              ) : (
                notifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`flex items-start gap-2.5 p-2.5 rounded-2xl border transition-all ${
                      notif.read
                        ? 'bg-transparent border-slate-100/30 dark:border-transparent opacity-75'
                        : 'bg-white/75 dark:bg-slate-900/60 border-slate-100 dark:border-slate-800/60 shadow-sm'
                    }`}
                  >
                    {/* Circle Indicator Category Icon */}
                    <div className="w-7 h-7 rounded-xl bg-slate-50 dark:bg-slate-800 flex items-center justify-center border border-slate-100/50 shrink-0 mt-0.5">
                      {getIcon(notif.type)}
                    </div>
                    
                    {/* Log Details */}
                    <div className="flex-1 flex flex-col gap-0.5">
                      <p className="text-[10.5px] text-slate-700 dark:text-slate-300 font-semibold leading-relaxed">
                        {notif.text}
                      </p>
                      <span className="text-[8.5px] text-slate-400 font-bold">{notif.time}</span>
                    </div>

                    {/* Unread Ring indicator */}
                    {!notif.read && (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0 mt-2 animate-pulse" />
                    )}
                  </div>
                ))
              )}
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
