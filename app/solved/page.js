'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ChevronLeft, CheckCircle, Clock, ShieldCheck, ThumbsUp, Activity, Award, Star } from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import NavBar from '@/components/NavBar';

// Mock list of resolved details for before/after comparison
const SOLVED_DETAILS = {
  5: {
    before: "https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=600&q=80",
    after: "https://images.unsplash.com/photo-1541888946425-d81bb19240f5?auto=format&fit=crop&w=600&q=80",
    duration: "32 Hours",
    satisfaction: 98,
    actionTaken: "Deployed 2 dump trucks and 5 municipal cleaning staff. Cleared 3 tons of plastic waste. Installed warning boards and a perimeter fence to discourage dumping."
  },
  6: {
    before: "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80",
    after: "https://images.unsplash.com/photo-1544724569-5f546fd6f2b5?auto=format&fit=crop&w=600&q=80",
    duration: "24 Hours",
    satisfaction: 95,
    actionTaken: "Cleared sewer lines using pressurized water jets. Cleaned overflow and disinfected the surrounding street sector."
  }
};

export default function SolvedIssues() {
  const router = useRouter();
  const { issues } = useIssueStore();

  // Find solved issues
  const solvedIssues = issues.filter(i => i.status === 'Solved');

  return (
    <div className="w-full min-h-screen flex flex-col p-4 overflow-y-auto no-scrollbar bg-slate-950 text-slate-100 select-none pb-28">
      
      {/* 1. HEADER SECTION (Back Arrow + Title) */}
      <div className="w-full flex items-center gap-3 shrink-0 z-30">
        <button
          onClick={() => router.push('/')}
          className="w-10 h-10 rounded-full glass-panel border border-white/70 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:scale-105 active:scale-95 transition-all"
        >
          <ChevronLeft size={20} className="mr-0.5" />
        </button>
        <div className="flex flex-col">
          <h1 className="text-base font-black text-slate-800 dark:text-slate-100 leading-none flex items-center gap-1.5">
            Solved Archive
            <CheckCircle size={15} className="text-emerald-500" />
          </h1>
          <span className="text-[10px] font-extrabold text-slate-400 dark:text-slate-500 tracking-wider uppercase mt-1">
            CONSTITUENCY TRUST CORNER
          </span>
        </div>
      </div>

      {/* 2. OVERALL TRANSPARENCY METRIC CARD */}
      <motion.div
        initial={{ y: 15, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full mt-4 glass-panel p-4 rounded-3xl border border-white/60 shadow-lg shrink-0 flex items-center justify-between"
      >
        <div className="flex flex-col gap-1.5">
          <span className="text-[9.5px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
            Consensus Statistics
          </span>
          <span className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1">
            <Star size={13} className="text-emerald-500 fill-emerald-500" />
            Citizen Satisfaction Score
          </span>
          <span className="text-[10px] text-slate-400 leading-none">Based on 140+ public resolution audits</span>
        </div>

        {/* Big percentage metric */}
        <div className="flex flex-col items-center justify-center bg-emerald-500/10 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 w-16 h-16 rounded-2xl border border-emerald-500/20 shrink-0">
          <span className="text-2xl font-black leading-none tracking-tight">96%</span>
          <span className="text-[7px] font-extrabold uppercase mt-1">Approval</span>
        </div>
      </motion.div>

      {/* 3. SOLVED CARDS FEED */}
      <div className="flex-1 flex flex-col gap-4 mt-4 pb-20">
        
        {solvedIssues.length === 0 ? (
          <div className="text-center py-16 flex flex-col items-center justify-center gap-2">
            <CheckCircle className="text-slate-300" size={36} />
            <span className="text-xs font-bold text-slate-500">No solved tickets found</span>
            <span className="text-[10px] text-slate-400 max-w-[200px]">
              Active resolutions are logged once citizens complete consensus sign-off.
            </span>
          </div>
        ) : (
          solvedIssues.map((issue, idx) => {
            // Determine closure time and closed by who
            const solvedEvent = issue.timeline?.find(t => t.status === 'Solved');
            const closedAt = solvedEvent?.time || issue.created_at || new Date().toISOString();
            const closedDateObj = new Date(closedAt);
            const daysSinceClosed = (new Date() - closedDateObj) / (1000 * 60 * 60 * 24);
            const showFullDetails = daysSinceClosed <= 7;
            const closedBy = issue.voteType === 'yuva_close' ? 'Yuva-Neta' : 'MLA';

            return (
              <motion.div
                key={issue.id}
                initial={{ y: 20, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: idx * 0.05 }}
                className="w-full glass-panel p-4 rounded-3xl border border-white/60 shadow-lg flex flex-col gap-3 relative"
              >
                {/* Title and Category Row */}
                <div className="flex justify-between items-start gap-1">
                  <div className="flex flex-col gap-0.5 max-w-[70%]">
                    <span className="text-[9px] font-bold text-emerald-500 tracking-wider uppercase">
                      ✓ SOLVED & AUDITED
                    </span>
                    <h3 className="text-xs font-bold text-slate-800 dark:text-slate-200 leading-snug line-clamp-2">
                      {issue.title}
                    </h3>
                    <span className="text-[9px] text-slate-400 font-semibold truncate">{issue.ward}</span>
                  </div>
                  
                  {/* Category Pill Tag */}
                  <span className="text-[8.5px] font-extrabold uppercase bg-emerald-500/10 text-emerald-600 px-2 py-0.5 rounded-full">
                    {issue.category}
                  </span>
                </div>

                {/* Conditional Rendering based on 7-day rule */}
                {showFullDetails ? (
                  <>
                    {/* PHOTO */}
                    <div className="w-full h-32 rounded-2xl overflow-hidden shrink-0 border border-slate-100 dark:border-slate-800/80 relative">
                      <img src={issue.image || "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=600&q=80"} alt="Issue" className="w-full h-full object-cover" />
                      <span className="absolute bottom-2 left-2 px-2 py-0.5 bg-slate-900/90 text-white text-[8px] font-black uppercase tracking-wider rounded-lg backdrop-blur-md">
                        Issue Logged Photo
                      </span>
                    </div>

                    <div className="flex flex-col gap-1.5 mt-1">
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-relaxed font-semibold">
                        {issue.description}
                      </span>
                    </div>

                    {/* Meta details */}
                    <div className="grid grid-cols-2 gap-2 mt-0.5">
                      <div className="flex flex-col gap-0.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-900/40 border border-slate-100/40">
                        <span className="text-[8.5px] font-black text-slate-500 uppercase">Posted Date</span>
                        <span className="text-[10px] font-bold text-slate-700 dark:text-slate-200">
                          {issue.created_at ? new Date(issue.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Unknown'}
                        </span>
                      </div>
                      <div className="flex flex-col gap-0.5 p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                        <span className="text-[8.5px] font-black text-emerald-600 uppercase">Resolved By</span>
                        <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                          {closedBy} Authority
                        </span>
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Basic Meta Details for > 7 days */}
                    <div className="flex flex-col gap-2 mt-1 p-3 rounded-2xl bg-slate-900/40 border border-white/5">
                      <div className="flex justify-between items-center text-[9px] font-black text-slate-500 uppercase border-b border-white/5 pb-2">
                        <span>Date Raised</span>
                        <span className="text-slate-300">
                          {issue.created_at ? new Date(issue.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Unknown'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[9px] font-black text-slate-500 uppercase pt-0.5">
                        <span>Date Closed</span>
                        <span className="text-emerald-500">
                          {closedDateObj.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                      </div>
                    </div>
                  </>
                )}

              </motion.div>
            );
          })
        )}

      </div>

      <NavBar />
    </div>
  );
}
