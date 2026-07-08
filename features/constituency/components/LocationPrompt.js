'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { MapPin, Navigation, Search, Sparkles, Loader2 } from 'lucide-react';
import useConstituency from '../hooks/useConstituency';
import ConstituencySearch from './ConstituencySearch';

export default function LocationPrompt() {
  const { loadConstituencies, detectFromGPS, activeConstituency } = useConstituency();
  const [isDetecting, setIsDetecting] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [gpsError, setGpsError] = useState(null);

  useEffect(() => {
    // Make sure we load the list from DB on mount
    loadConstituencies();
  }, [loadConstituencies]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setGpsError("Geolocation is not supported by your browser.");
      return;
    }

    setIsDetecting(true);
    setGpsError(null);

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const matched = await detectFromGPS(latitude, longitude);
          if (!matched) {
            setGpsError("We couldn't match your location to any active constituency in Jan Sampark. Please search manually below.");
            setShowSearch(true);
          }
        } catch (e) {
          setGpsError("Failed to match location. Please try manually.");
        } finally {
          setIsDetecting(false);
        }
      },
      (error) => {
        setIsDetecting(false);
        switch (error.code) {
          case error.PERMISSION_DENIED:
            setGpsError("Location permission denied. Please search manually.");
            setShowSearch(true);
            break;
          case error.POSITION_UNAVAILABLE:
            setGpsError("Location information is unavailable. Please search manually.");
            setShowSearch(true);
            break;
          case error.TIMEOUT:
            setGpsError("Location request timed out. Please search manually.");
            setShowSearch(true);
            break;
          default:
            setGpsError("An unknown error occurred. Please search manually.");
            setShowSearch(true);
        }
      },
      { timeout: 10000 }
    );
  };

  if (activeConstituency) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/40 dark:bg-slate-950/80 backdrop-blur-2xl">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="w-full max-w-md p-6 glass-panel rounded-3xl border border-white/60 dark:border-slate-800/80 shadow-2xl flex flex-col gap-6"
      >
        {/* Title / Intro */}
        <div className="flex flex-col items-center text-center gap-2">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/10 flex items-center justify-center text-amber-500 shadow-[0_0_15px_rgba(245,158,11,0.15)] animate-pulse">
            <Sparkles size={24} />
          </div>
          <h2 className="text-xl font-black text-slate-800 dark:text-slate-100 mt-2">
            Welcome to Jan Sampark
          </h2>
          <p className="text-xs font-semibold text-slate-400 dark:text-slate-500 px-4 leading-relaxed">
            Select your location to discover local civic issues, discussions, and updates from your representative.
          </p>
        </div>

        {!showSearch ? (
          <div className="flex flex-col gap-4">
            {/* GPS Detect Button */}
            <button
              onClick={handleDetectLocation}
              disabled={isDetecting}
              className="w-full py-3.5 rounded-2xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-white font-bold text-sm shadow-[0_4px_20px_rgba(245,158,11,0.3)] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {isDetecting ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  <span>Locating Constituency...</span>
                </>
              ) : (
                <>
                  <Navigation size={16} className="fill-white" />
                  <span>Detect My Location</span>
                </>
              )}
            </button>

            {/* Manual Switch */}
            <button
              onClick={() => setShowSearch(true)}
              className="w-full py-3.5 rounded-2xl glass-panel hover:bg-white/50 dark:hover:bg-slate-900/40 text-slate-700 dark:text-slate-300 font-bold text-sm border border-slate-200 dark:border-slate-800/80 transition-all flex items-center justify-center gap-2"
            >
              <Search size={16} />
              <span>Search Manually</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <ConstituencySearch />
            
            <button
              onClick={() => setShowSearch(false)}
              className="text-[11px] font-black text-amber-600 dark:text-amber-500 hover:underline mx-auto mt-2"
            >
              ← Back to GPS Detection
            </button>
          </div>
        )}

        {/* Error Feedback */}
        {gpsError && (
          <div className="p-3.5 rounded-2xl bg-red-500/10 dark:bg-red-500/5 border border-red-500/20 text-center">
            <p className="text-[10.5px] font-bold text-red-500 leading-snug">
              {gpsError}
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
}
