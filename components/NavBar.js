'use client';

import { usePathname, useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useRef } from 'react';
import { PlusCircle, Map, CheckCircle2, Shield, User, LogIn, LogOut, BadgeCheck, Camera, AlertCircle } from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import { useAuthStore } from '@/store/useAuthStore';
import { db } from '@/lib/firebase/client';
import { doc, updateDoc } from 'firebase/firestore';
import useConstituency from '@/features/constituency/hooks/useConstituency';

export default function NavBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { 
    setReportModalOpen, 
    setSelectedIssueId, 
    isReportModalOpen, 
    isDiscussionOpen,
    isPendingOpen,
    setPendingOpen,
    issues
  } = useIssueStore();
  const { currentUser, userProfile, signOut, updateProfileAvatar } = useAuthStore();
  const { activeConstituency } = useConstituency();

  const [isProfileOpen, setProfileOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const profileFileInputRef = useRef(null);

  if (isReportModalOpen || isDiscussionOpen) return null;

  const handleAvatarChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setIsUploading(true);
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 200;
        canvas.height = 200;
        ctx.drawImage(img, 0, 0, 200, 200);
        
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.6);
        try {
          const userRef = doc(db, 'users', currentUser.uid);
          await updateDoc(userRef, { avatar: compressedBase64 });
          useAuthStore.setState({
            userProfile: {
              ...userProfile,
              avatar: compressedBase64
            }
          });
        } catch (error) {
          console.error("Failed to update profile avatar:", error);
        }
        setIsUploading(false);
      };
    };
    reader.readAsDataURL(file);
  };

  const handleTabClick = (tab) => {
    if (tab === 'new') {
      if (pathname !== '/') {
        router.push('/');
        setTimeout(() => {
          setReportModalOpen(true);
        }, 150);
      } else {
        setReportModalOpen(true);
      }
    } else if (tab === 'map') {
      setSelectedIssueId(null);
      if (pathname !== '/') {
        router.push('/');
      }
    } else if (tab === 'solved') {
      if (pathname !== '/solved') {
        router.push('/solved');
      }
    } else if (tab === 'portal') {
      const info = getPortalTabInfo();
      if (info.type === 'profile') {
        setProfileOpen(!isProfileOpen);
      } else if (info.type === 'logout') {
        signOut();
        router.push('/');
      } else {
        if (currentUser && userProfile) {
          if (userProfile.role === 'admin') {
            router.push('/admin');
          } else if (userProfile.role === 'mla') {
            router.push('/mp');
          }
        } else {
          router.push('/login');
        }
      }
    }
  };

  // Resolve what portal tab displays
  const getPortalTabInfo = () => {
    if (!currentUser || !userProfile) {
      return {
        label: "Sign In",
        icon: <LogIn size={20} className="stroke-[2.2]" />,
        active: pathname === '/login',
        type: 'link'
      };
    }
    
    if (userProfile.role === 'admin') {
      return {
        label: "Admin",
        icon: <Shield size={20} className="stroke-[2.2] text-amber-500" />,
        active: pathname === '/admin',
        type: 'link'
      };
    }
    
    if (userProfile.role === 'mla') {
      return {
        label: "MLA Desk",
        icon: <BadgeCheck size={20} className="stroke-[2.2] text-amber-500" />,
        active: pathname === '/mp',
        type: 'link'
      };
    }

    if (userProfile.role === 'yuvanaeta') {
      return {
        label: "Profile",
        icon: userProfile.avatar ? (
          <img src={userProfile.avatar} alt="Avatar" className="w-6 h-6 rounded-full object-cover border border-amber-500/50" />
        ) : (
          <User size={20} className="stroke-[2.2] text-amber-500" />
        ),
        active: isProfileOpen,
        type: 'profile'
      };
    }
    
    return {
      label: "Sign Out",
      icon: <LogOut size={20} className="stroke-[2.2] text-red-400" />,
      active: false,
      type: 'logout'
    };
  };

  const portalInfo = getPortalTabInfo();

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-[440px] h-20 z-50 pointer-events-none">
      
      {/* Curved blur tray panel */}
      <div className="absolute inset-0 rounded-[2rem] glass-panel border border-white/50 shadow-2xl backdrop-blur-2xl pointer-events-auto" />

      {/* Tabs list */}
      <div className="relative w-full h-full flex items-center justify-between px-4 pointer-events-auto">
        
        {/* New Issue Tab */}
        <button
          onClick={() => handleTabClick('new')}
          className="flex flex-col items-center justify-center gap-1 w-16 h-full text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors group"
        >
          <div className="p-1 rounded-lg group-hover:bg-slate-100 dark:group-hover:bg-slate-800 transition-all duration-300">
            <PlusCircle size={20} className="stroke-[2.2]" />
          </div>
          <span className="text-[10px] font-bold tracking-wide">New Issue</span>
        </button>

        {/* Solved Issues Tab */}
        <button
          onClick={() => handleTabClick('solved')}
          className={`flex flex-col items-center justify-center gap-1 w-16 h-full transition-colors group ${
            pathname === '/solved' 
              ? 'text-emerald-600 dark:text-emerald-400' 
              : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <div className={`p-1 rounded-lg transition-all duration-300 ${
            pathname === '/solved' 
              ? 'bg-emerald-500/10' 
              : 'group-hover:bg-slate-100 dark:group-hover:bg-slate-800'
          }`}>
            <CheckCircle2 size={20} className="stroke-[2.2]" />
          </div>
          <span className="text-[10px] font-bold tracking-wide">Solved</span>
        </button>

        {/* Pending Verification Tab (Yuva-Netas only when viewing mapped constituency) */}
        {userProfile && userProfile.role === 'yuvanaeta' && activeConstituency?.eci_code === userProfile.constituency_id && (
          <button
            onClick={() => setPendingOpen(!isPendingOpen)}
            className={`flex flex-col items-center justify-center gap-1 w-16 h-full transition-colors group ${
              isPendingOpen 
                ? 'text-amber-500' 
                : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
            }`}
          >
            <div className={`p-1 rounded-lg transition-all duration-300 relative ${
              isPendingOpen 
                ? 'bg-amber-500/10' 
                : 'group-hover:bg-slate-100 dark:group-hover:bg-slate-800'
            }`}>
              <AlertCircle size={20} className="stroke-[2.2]" />
              {issues.filter(i => i.constituency_id === userProfile.constituency_id && i.status === 'pending_verification').length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-amber-500 rounded-full border border-slate-950 animate-pulse z-30 shadow-[0_0_8px_rgba(245,158,11,0.8)]"></span>
              )}
            </div>
            <span className="text-[10px] font-bold tracking-wide">Pending</span>
          </button>
        )}

        {/* Elevated Centered Map Tab */}
        <div className="relative -top-6 w-16 h-16 flex items-center justify-center pointer-events-auto">
          {/* External rotating/pulsing glow rings */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-amber-500 to-yellow-300 opacity-20 blur-md animate-pulse pointer-events-none" />
          
          {/* Main Elevated Button */}
          <motion.button
            onClick={() => handleTabClick('map')}
            whileHover={{ scale: 1.1, y: -4 }}
            whileTap={{ scale: 0.95 }}
            className={`w-14 h-14 rounded-full flex flex-col items-center justify-center text-white border-2 border-white/70 shadow-lg glow-gold pointer-events-auto ${
              pathname === '/' 
                ? 'bg-gradient-to-tr from-amber-600 via-amber-500 to-yellow-400' 
                : 'bg-gradient-to-tr from-slate-700 via-slate-600 to-slate-800'
            }`}
          >
            <Map size={20} className="stroke-[2.2]" />
            <span className="text-[8px] font-bold tracking-wider mt-0.5 uppercase">Map</span>
          </motion.button>
        </div>

        {/* Dynamic Portal Tab */}
        <button
          onClick={() => handleTabClick('portal')}
          className={`flex flex-col items-center justify-center gap-1 w-16 h-full transition-colors group ${
            portalInfo.active
              ? 'text-amber-500'
              : 'text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-200'
          }`}
        >
          <div className={`p-1 rounded-lg transition-all duration-300 ${
            portalInfo.active
              ? 'bg-amber-500/10'
              : 'group-hover:bg-slate-100 dark:group-hover:bg-slate-800'
          }`}>
            {portalInfo.icon}
          </div>
          <span className="text-[10px] font-bold tracking-wide truncate max-w-full">
            {portalInfo.label}
          </span>
        </button>

        {/* Live Yuva-Neta Profile Photo Upload Popover Panel Overlay */}
        <AnimatePresence>
          {isProfileOpen && userProfile && userProfile.role === 'yuvanaeta' && (
            <motion.div
              initial={{ opacity: 0, y: 25, x: "-50%", scale: 0.95 }}
              animate={{ opacity: 1, y: 0, x: "-50%", scale: 1 }}
              exit={{ opacity: 0, y: 25, x: "-50%", scale: 0.95 }}
              className="absolute bottom-24 left-1/2 w-72 h-[375px] glass-panel border border-white/60 p-5 rounded-[2rem] shadow-2xl flex flex-col justify-between items-center text-center pointer-events-auto z-50 bg-slate-950/95"
            >
              <div className="flex justify-between items-center w-full border-b border-white/5 pb-2 shrink-0">
                <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest">Profile Desk</span>
                <button 
                  onClick={() => setProfileOpen(false)}
                  className="text-slate-400 hover:text-white text-[10px] font-black"
                >
                  Close
                </button>
              </div>

              {/* Interactive Avatar Circle with Camera Hover */}
              <div 
                onClick={() => profileFileInputRef.current && profileFileInputRef.current.click()}
                className="relative w-20 h-20 rounded-full border-2 border-amber-500/50 shadow-xl overflow-hidden cursor-pointer hover:scale-105 active:scale-95 group transition-all shrink-0 bg-slate-900 flex items-center justify-center"
              >
                {userProfile.avatar ? (
                  <img src={userProfile.avatar} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <div className="text-slate-400 text-[10px] font-black uppercase">No Photo</div>
                )}
                {/* Camera Hover Overlay */}
                <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity duration-200">
                  <Camera size={18} className="text-amber-400 animate-pulse" />
                </div>
                
                {isUploading && (
                  <div className="absolute inset-0 bg-slate-950/80 flex items-center justify-center">
                    <div className="w-4 h-4 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
                  </div>
                )}
              </div>
              
              <input 
                type="file" 
                ref={profileFileInputRef} 
                onChange={handleAvatarChange} 
                accept="image/*" 
                className="hidden" 
              />

              <div className="flex flex-col gap-0.5 shrink-0">
                <h4 className="text-xs font-black text-slate-100 leading-tight">{userProfile.displayName}</h4>
                <p className="text-[9.5px] font-bold text-slate-400 truncate max-w-[220px] mt-0.5">{userProfile.phone || userProfile.email}</p>
                {userProfile.role === 'yuvanaeta' && (
                  <p className="text-[9px] font-black text-slate-500 tracking-wider uppercase mt-1.5 leading-none">
                    ECI Mapped: <span className="text-teal-400 font-extrabold">{userProfile.constituency_id || 'Not Appointed'}</span>
                  </p>
                )}
                <span className="text-[8px] font-extrabold uppercase text-amber-500 tracking-wider mt-2.5 bg-amber-500/10 border border-amber-500/20 px-2.5 py-0.5 rounded-full inline-block mx-auto leading-none">
                  Yuva-Neta Moderator
                </span>
              </div>

              <button
                onClick={async () => {
                  if (confirm("Are you sure you want to step down and resign from your Yuva-Neta Moderator privileges?")) {
                    setProfileOpen(false);
                    const userRef = doc(db, 'users', currentUser.uid);
                    await updateDoc(userRef, { role: 'citizen' });
                    window.location.reload();
                  }
                }}
                className="w-full py-2 rounded-xl bg-slate-900 border border-white/10 hover:bg-white/5 text-[10px] font-black text-slate-350 transition-all active:scale-[0.98] shrink-0"
              >
                Step Down (Resign)
              </button>

              <button
                onClick={() => {
                  setProfileOpen(false);
                  signOut();
                  router.push('/');
                }}
                className="w-full py-2.5 rounded-xl bg-red-950/20 border border-red-500/25 hover:bg-red-500 hover:text-slate-950 text-[10px] font-black text-red-400 transition-all active:scale-[0.98] shrink-0"
              >
                Sign Out Account
              </button>
            </motion.div>
          )}
        </AnimatePresence>

      </div>
    </div>
  );
}
