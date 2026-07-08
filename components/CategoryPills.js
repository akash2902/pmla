'use client';

import { motion } from 'framer-motion';
import { Zap, Landmark, Droplets, Trash2, ShieldAlert, Waves } from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';

const PILL_CATEGORIES = [
  { name: 'All', icon: Landmark, color: 'bg-slate-500', glow: 'shadow-[0_0_12px_rgba(148,163,184,0.4)]' },
  { name: 'Electricity', icon: Zap, color: 'bg-red-500', glow: 'shadow-[0_0_12px_rgba(239,68,68,0.4)]' },
  { name: 'Roads', icon: Waves, color: 'bg-yellow-500', glow: 'shadow-[0_0_12px_rgba(234,179,8,0.4)]' },
  { name: 'Water', icon: Droplets, color: 'bg-blue-500', glow: 'shadow-[0_0_12px_rgba(59,130,246,0.4)]' },
  { name: 'Drainage', icon: Waves, color: 'bg-green-500', glow: 'shadow-[0_0_12px_rgba(34,197,94,0.4)]' },
  { name: 'Garbage', icon: Trash2, color: 'bg-orange-500', glow: 'shadow-[0_0_12px_rgba(249,115,22,0.4)]' },
  { name: 'Safety', icon: ShieldAlert, color: 'bg-purple-500', glow: 'shadow-[0_0_12px_rgba(139,92,246,0.4)]' }
];

export default function CategoryPills() {
  const { activeCategory, setActiveCategory, issues } = useIssueStore();

  const activeIssues = issues.filter(i => i.status !== "Solved");

  // Calculate counts for each category
  const categoriesWithCounts = PILL_CATEGORIES.map(cat => {
    let count = 0;
    if (cat.name === 'All') {
      count = activeIssues.length;
    } else {
      count = activeIssues.filter(i => i.category === cat.name).length;
    }
    return { ...cat, count };
  });

  // Sort other categories by issue count descending, keep 'All' at start
  const allCategory = categoriesWithCounts.find(c => c.name === 'All');
  const restSorted = categoriesWithCounts
    .filter(c => c.name !== 'All')
    .sort((a, b) => b.count - a.count);

  const sortedCategories = [allCategory, ...restSorted];

  return (
    <div className="w-full overflow-x-auto no-scrollbar py-2 z-20">
      <div className="flex gap-2.5 px-4 min-w-max">
        {sortedCategories.map((cat) => {
          const Icon = cat.icon;
          const isActive = activeCategory === cat.name;

          return (
            <button
              key={cat.name}
              onClick={() => setActiveCategory(cat.name)}
              className="relative focus:outline-none"
            >
              {/* Premium glowing background overlay behind active tab */}
              {isActive && (
                <motion.div
                  layoutId="activePillGlow"
                  className={`absolute inset-0 rounded-full blur-[2px] border border-white/50 opacity-90 ${cat.glow}`}
                  transition={{ type: 'spring', stiffness: 300, damping: 30 }}
                />
              )}

              {/* Core Pill Container */}
              <motion.div
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                className={`relative flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold transition-all duration-300 border backdrop-blur-md ${
                  isActive
                    ? 'bg-slate-900 text-white border-slate-950 dark:bg-white dark:text-slate-950 dark:border-white'
                    : 'glass-panel text-slate-400 border-slate-200/50 dark:text-slate-300 dark:border-slate-800/40 hover:bg-white/60 dark:hover:bg-slate-800/60'
                }`}
              >
                {/* Visual Category Color Circle */}
                {cat.name !== 'All' && (
                  <span className={`w-2 h-2 rounded-full ${cat.color}`} />
                )}
                
                {/* Category Icon */}
                <Icon size={12.5} className="stroke-[2.2]" />
                
                {/* Category Title with Count */}
                <span>{cat.name} ({cat.count})</span>
              </motion.div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
