'use client';

import { useState, useEffect, useRef } from 'react';
import { Search, MapPin } from 'lucide-react';
import useConstituency from '../hooks/useConstituency';

export default function ConstituencySearch() {
  const { allConstituencies, setConstituency } = useConstituency();
  const [query, setQuery] = useState('');
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  // Filter list based on search term
  const filtered = allConstituencies.filter(
    (c) =>
      c.name.toLowerCase().includes(query.toLowerCase()) ||
      c.state.toLowerCase().includes(query.toLowerCase()) ||
      c.district.toLowerCase().includes(query.toLowerCase())
  );

  const handleSelect = (item) => {
    setConstituency(item);
    setQuery(item.name);
    setShowDropdown(false);
  };

  return (
    <div ref={dropdownRef} className="w-full flex flex-col gap-1.5 select-none">
      <label className="text-[10px] font-black text-slate-400 dark:text-slate-500 uppercase tracking-widest pl-1">
        Select Constituency
      </label>
      
      <div className="relative">
        <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-slate-500">
          <Search size={15} />
        </div>
        
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setShowDropdown(true);
          }}
          onFocus={() => setShowDropdown(true)}
          placeholder="Type constituency name (e.g. Palam)..."
          className="w-full pl-11 pr-4 py-3 rounded-2xl bg-slate-900/85 border border-white/10 text-xs font-bold text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500/40 focus:ring-1 focus:ring-amber-500/30 transition-all shadow-inner"
        />
      </div>

      {showDropdown && (
        <div className="w-full mt-2 bg-slate-950/60 border border-white/10 rounded-2xl overflow-hidden max-h-48 overflow-y-auto no-scrollbar flex flex-col gap-0.5 p-1 animate-fadeIn">
          {filtered.length === 0 ? (
            <div className="p-4 text-center text-xs font-bold text-slate-500 italic">
              No matching constituency found.
            </div>
          ) : (
            filtered.map((item) => (
              <button
                key={item.eci_code}
                onClick={() => handleSelect(item)}
                className="w-full px-3.5 py-2.5 text-left hover:bg-amber-500/10 border-b border-white/5 last:border-b-0 flex items-center justify-between text-slate-350 hover:text-amber-400 rounded-xl transition-all cursor-pointer"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="text-xs font-black text-slate-200 hover:text-amber-400 transition-colors truncate">{item.name}</span>
                  <span className="text-[9px] text-slate-500 font-semibold font-mono truncate">
                    {item.district}, {item.state}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[8px] font-black text-amber-500 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full shrink-0">
                  <MapPin size={9} />
                  <span>{item.type.includes("Sabha") ? item.type.replace(" Sabha", "") : item.type}</span>
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
