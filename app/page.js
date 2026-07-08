'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Bell, ShieldAlert, Sparkles, User, HelpCircle, Activity, Shield, Trophy, RotateCcw } from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import { useNotificationStore } from '@/store/useNotificationStore';
import useConstituency from '@/features/constituency/hooks/useConstituency';
import LocationPrompt from '@/features/constituency/components/LocationPrompt';
import dynamic from 'next/dynamic';
import CategoryPills from '@/components/CategoryPills';
import IssuesDropdownList from '@/components/IssuesDropdownList';
const InteractiveMap = dynamic(() => import('@/components/InteractiveMap'), { ssr: false });
import FloatingStats from '@/components/FloatingStats';
import ReportModal from '@/components/ReportModal';
import DiscussionSheet from '@/components/DiscussionSheet';
import NotificationCenter from '@/components/NotificationCenter';
import PendingVerificationSheet from '@/components/PendingVerificationSheet';
import NavBar from '@/components/NavBar';

export default function Home() {
  const router = useRouter();
  const { reputationScore, reputationLevel, undoAction, triggerUndo } = useIssueStore();
  const { notifications } = useNotificationStore();
  const subscribeIssues = useIssueStore(state => state.subscribeIssues);
  const subscribeNotifications = useNotificationStore(state => state.subscribeNotifications);
  const { activeConstituency } = useConstituency();
  const [isNotifOpen, setNotifOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const unsubRef = useRef(null);
  const [activeMlaDetails, setActiveMlaDetails] = useState(null);

  useEffect(() => {
    if (!activeConstituency?.eci_code) return;
    const fetchActiveMla = async () => {
      try {
        const { doc, getDoc } = await import('firebase/firestore');
        const { db } = await import('@/lib/firebase/client');
        const docRef = doc(db, 'mla_registry', activeConstituency.eci_code);
        const snap = await getDoc(docRef);
        if (snap.exists()) {
          setActiveMlaDetails(snap.data());
        } else {
          setActiveMlaDetails(null);
        }
      } catch (e) {
        console.error("Failed to fetch active MLA details:", e);
      }
    };
    fetchActiveMla();
  }, [activeConstituency?.eci_code]);

  // Count unread notifications
  const unreadCount = notifications.filter(n => !n.read).length;

  // Sync constituency changes with Firestore issues listener
  // Use a ref for unsubscribe to avoid adding it to deps (would cause infinite loop)
  useEffect(() => {
    // Cleanup previous listener first
    if (unsubRef.current) {
      unsubRef.current();
      unsubRef.current = null;
    }
    if (activeConstituency) {
      subscribeIssues(activeConstituency.eci_code);
      subscribeNotifications(activeConstituency.eci_code);
      // Store the unsubscriber from Zustand state directly via getState() — not reactive
      setTimeout(() => {
        unsubRef.current = useIssueStore.getState().unsubscribeIssues;
      }, 100);
    }
    return () => {
      if (unsubRef.current) {
        unsubRef.current();
        unsubRef.current = null;
      }
      const notificationsUnsub = useNotificationStore.getState().unsubscribeNotifications;
      if (notificationsUnsub) {
        notificationsUnsub();
      }
    };
  }, [activeConstituency]);


  // Real-time background simulation & SW registration
  useEffect(() => {
    setMounted(true);
    
    // Register PWA service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((reg) => console.log('PWA Service Worker registered scope:', reg.scope))
        .catch((err) => console.error('PWA Service Worker registration failed:', err));
    }

    // Disabled live background data simulator to allow clean manual testing
    // const interval = setInterval(() => {
    //   mockRealTimeUpdate();
    // }, 16000);
    // return () => clearInterval(interval);
  }, []);

  if (!mounted) return null;

  return (
    <div className="fixed inset-0 w-screen h-screen flex flex-col p-4 overflow-hidden bg-slate-950 text-slate-100 z-0">
      
      {/* Location/Constituency Setup Selector Modal */}
      <LocationPrompt />

      {/* 1. TOP HEADER SECTION */}
      <div className="w-full flex justify-between items-center z-30 shrink-0">
        
        {/* App Title & Subtitle */}
        <div className="flex flex-col select-none">
          <h1 className="text-xl font-black text-slate-800 dark:text-slate-100 flex items-center gap-1.5 leading-none">
            {activeConstituency ? `${activeConstituency.name} Connect` : 'Jan Sampark'}
            <Sparkles size={14} className="text-amber-500 fill-amber-500 animate-pulse" />
          </h1>
          <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 tracking-wider uppercase mt-1">
            {activeConstituency ? `MLA: ${activeMlaDetails?.name || activeConstituency.mla_name} (${activeMlaDetails?.party || activeConstituency.mla_party})` : 'Detecting Location...'}
          </span>
        </div>        {/* Action Widgets */}
        <div className="flex items-center gap-2.5 relative">
          
          {/* Reputation Badge Pill */}
          <div className="hidden min-[380px]:flex items-center gap-1 glass-panel px-2.5 py-1 rounded-full border border-white/60 select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
            <span className="text-[9px] font-black text-slate-650 dark:text-slate-300">
              REP: {reputationScore}
            </span>
          </div>

          {/* Glowing Notification Bell */}
          <button
            onClick={() => setNotifOpen(!isNotifOpen)}
            className="w-10 h-10 rounded-full glass-panel border border-white/70 shadow-sm flex items-center justify-center text-slate-600 dark:text-slate-350 hover:scale-105 active:scale-95 transition-all relative"
          >
            <Bell size={18} className={unreadCount > 0 ? 'animate-[swing_1.5s_ease_infinite]' : ''} />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 rounded-full bg-red-500 text-white text-[8px] font-black flex items-center justify-center border border-white dark:border-[#090d16] animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notification Center Dropdown */}
          <NotificationCenter isOpen={isNotifOpen} onClose={() => setNotifOpen(false)} />

          {/* MLA Representative Portrait */}
          <div 
            onClick={() => {
              localStorage.removeItem('jan_sampark_constituency_code');
              window.location.reload();
            }}
            className="w-10 h-10 rounded-full glass-panel border-2 border-white dark:border-[#090d16] overflow-hidden select-none cursor-pointer hover:scale-105 active:scale-95 transition-all bg-slate-900" 
            title="Click to Change Constituency"
          >
            {(() => {
              const photo = activeMlaDetails?.photo || activeConstituency?.mla_photo_url;
              const name = activeMlaDetails?.name || activeConstituency?.mla_name || 'MLA';
              if (photo) {
                return <img src={photo} alt={name} className="w-full h-full object-cover" />;
              }
              return (
                <img 
                  src={`https://api.dicebear.com/7.x/initials/svg?seed=${name}&backgroundColor=f59e0b&textColor=0f172a`} 
                  alt="MLA Avatar" 
                  className="w-full h-full object-cover" 
                />
              );
            })()}
          </div>

        </div>
      </div>

      {/* 2. CATEGORY FILTER TABS */}
      <CategoryPills />
      <IssuesDropdownList />

      {/* 3. MAIN INTERACTIVE MAP CONTAINER */}
      <InteractiveMap />

      {/* 4. FLOATING METRICS STATS SECTION */}
      <FloatingStats />

      {/* 5. OVERLAYS & SHEETS MOUNTS */}
      <ReportModal />
      <DiscussionSheet />
      <PendingVerificationSheet />
      <NavBar />

      {/* Floating Undo Toast Banner */}
      <AnimatePresence>
        {undoAction && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 glass-panel border border-amber-500/30 px-4 py-3 rounded-2xl flex items-center gap-4 shadow-xl select-none w-[90%] max-w-[400px]"
          >
            <div className="flex flex-col flex-1 gap-0.5">
              <span className="text-[10px] font-black text-amber-500 uppercase tracking-wider">Report Submitted</span>
              <p className="text-xs font-semibold text-slate-300 truncate">&quot;{undoAction.title}&quot;</p>
            </div>
            <button
              onClick={triggerUndo}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-xs font-black text-slate-950 transition-all shrink-0"
            >
              Undo
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Background visual element alerts if there are critical pending reviews */}
      <div className="w-full mt-4 select-none shrink-0 mb-6 hidden md:block">
        <div className="glass-panel px-4 py-3 rounded-[1.5rem] border border-white/60 flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
            <Activity size={16} />
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="text-[10px] font-black text-slate-500 dark:text-slate-400">
              REP STATUS: {reputationLevel.toUpperCase()}
            </span>
            <p className="text-[10px] text-slate-400 leading-none">
              Verify pending resolutions around your constituency to unlock moderation privileges.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
}
