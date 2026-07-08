'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, AlertCircle, CheckCircle, Activity, Compass } from 'lucide-react';
import { useIssueStore, PALAM_WARDS } from '@/store/useIssueStore';
import useConstituency from '@/features/constituency/hooks/useConstituency';

export default function FloatingStats() {
  const { activeConstituency } = useConstituency();
  const { issues } = useIssueStore();
  const [selectedWard, setSelectedWard] = useState('');
  const [isWardDropdownOpen, setWardDropdownOpen] = useState(false);

  // Set first ward when constituency changes
  useEffect(() => {
    if (activeConstituency?.wards?.length > 0) {
      setSelectedWard(activeConstituency.wards[0]);
    } else {
      setSelectedWard(PALAM_WARDS[0]);
    }
  }, [activeConstituency]);

  const wardsList = activeConstituency?.wards || PALAM_WARDS;

  // Dynamic statistics calculations
  const activeIssues = issues.filter(i => i.status !== "Solved");
  const solvedIssues = issues.filter(i => i.status === "Solved");

  // Critical issues: Active issues matching "Safety" category in the selected ward
  const criticalCount = activeIssues.filter(i => i.ward === selectedWard && i.category === "Safety").length;
  // Fallback default: if 0, show the total Safety issues in the selected ward, or let it reflect real database
  const activeCount = activeIssues.length;
  const solvedCount = solvedIssues.length;

  return (
    <div className="relative w-full px-4 mt-2 mb-28 flex md:grid flex-nowrap md:grid-cols-3 overflow-x-auto md:overflow-x-visible gap-3 pb-2 md:pb-0 scrollbar-none z-30 pointer-events-auto shrink-0 select-none">
      
      {/* 1. Open Issues Near You Widget (With Ward Selector Dropdown) */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.1 }}
        className="glass-panel p-4 rounded-3xl flex items-center justify-between border border-white/60 shadow-lg relative min-h-[92px] shrink-0 w-[280px] md:w-auto"
      >
        <div className="flex flex-col gap-1 pr-2 max-w-[70%]">
          <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
            Near You
          </span>
          <div className="relative">
            <button
              onClick={() => setWardDropdownOpen(!isWardDropdownOpen)}
              className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-slate-900 focus:outline-none"
            >
              <Compass size={13} className="text-amber-500 shrink-0" />
              <span className="truncate max-w-[120px]">
                {selectedWard ? (selectedWard.includes(" - ") ? selectedWard.split(" - ")[1] : selectedWard) : "Select Ward"}
              </span>
              <ChevronDown size={12} className={`transition-transform duration-300 ${isWardDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* Dropdown list */}
            <AnimatePresence>
              {isWardDropdownOpen && (
                <motion.div
                  initial={{ y: -10, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  exit={{ y: -10, opacity: 0 }}
                  className="absolute left-0 bottom-full mb-2 w-48 rounded-2xl bg-slate-900/95 backdrop-blur-xl p-2 shadow-2xl z-50 border border-white/10 max-h-48 overflow-y-auto no-scrollbar pointer-events-auto"
                >
                  {wardsList.map((ward) => (
                    <button
                      key={ward}
                      onClick={() => {
                        setSelectedWard(ward);
                        setWardDropdownOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 rounded-xl text-[10.5px] font-semibold transition-colors truncate ${
                        selectedWard === ward
                          ? 'bg-amber-500 text-slate-950 font-bold'
                          : 'text-slate-300 hover:bg-white/5'
                      }`}
                    >
                      {ward.includes(" - ") ? ward.split(" - ")[1] : ward}
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <span className="text-[10px] text-slate-400 font-medium">Open Issues Near You</span>
        </div>

        {/* Big Red Count Indicator */}
        <div className="flex flex-col items-center justify-center bg-red-500/10 dark:bg-red-500/20 text-red-500 w-14 h-14 rounded-2xl shrink-0 border border-red-500/20">
          <span className="text-2xl font-black tracking-tight leading-none">{criticalCount}</span>
          <span className="text-[7.5px] font-bold uppercase tracking-wider mt-0.5">Critical</span>
        </div>
      </motion.div>

      {/* 2. Open Issues Widget */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.15 }}
        className="glass-panel p-4 rounded-3xl flex items-center justify-between border border-white/60 shadow-lg min-h-[92px] shrink-0 w-[280px] md:w-auto"
      >
        <div className="flex flex-col gap-1 pr-2 max-w-[70%]">
          <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
            Constituency Wide
          </span>
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 truncate">
            <Activity size={14} className="text-orange-500 shrink-0" />
            {activeConstituency ? `${activeConstituency.name} Backlog` : 'Backlog'}
          </span>
          <span className="text-[10px] text-slate-400 font-medium">Active pending files</span>
        </div>

        {/* Orange Count Indicator */}
        <div className="flex flex-col items-center justify-center bg-orange-500/10 dark:bg-orange-500/20 text-orange-600 dark:text-orange-400 w-14 h-14 rounded-2xl shrink-0 border border-orange-500/20">
          <span className="text-xl font-black tracking-tight leading-none">{activeCount}</span>
          <span className="text-[7.5px] font-bold uppercase tracking-wider mt-0.5">Active</span>
        </div>
      </motion.div>

      {/* 3. Solved Today Widget */}
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ delay: 0.2 }}
        className="glass-panel p-4 rounded-3xl flex items-center justify-between border border-white/60 shadow-lg min-h-[92px] shrink-0 w-[280px] md:w-auto"
      >
        <div className="flex flex-col gap-1">
          <span className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
            Daily Metrics
          </span>
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <CheckCircle size={14} className="text-emerald-500" />
            Solved Total
          </span>
          <span className="text-[10px] text-slate-400 font-medium">Verified by consensus</span>
        </div>

        {/* Green Count Indicator */}
        <div className="flex flex-col items-center justify-center bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 w-14 h-14 rounded-2xl shrink-0 border border-emerald-500/20">
          <span className="text-2xl font-black tracking-tight leading-none">{solvedCount}</span>
          <span className="text-[7.5px] font-bold uppercase tracking-wider mt-0.5">Cleared</span>
        </div>
      </motion.div>

    </div>
  );
}
