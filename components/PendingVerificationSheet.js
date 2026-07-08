'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, CheckCircle2, Clock, MapPin, Sparkles, HelpCircle, User, Award } from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import { useAuthStore } from '@/store/useAuthStore';
import { CATEGORY_COLORS } from '@/lib/constants/categories';

export default function PendingVerificationSheet() {
  const { isPendingOpen, setPendingOpen, issues, votePendingIssue } = useIssueStore();
  const { currentUser, userProfile } = useAuthStore();
  const [activeTab, setActiveTab] = useState('mla'); // mla | yuva

  if (!isPendingOpen || !userProfile || userProfile.role !== 'yuvanaeta') return null;

  // Filter issues of Yuva-Neta's constituency that are in pending_verification status
  const constituencyIssues = issues.filter(
    (i) => i.constituency_id === userProfile.constituency_id && i.status === 'pending_verification'
  );

  const mlaClosedIssues = constituencyIssues.filter((i) => i.voteType === 'mla_close');
  const yuvaClosedIssues = constituencyIssues.filter((i) => i.voteType === 'yuva_close');

  const activeIssues = activeTab === 'mla' ? mlaClosedIssues : yuvaClosedIssues;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none select-none">
        
        {/* Backdrop overlay */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setPendingOpen(false)}
          className="absolute inset-0 bg-slate-950/40 backdrop-blur-md pointer-events-auto cursor-pointer"
        />

        {/* Slide up sheet */}
        <motion.div
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', damping: 26, stiffness: 210 }}
          className="relative w-full max-w-[480px] rounded-t-[2.5rem] glass-panel border-t border-white/60 p-6 flex flex-col gap-4 shadow-2xl pointer-events-auto z-10 h-[80vh] bg-slate-950/95"
        >
          {/* Handle bar */}
          <div className="w-12 h-1 bg-slate-700 rounded-full mx-auto -mt-2 mb-2 shrink-0" />

          {/* Header */}
          <div className="flex justify-between items-center shrink-0">
            <div className="flex flex-col">
              <h2 className="text-base font-black text-slate-100 flex items-center gap-1.5 leading-none">
                Pending Verification
                <Sparkles size={14} className="text-amber-500 fill-amber-500 animate-pulse" />
              </h2>
              <span className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider">
                {userProfile.constituency_id} • Moderator Panel
              </span>
            </div>
            <button
              onClick={() => setPendingOpen(false)}
              className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-slate-400 hover:text-white shrink-0"
            >
              <X size={16} />
            </button>
          </div>

          {/* Two Categories Tab Selector */}
          <div className="flex bg-slate-900 p-1 rounded-2xl shrink-0 border border-white/5">
            <button
              onClick={() => setActiveTab('mla')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'mla'
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Award size={13} />
              <span>By MLA ({mlaClosedIssues.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('yuva')}
              className={`flex-1 py-2.5 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'yuva'
                  ? 'bg-amber-500 text-slate-950 font-bold shadow-md'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <User size={13} />
              <span>By Yuva-Neta ({yuvaClosedIssues.length})</span>
            </button>
          </div>

          {/* Scrollable Issue List */}
          <div className="flex-1 overflow-y-auto no-scrollbar flex flex-col gap-4 pb-8">
            {activeIssues.length === 0 ? (
              <div className="text-center py-16 flex flex-col items-center justify-center gap-3">
                <CheckCircle2 className="text-slate-700" size={40} />
                <span className="text-xs font-bold text-slate-450">All cleared here!</span>
                <span className="text-[10px] text-slate-500 max-w-[240px]">
                  No pending complaints awaiting verification in this category.
                </span>
              </div>
            ) : (
              activeIssues.map((issue) => {
                const colors = CATEGORY_COLORS[issue.category] || CATEGORY_COLORS.Safety;
                const votesCount = issue.verification_votes?.length || 0;
                const hasVoted = issue.verification_votes?.includes(currentUser?.uid);

                return (
                  <div
                    key={issue.id}
                    className="p-4 rounded-3xl bg-slate-900/60 border border-white/5 flex flex-col gap-3 shadow-lg"
                  >
                    {/* Header info */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colors.hex }} />
                        <span className="text-[9.5px] font-black uppercase text-slate-350 tracking-wider">
                          {issue.category}
                        </span>
                      </div>
                      <span className="text-[8.5px] font-semibold text-slate-500">
                        {issue.created_at ? new Date(issue.created_at).toLocaleDateString('en-US', { day: 'numeric', month: 'short' }) : 'Recently'}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1">
                      <h3 className="text-xs font-bold text-slate-100">{issue.title}</h3>
                      <p className="text-[10.5px] text-slate-400 font-semibold leading-relaxed line-clamp-2">
                        {issue.description}
                      </p>
                    </div>

                    <div className="flex items-center gap-2.5 text-[9.5px] font-bold text-slate-500">
                      <span className="flex items-center gap-1">
                        <MapPin size={11} className="text-slate-600" />
                        {issue.ward ? (issue.ward.includes(" - ") ? issue.ward.split(" - ")[1] : issue.ward) : "General Area"}
                      </span>
                    </div>

                    {/* Progress Indicator for 3 votes */}
                    <div className="flex flex-col gap-1 mt-1 bg-slate-950/40 p-2.5 rounded-2xl border border-white/5">
                      <div className="flex justify-between items-center text-[9px] font-black">
                        <span className="text-slate-450">Resolution Verification Status</span>
                        <span className="text-amber-500">{votesCount}/3 Consensus Sign-offs</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden mt-1">
                        <div
                          className="h-full bg-gradient-to-r from-amber-500 to-yellow-400 transition-all duration-300"
                          style={{ width: `${(votesCount / 3) * 100}%` }}
                        />
                      </div>
                      <button
                        onClick={() => votePendingIssue(issue.id)}
                        disabled={hasVoted}
                        className="mt-2.5 w-full h-9 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 disabled:bg-emerald-500/10 disabled:text-emerald-500 disabled:border disabled:border-emerald-500/20 disabled:scale-100 text-slate-950 text-xs font-black transition-all flex items-center justify-center gap-1.5 shadow-md shadow-amber-500/5"
                      >
                        <CheckCircle2 size={13} />
                        <span>{hasVoted ? 'Verified Resolution' : 'Verify Resolution'}</span>
                      </button>
                    </div>

                  </div>
                );
              })
            )}
          </div>

        </motion.div>
      </div>
    </AnimatePresence>
  );
}
