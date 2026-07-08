'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, MessageSquare, ThumbsUp, MapPin, ListCollapse, List } from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import { CATEGORY_COLORS } from '@/lib/constants/categories';

export default function IssuesDropdownList() {
  const { issues, activeCategory, setSelectedIssueId, upvoteIssue } = useIssueStore();
  const [isOpen, setIsOpen] = useState(false);

  // Filter unresolved issues matching category
  const filteredIssues = issues.filter(
    (issue) => (activeCategory === 'All' || issue.category === activeCategory) && issue.status !== 'Solved'
  );

  if (filteredIssues.length === 0) return null;

  return (
    <div className="w-full px-4 mb-2 z-20 select-none pointer-events-auto">
      
      {/* Trigger bar */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="w-full py-2.5 px-4 rounded-2xl glass-panel border border-white/50 dark:border-white/10 flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 transition-all hover:bg-white/50 dark:hover:bg-slate-800/40"
      >
        <span className="flex items-center gap-2">
          {isOpen ? <ListCollapse size={14} className="text-amber-500" /> : <List size={14} className="text-amber-500" />}
          Open {activeCategory === 'All' ? 'Civic' : activeCategory} Issues ({filteredIssues.length})
        </span>
        <ChevronDown size={14} className={`transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Accordion List Body */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden mt-1 bg-slate-900/90 backdrop-blur-xl border border-white/10 rounded-2xl max-h-[220px] overflow-y-auto no-scrollbar shadow-2xl flex flex-col divide-y divide-white/5"
          >
            {filteredIssues.map((issue) => {
              const colors = CATEGORY_COLORS[issue.category] || CATEGORY_COLORS.Safety;
              return (
                <div 
                  key={issue.id} 
                  className="p-3 hover:bg-white/[0.02] flex items-center justify-between gap-4 transition-colors"
                >
                  <div className="flex flex-col gap-1 min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colors.hex }} />
                      <span className="text-[11px] font-black text-slate-200 truncate">{issue.title}</span>
                      <span className="text-[8.5px] font-extrabold text-slate-500 uppercase tracking-widest bg-white/5 px-1.5 py-0.25 rounded border border-white/5">
                        {issue.category}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[9px] text-slate-400">
                      <span className="flex items-center gap-0.5">
                        <MapPin size={9} className="text-slate-500 shrink-0" />
                        {issue.ward ? (issue.ward.includes(" - ") ? issue.ward.split(" - ")[1] : issue.ward) : "General Area"}
                      </span>
                      <span className="text-slate-650">•</span>
                      <span>
                        {issue.created_at ? new Date(issue.created_at).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'Recently'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Upvote indicator */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        upvoteIssue(issue.id);
                      }}
                      className="px-2 py-1 rounded-lg bg-slate-800 border border-white/5 hover:border-amber-500/30 flex items-center gap-1 text-[9px] text-slate-400 hover:text-white transition-all font-bold"
                    >
                      <ThumbsUp size={10} className="text-amber-500" />
                      {issue.upvotes}
                    </button>

                    {/* Open discussion sheet */}
                    <button
                      onClick={() => setSelectedIssueId(issue.id)}
                      className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 active:scale-95 text-[9px] font-black text-slate-950 flex items-center gap-1 transition-all"
                    >
                      <MessageSquare size={10} />
                      Discuss ({issue.discussion?.length || 0})
                    </button>
                  </div>
                </div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
