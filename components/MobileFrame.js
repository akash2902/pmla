'use client';

import { motion } from 'framer-motion';

export default function MobileFrame({ children }) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center py-0 md:py-8 bg-slate-950/20">
      
      {/* Apple-Inspired Premium Responsive Mobile Frame Bezel Shell */}
      <div className="w-full min-h-screen md:min-h-0 md:w-[440px] md:h-[880px] md:rounded-[3rem] md:border-[10px] md:border-slate-950 md:dark:border-slate-900 md:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.45)] relative overflow-hidden bg-[#090d16] flex flex-col">
        
        {/* iOS Dynamic Island Notch Simulator (Visible on Desktop Frame Only) */}
        <div className="hidden md:block absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-950 dark:bg-slate-900 rounded-b-2xl z-50 flex items-center justify-center">
          <div className="w-3.5 h-3.5 rounded-full bg-slate-900 dark:bg-slate-800/80 mr-6 flex items-center justify-center">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500/20" />
          </div>
          <div className="w-1.5 h-1.5 rounded-full bg-slate-800" />
        </div>

        {/* Core App Viewport container */}
        <div className="flex-1 flex flex-col h-full overflow-hidden relative pb-28">
          {children}
        </div>

      </div>

    </div>
  );
}
