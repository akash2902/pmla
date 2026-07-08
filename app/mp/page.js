'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, Sparkles, TrendingUp, CheckCircle, BarChart3, ChevronLeft, 
  User, Activity, ShieldAlert, BadgeCheck, FileCheck, MapPin, 
  MessageSquare, BrainCircuit, Heart, CheckCircle2, X, RefreshCw, AlertCircle, Map, Loader2, Send, Award, ThumbsUp
} from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import { useAuthStore } from '@/store/useAuthStore';
import { CATEGORY_COLORS } from '@/lib/constants/categories';
import { db } from '@/lib/firebase/client';
import { collection, query, where, onSnapshot, doc, getDoc, updateDoc } from 'firebase/firestore';

function loadGoogleMapsScript(apiKey) {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined') return reject(new Error('Server side'));
    if (window.google && window.google.maps) {
      resolve(window.google);
      return;
    }
    if (document.getElementById('google-maps-script')) {
      const interval = setInterval(() => {
        if (window.google && window.google.maps) {
          clearInterval(interval);
          resolve(window.google);
        }
      }, 100);
      return;
    }
    const script = document.createElement('script');
    script.id = 'google-maps-script';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve(window.google);
    script.onerror = () => reject(new Error('Google Maps script failed to load'));
    document.head.appendChild(script);
  });
}

export default function LegislatorPortal() {
  const router = useRouter();
  const { issues, updateIssueStatus, subscribeIssues, addComment } = useIssueStore();
  const { currentUser, userProfile, signOut, isLoading } = useAuthStore();
  
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [actionSuccess, setActionSuccess] = useState('');
  const [activeBrowserTab, setActiveBrowserTab] = useState('category'); // category | area | map
  const [activeCategoryFilter, setActiveCategoryFilter] = useState('All');
  
  // Custom queue filter and sorting states
  const [selectedFilter, setSelectedFilter] = useState('backlog'); // backlog | solved | pending_verification
  const [mlaSortOption, setMlaSortOption] = useState('priority'); // priority | latest | votes | discussion
  
  // Real-time citizens state
  const [citizens, setCitizens] = useState([]);
  const [mlaRegistryDetails, setMlaRegistryDetails] = useState(null);
  const [mlaUserTab, setMlaUserTab] = useState('citizens'); // citizens | yuvanaetas

  // AI Suggestion states
  const [aiSuggestion, setAiSuggestion] = useState('');
  const [isLoadingSuggestion, setIsLoadingSuggestion] = useState(false);

  // Discussion input inside panel
  const [commentText, setCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  // Map state
  const mapContainerRef = useRef(null);
  const [map, setMap] = useState(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const overlayMarkersRef = useRef([]);

  // Guard access and subscribe to constituency real-time issues
  useEffect(() => {
    if (!isLoading) {
      if (!currentUser || !userProfile || userProfile.role !== 'mla') {
        router.push('/login');
      } else {
        // Subscribe to real-time issue modifications in MLA's constituency
        const unsubIssues = subscribeIssues(userProfile.constituency_id);
        return () => {
          if (unsubIssues) unsubIssues();
        };
      }
    }
  }, [currentUser, userProfile, isLoading, router, subscribeIssues]);

  // Sync citizens list belonging to MLA's constituency
  useEffect(() => {
    if (!userProfile?.constituency_id) return;
    const q = query(
      collection(db, 'users'), 
      where('constituency_id', '==', userProfile.constituency_id)
    );
    const unsub = onSnapshot(q, (snap) => {
      const list = [];
      snap.forEach(d => {
        list.push({ id: d.id, ...d.data() });
      });
      setCitizens(list);
    });
    return () => unsub();
  }, [userProfile?.constituency_id]);

  // Fetch MLA Registry profile details (to get real photo uploaded by Admin)
  useEffect(() => {
    if (!userProfile?.constituency_id) return;
    const fetchRegistry = async () => {
      try {
        const snap = await getDoc(doc(db, 'mla_registry', userProfile.constituency_id));
        if (snap.exists()) {
          setMlaRegistryDetails(snap.data());
        }
      } catch (err) {
        console.error("Error fetching MLA registry details:", err);
      }
    };
    fetchRegistry();
  }, [userProfile?.constituency_id]);

  // Load AI suggested planning details on issue select
  useEffect(() => {
    if (selectedIssueId) {
      const fetchAiPlan = async () => {
        setIsLoadingSuggestion(true);
        setAiSuggestion('');
        try {
          const activeIssue = issues.find(i => i.id === selectedIssueId);
          if (!activeIssue) return;
          const res = await fetch('/api/mla-suggest', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              title: activeIssue.title,
              description: activeIssue.description,
              category: activeIssue.category,
              ward: activeIssue.ward
            })
          });
          const data = await res.json();
          setAiSuggestion(data.suggestion);
        } catch (e) {
          setAiSuggestion('Failed to fetch action plan suggestion.');
        }
        setIsLoadingSuggestion(false);
      };
      fetchAiPlan();
    } else {
      setAiSuggestion('');
    }
  }, [selectedIssueId, issues]);

  // Google Maps injection trigger for Map View
  useEffect(() => {
    if (activeBrowserTab !== 'map' || !mapContainerRef.current || !userProfile?.constituency_id) return;

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      setMapError("Google Maps API Key is missing.");
      return;
    }

    loadGoogleMapsScript(apiKey).then((google) => {
      // Find average boundaries based on current constituency code or loaded issues
      const defaultCenter = { lat: 28.5833, lng: 77.0833 }; // default Palam center
      const bounds = new google.maps.LatLngBounds();
      
      const constituencyIssues = issues.filter(i => i.constituency_id === userProfile.constituency_id);
      const activePins = constituencyIssues.filter(i => i.status !== 'Solved');
      
      activePins.forEach(issue => {
        if (issue.lat && issue.lng) {
          bounds.extend({ lat: issue.lat, lng: issue.lng });
        }
      });

      const mapInstance = new google.maps.Map(mapContainerRef.current, {
        center: activePins.length > 0 ? bounds.getCenter() : defaultCenter,
        zoom: activePins.length > 0 ? 14 : 13,
        disableDefaultUI: true,
        styles: [
          { "featureType": "all", "elementType": "labels.text.fill", "stylers": [{ "color": "#7c9bad" }] },
          { "featureType": "landscape", "elementType": "geometry", "stylers": [{ "color": "#090d16" }] },
          { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#182235" }] },
          { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#070b12" }] }
        ]
      });

      if (activePins.length > 0) {
        mapInstance.fitBounds(bounds);
      }

      setMap(mapInstance);
      setMapLoaded(true);
    }).catch(e => {
      console.error(e);
      setMapError("Failed to initialize Google Maps.");
    });

    return () => {
      overlayMarkersRef.current.forEach(m => m.setMap(null));
      overlayMarkersRef.current = [];
    };
  }, [activeBrowserTab, userProfile?.constituency_id]);

  // Sync Google Map markers dynamically
  useEffect(() => {
    if (!mapLoaded || !map || !window.google) return;

    // Clear old markers
    overlayMarkersRef.current.forEach(m => m.setMap(null));
    overlayMarkersRef.current = [];

    const constituencyIssues = issues.filter(i => i.constituency_id === userProfile.constituency_id);
    const activePins = constituencyIssues.filter(i => i.status !== 'Solved');

    class GlowingOverlayMarker extends window.google.maps.OverlayView {
      constructor(issue, onClick) {
        super();
        this.issue = issue;
        this.onClick = onClick;
        this.div = null;
        this.latlng = new window.google.maps.LatLng(issue.lat, issue.lng);
        this.setMap(map);
      }
      onAdd() {
        const div = document.createElement('div');
        div.style.position = 'absolute';
        div.style.transform = 'translate(-50%, -50%)';
        div.style.cursor = 'pointer';
        const colors = CATEGORY_COLORS[this.issue.category] || CATEGORY_COLORS.Safety;
        
        div.innerHTML = `
          <div class="relative w-8 h-8 flex items-center justify-center">
            <span class="absolute w-6 h-6 rounded-full animate-ping opacity-60" style="background-color: ${colors.hex}"></span>
            <span class="absolute w-4 h-4 rounded-full border-2 border-white shadow-xl" style="background-color: ${colors.hex}"></span>
          </div>
        `;
        div.addEventListener('click', (e) => {
          e.stopPropagation();
          this.onClick(this.issue.id);
        });
        this.div = div;
        const panes = this.getPanes();
        panes.overlayMouseTarget.appendChild(div);
      }
      draw() {
        const projection = this.getProjection();
        if (!projection) return;
        const point = projection.fromLatLngToDivPixel(this.latlng);
        if (this.div && point) {
          this.div.style.left = point.x + 'px';
          this.div.style.top = point.y + 'px';
        }
      }
      onRemove() {
        if (this.div && this.div.parentNode) {
          this.div.parentNode.removeChild(this.div);
          this.div = null;
        }
      }
    }

    activePins.forEach(issue => {
      if (issue.lat && issue.lng) {
        const marker = new GlowingOverlayMarker(issue, (id) => setSelectedIssueId(id));
        overlayMarkersRef.current.push(marker);
      }
    });

  }, [mapLoaded, map, issues, userProfile?.constituency_id]);

  if (isLoading || !currentUser || !userProfile || userProfile.role !== 'mla') {
    return (
      <div className="fixed inset-0 w-screen h-screen flex flex-col bg-slate-950 text-slate-100 items-center justify-center">
        <div className="w-8 h-8 rounded-full border-4 border-amber-500 border-t-transparent animate-spin"></div>
        <span className="text-xs font-black text-slate-400 uppercase tracking-widest mt-4">
          Authorizing Official Access...
        </span>
      </div>
    );
  }

  const constituencyIssues = issues.filter(i => i.constituency_id === userProfile.constituency_id);
  const activeIssues = constituencyIssues.filter(i => i.status !== 'Solved' && i.status !== 'pending_verification');
  const solvedIssues = constituencyIssues.filter(i => i.status === 'Solved');
  const pendingVerificationIssues = constituencyIssues.filter(i => i.status === 'pending_verification');

  // Filter based on clicked statistics card selector
  const filteredQueue = selectedFilter === 'backlog' 
    ? activeIssues 
    : selectedFilter === 'solved' 
    ? solvedIssues 
    : pendingVerificationIssues;

  // Filter queue by active tab selections
  let displayedQueue = [...filteredQueue];
  if (activeBrowserTab === 'category') {
    if (activeCategoryFilter !== 'All') {
      displayedQueue = displayedQueue.filter(i => i.category === activeCategoryFilter);
    }
    
    // Multi-criteria sorting
    displayedQueue.sort((a, b) => {
      if (mlaSortOption === 'latest') {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      }
      if (mlaSortOption === 'votes') {
        return (b.upvotes || 0) - (a.upvotes || 0);
      }
      if (mlaSortOption === 'discussion') {
        return (b.discussion?.length || 0) - (a.discussion?.length || 0);
      }
      // 'priority' (default hybrid)
      const scoreA = (a.upvotes || 0) + (a.discussion?.length || 0);
      const scoreB = (b.upvotes || 0) + (b.discussion?.length || 0);
      return scoreB - scoreA || new Date(b.created_at || 0) - new Date(a.created_at || 0);
    });
  } else if (activeBrowserTab === 'area') {
    // Handled dynamically inside JSX loop
  }

  const activeIssue = issues.find(i => i.id === selectedIssueId);

  // Demographic ward lookups
  const getDemographics = (wardName) => {
    const defaultData = { pop: "28,400", tier: "Tier 1 Grid", coverage: "94% Grid Connections" };
    if (!wardName) return defaultData;
    if (wardName.includes("135")) return { pop: "34,200", tier: "Tier 1 Infrastructure", coverage: "92% municipal line water" };
    if (wardName.includes("136")) return { pop: "28,900", tier: "Tier 2 Infrastructure", coverage: "89% electrical connection stability" };
    if (wardName.includes("137")) return { pop: "31,500", tier: "Tier 2 Infrastructure", coverage: "91% water pipeline pressure" };
    return defaultData;
  };

  const getCommentSentiment = (issueItem) => {
    if (!issueItem || !issueItem.discussion || issueItem.discussion.length === 0) {
      return { positive: 40, neutral: 60, negative: 0, tone: 'Neutral' };
    }
    let positiveWords = 0;
    let negativeWords = 0;
    
    issueItem.discussion.forEach(comment => {
      const text = comment.text.toLowerCase();
      if (text.includes('thanks') || text.includes('happy') || text.includes('good') || text.includes('shukriya') || text.includes('solved') || text.includes('better')) {
        positiveWords++;
      }
      if (text.includes('worst') || text.includes('bad') || text.includes('dirty') || text.includes('trouble') || text.includes('broken') || text.includes('fail') || text.includes('delay')) {
        negativeWords++;
      }
    });

    const total = positiveWords + negativeWords || 1;
    const pos = Math.round((positiveWords / total) * 100);
    const neg = Math.round((negativeWords / total) * 100);
    const neut = 100 - pos - neg;
    
    let tone = 'Neutral';
    if (pos > neg) tone = 'Positive (Appreciative)';
    if (neg > pos) tone = 'Urgent (Critical complaints)';
    
    return { positive: pos, neutral: Math.max(0, neut), negative: neg, tone };
  };

  const handleWip = async (id) => {
    setActionSuccess('');
    try {
      await updateIssueStatus(id, 'In Progress', 'MLA directed Ward Supervisor to deploy crew immediately.');
      setActionSuccess('Work Initiated! Case transitioned to WIP status.');
      setTimeout(() => setActionSuccess(''), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  const handleComplete = async (id) => {
    setActionSuccess('');
    try {
      // Setting status to pending_verification triggers Yuva-Neta vote consensus
      await updateIssueStatus(id, 'pending_verification', 'MLA marked work completed. Awaiting Yuva-Neta consensus verification.');
      setActionSuccess('Verification request submitted to Yuva-Neta moderators.');
      setTimeout(() => setActionSuccess(''), 3000);
    } catch (e) {
      console.error(e);
    }
  };

  const promoteCitizen = async (userId) => {
    try {
      await updateDoc(doc(db, 'users', userId), {
        role: 'yuvanaeta',
        constituency_id: userProfile.constituency_id
      });
      setActionSuccess("Citizen promoted to Yuva-Neta Moderator!");
      setTimeout(() => setActionSuccess(''), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePostMlaComment = async (e) => {
    e.preventDefault();
    if (!commentText.trim() || isSubmittingComment) return;
    setIsSubmittingComment(true);
    try {
      // Direct post comment. Store will fetch userProfile and record role as MLA
      await addComment(activeIssue.id, commentText);
      setCommentText('');
    } catch (err) {
      console.error(err);
    }
    setIsSubmittingComment(false);
  };

  return (
    <div className="w-full h-full flex flex-col p-4 bg-slate-950 text-slate-100 select-none pb-24 overflow-y-auto no-scrollbar">
      
      {/* 1. MLA TOP HEADER SECTION */}
      <div className="w-full flex items-center justify-between shrink-0 z-30 pb-3 border-b border-white/10">
        <div className="flex items-center gap-3">
          {/* MLA Profile Portrait Clickable to change constituency */}
          <div 
            onClick={() => {
              localStorage.removeItem('jan_sampark_constituency_code');
              window.location.reload();
            }}
            className="w-11 h-11 rounded-full border-2 border-amber-500 overflow-hidden cursor-pointer hover:scale-105 active:scale-95 transition-all select-none"
            title="Click to Switch Constituency"
          >
            {mlaRegistryDetails?.photo ? (
              <img src={mlaRegistryDetails.photo} alt="MLA portrait" className="w-full h-full object-cover" />
            ) : (
              <img 
                src={`https://api.dicebear.com/7.x/initials/svg?seed=${mlaRegistryDetails?.name || userProfile.displayName}&backgroundColor=f59e0b&textColor=0f172a`} 
                alt="MLA portrait" 
                className="w-full h-full object-cover" 
              />
            )}
          </div>
          <div className="flex flex-col">
            <h1 className="text-sm font-black text-slate-100 flex items-center gap-1.5 leading-none">
              {mlaRegistryDetails?.name || userProfile.displayName || 'MLA Palam'}
              <BadgeCheck size={14} className="text-amber-500 fill-amber-500 shrink-0" />
            </h1>
            <span className="text-[10px] font-extrabold text-slate-400 tracking-wider uppercase mt-1">
              Legislator Portal • {userProfile.constituency_id || 'Palam'} Constituency
            </span>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            onClick={() => router.push('/')}
            className="px-3.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-[10.5px] font-black text-slate-350 hover:text-white transition-colors"
          >
            Citizen Map
          </button>
          <button
            onClick={signOut}
            className="px-3.5 py-1.5 rounded-xl bg-red-950/20 border border-red-500/20 text-[10.5px] font-black text-red-400 hover:bg-red-500 hover:text-slate-950 transition-all"
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Success banner notifications */}
      <AnimatePresence>
        {actionSuccess && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mt-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-3.5 text-xs text-emerald-400 font-bold flex items-center gap-2"
          >
            <CheckCircle2 size={15} />
            {actionSuccess}
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. STATS ACTION HEADER BAR */}
      <div className="grid grid-cols-4 gap-3 mt-4 shrink-0">
        <div 
          onClick={() => { setSelectedFilter('backlog'); setSelectedIssueId(null); }}
          className={`glass-panel p-4 rounded-3xl border flex flex-col justify-between h-[92px] cursor-pointer transition-all hover:bg-white/5 ${
            selectedFilter === 'backlog' ? 'border-red-500 bg-red-500/5 shadow-[0_0_15px_rgba(239,68,68,0.1)]' : 'border-white/60'
          }`}
        >
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Active backlog</span>
          <span className="text-xl font-black text-red-500 leading-none">{activeIssues.length} files</span>
        </div>
        <div 
          onClick={() => { setSelectedFilter('solved'); setSelectedIssueId(null); }}
          className={`glass-panel p-4 rounded-3xl border flex flex-col justify-between h-[92px] cursor-pointer transition-all hover:bg-white/5 ${
            selectedFilter === 'solved' ? 'border-emerald-500 bg-emerald-500/5 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 'border-white/60'
          }`}
        >
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Solved Total</span>
          <span className="text-xl font-black text-emerald-500 leading-none">{solvedIssues.length} closed</span>
        </div>
        <div 
          onClick={() => { setSelectedFilter('pending_verification'); setSelectedIssueId(null); }}
          className={`glass-panel p-4 rounded-3xl border flex flex-col justify-between h-[92px] cursor-pointer transition-all hover:bg-white/5 ${
            selectedFilter === 'pending_verification' ? 'border-amber-500 bg-amber-500/5 shadow-[0_0_15px_rgba(245,158,11,0.1)]' : 'border-white/60'
          }`}
        >
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Awaiting Verification</span>
          <span className="text-xl font-black text-amber-500 leading-none">{pendingVerificationIssues.length} pending</span>
        </div>
        <div className="glass-panel p-4 rounded-3xl border border-white/60 flex flex-col justify-between h-[92px] select-none">
          <span className="text-[9px] font-black text-slate-400 uppercase tracking-wider">Resolution Efficiency</span>
          <span className="text-xl font-black text-blue-500 leading-none">
            {Math.round((solvedIssues.length / (constituencyIssues.length || 1)) * 100)}%
          </span>
        </div>
      </div>

      {/* 3. THREE-TAB BROWSER SELECTOR */}
      <div className="flex bg-slate-900 p-1 rounded-2xl shrink-0 mt-4 border border-white/5 max-w-sm">
        <button
          onClick={() => { setActiveBrowserTab('category'); setSelectedIssueId(null); }}
          className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${
            activeBrowserTab === 'category' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          By Category
        </button>
        <button
          onClick={() => { setActiveBrowserTab('area'); setSelectedIssueId(null); }}
          className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${
            activeBrowserTab === 'area' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          By Area Wards
        </button>
        <button
          onClick={() => { setActiveBrowserTab('map'); setSelectedIssueId(null); }}
          className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${
            activeBrowserTab === 'map' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          By Maps
        </button>
      </div>      {/* 4. MAIN ACTIONABLE GRID LAYOUT */}
      <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-4 mt-4 items-start">
        
        {/* Left Hand View (Issues queue list / Google Map) - Spans full width (col-span-12) if no issue selected, else spans col-span-8 */}
        <div className={`${activeIssue ? 'md:col-span-8' : 'md:col-span-12'} flex flex-col gap-3 min-h-[500px] transition-all duration-300`}>
          
          {activeBrowserTab === 'category' && (
            <>
              {/* Category Pills Filter */}
              <div className="flex gap-1.5 overflow-x-auto pb-1 scrollbar-none shrink-0">
                {['All', ...Object.keys(CATEGORY_COLORS)].map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setActiveCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-full text-[10px] font-black transition-all ${
                      activeCategoryFilter === cat 
                        ? 'bg-white text-slate-950 shadow-md font-extrabold' 
                        : 'bg-white/5 border border-white/5 text-slate-400 hover:bg-white/10'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Sort controls */}
              <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-white/5 mt-1 shrink-0 select-none">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-wider mr-2">Sort By:</span>
                {[
                  { value: 'priority', label: '🔥 Priority' },
                  { value: 'latest', label: '📅 Latest' },
                  { value: 'votes', label: '👍 Most Votes' },
                  { value: 'discussion', label: '💬 Most Discussion' }
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setMlaSortOption(opt.value)}
                    className={`px-3 py-1 rounded-xl text-[9.5px] font-black transition-all cursor-pointer ${
                      mlaSortOption === opt.value
                        ? 'bg-amber-500 text-slate-950 shadow font-extrabold'
                        : 'bg-slate-900 border border-white/10 text-slate-450 hover:bg-white/5'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Category list queue - renders in 4 columns if full width, 3 columns if inspect panel open */}
              <div className={`grid ${activeIssue ? 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'} gap-4 max-h-[580px] overflow-y-auto no-scrollbar pr-1`}>
                {displayedQueue.length === 0 ? (
                  <div className="col-span-full glass-panel p-12 rounded-3xl border border-white/60 text-center text-slate-500">
                    <Activity size={32} className="mx-auto text-slate-700 mb-2 animate-pulse" />
                    <span className="text-xs font-bold text-slate-350">No complaints reported in this category</span>
                  </div>
                ) : (
                  displayedQueue.map((issue) => {
                    const isSelected = selectedIssueId === issue.id;
                    const colors = CATEGORY_COLORS[issue.category] || CATEGORY_COLORS.Safety;
                    return (
                      <div
                        key={issue.id}
                        onClick={() => setSelectedIssueId(isSelected ? null : issue.id)}
                        className={`glass-panel p-4 rounded-3xl border transition-all cursor-pointer flex flex-col justify-between gap-3 shadow hover:shadow-lg ${
                          isSelected ? 'border-amber-500 bg-white/5 shadow-xl scale-[0.98]' : 'border-white/60 hover:bg-white/5'
                        }`}
                      >
                        <div className="flex flex-col gap-1.5 min-w-0">
                          {/* Created at Date and Time */}
                          <span className="text-[9px] text-slate-500 font-extrabold leading-none">
                            {issue.created_at ? new Date(issue.created_at).toLocaleString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: true
                            }) : 'Just now'}
                          </span>
                          <h3 className="text-xs font-black text-slate-250 leading-snug line-clamp-2">{issue.title}</h3>
                          <span className="text-[10px] text-slate-400 font-extrabold flex items-center gap-1">
                            <MapPin size={10} className="shrink-0" />
                            {issue.ward ? (issue.ward.includes(" - ") ? issue.ward.split(" - ")[1] : issue.ward) : "General Area"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/5">
                          <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full" style={{ backgroundColor: `${colors.hex}15`, color: colors.hex }}>
                            {issue.category}
                          </span>
                          
                          {/* Upvotes & Comments counters */}
                          <div className="flex items-center gap-3 text-slate-400 text-[10.5px] font-bold">
                            <span className="flex items-center gap-1.5" title="Votes">
                              <ThumbsUp size={10} className="text-amber-500 shrink-0" />
                              {issue.upvotes || 0}
                            </span>
                            <span className="flex items-center gap-1.5" title="Comments">
                              <MessageSquare size={10} className="text-teal-500 shrink-0" />
                              {issue.discussion?.length || 0}
                            </span>
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              issue.status === 'pending_verification' ? 'bg-orange-500 animate-pulse' :
                              issue.status === 'In Progress' ? 'bg-blue-500' : 'bg-emerald-500'
                            }`} />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}

          {activeBrowserTab === 'area' && (
            <div className={`grid ${activeIssue ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 md:grid-cols-3'} gap-4 max-h-[580px] overflow-y-auto no-scrollbar pr-1`}>
              {['Ward 135 - Palam Village', 'Ward 136 - Raj Nagar', 'Ward 137 - Sadh Nagar', 'Ward 138 - Manglapuri', 'Ward 139 - Nasirpur', 'Ward 140 - Mahavir Enclave'].map((wardName) => {
                const wardIssues = filteredQueue.filter(i => i.ward === wardName);
                if (wardIssues.length === 0) return null;

                // Sort ward issues dynamically
                const sortedWardIssues = [...wardIssues].sort((a, b) => {
                  if (mlaSortOption === 'latest') {
                    return new Date(b.created_at || 0) - new Date(a.created_at || 0);
                  }
                  if (mlaSortOption === 'votes') {
                    return (b.upvotes || 0) - (a.upvotes || 0);
                  }
                  if (mlaSortOption === 'discussion') {
                    return (b.discussion?.length || 0) - (a.discussion?.length || 0);
                  }
                  // 'priority'
                  const scoreA = (a.upvotes || 0) + (a.discussion?.length || 0);
                  const scoreB = (b.upvotes || 0) + (b.discussion?.length || 0);
                  return scoreB - scoreA || new Date(b.created_at || 0) - new Date(a.created_at || 0);
                });

                return (
                  <div key={wardName} className="glass-panel p-4 rounded-3xl border border-white/60 flex flex-col gap-2 shadow">
                    <div className="flex justify-between items-center border-b border-white/5 pb-2">
                      <span className="text-xs font-black text-slate-200 uppercase tracking-wider">{wardName.split(" - ")[1]}</span>
                      <span className="text-[10px] font-extrabold bg-red-500/10 text-red-400 border border-red-500/20 px-2 py-0.5 rounded-full">{wardIssues.length} Files</span>
                    </div>
                    <div className="flex flex-col gap-2 mt-2">
                      {sortedWardIssues.map((issue) => (
                        <div
                          key={issue.id}
                          onClick={() => setSelectedIssueId(issue.id)}
                          className="p-2.5 bg-slate-900/40 border border-white/5 rounded-2xl flex justify-between items-center cursor-pointer hover:bg-slate-900/80 transition-colors"
                        >
                          <span className="text-[11px] font-bold text-slate-350 truncate max-w-[70%]">{issue.title}</span>
                          <span className="text-[8.5px] font-black text-slate-500 uppercase">{issue.category}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activeBrowserTab === 'map' && (
            <div className="relative w-full h-[580px] rounded-[2.5rem] overflow-hidden border border-white/30 bg-slate-950 flex items-center justify-center">
              {mapError ? (
                <div className="text-center p-6 text-slate-500">
                  <ShieldAlert className="mx-auto text-amber-500 mb-2 animate-bounce" />
                  <p className="text-xs font-bold">{mapError}</p>
                </div>
              ) : (
                <div ref={mapContainerRef} className="w-full h-full" />
              )}
            </div>
          )}

        </div>

        {/* Right Hand Action / Discussion Drawer (Legislative Action Desk - shown only when an issue is selected) */}
        {activeIssue && (
          <div className="md:col-span-4 flex flex-col gap-3 min-h-[500px]">
            <motion.div
              key={activeIssue.id}
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="glass-panel p-5 rounded-[2.5rem] border border-white/60 flex flex-col gap-4 relative min-h-[580px] bg-slate-950/90 shadow-2xl overflow-y-auto no-scrollbar"
            >
              {/* Close inspection button */}
              <button
                onClick={() => setSelectedIssueId(null)}
                className="absolute top-4 right-4 w-7 h-7 rounded-full bg-slate-900 flex items-center justify-center text-slate-400 hover:text-white"
              >
                <X size={14} />
              </button>

              {/* Case Info details */}
              <div className="flex flex-col gap-1 pr-6 border-b border-white/5 pb-3 shrink-0">
                <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Inspection Sheet</span>
                <h3 className="text-sm font-black text-slate-100">{activeIssue.title}</h3>
                <span className="text-[10px] text-slate-400 mt-1 font-semibold flex items-center gap-1.5">
                  <MapPin size={12} className="text-slate-500" />
                  {activeIssue.ward}
                </span>
                <p className="text-[10.5px] text-slate-400 leading-relaxed font-semibold mt-2 bg-slate-900/60 p-3 rounded-2xl border border-white/5">
                  {activeIssue.description}
                </p>
              </div>

              {/* Ward demographic metadata lookup */}
              {(() => {
                const dem = getDemographics(activeIssue.ward);
                return (
                  <div className="grid grid-cols-2 gap-2 bg-slate-900/50 p-3 rounded-2xl border border-white/5 shrink-0 select-none">
                    <div className="flex flex-col">
                      <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Ward Population</span>
                      <span className="text-xs font-bold text-slate-350 mt-0.5">{dem.pop}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Infrastructure Metric</span>
                      <span className="text-xs font-bold text-slate-350 mt-0.5">{dem.tier}</span>
                    </div>
                  </div>
                );
              })()}

              {/* AI suggested action details planning */}
              <div className="bg-amber-500/5 border border-amber-500/30 p-4 rounded-3xl flex flex-col gap-1.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  <BrainCircuit size={16} className="text-amber-500 shrink-0" />
                  <span className="text-[10px] font-black text-amber-500 uppercase tracking-wider">AI Suggested Action Plan</span>
                </div>
                {isLoadingSuggestion ? (
                  <div className="py-2 flex items-center gap-2">
                    <Loader2 size={13} className="animate-spin text-amber-500" />
                    <span className="text-[9.5px] text-slate-500 font-bold uppercase tracking-wider">Formulating proposal...</span>
                  </div>
                ) : (
                  <p className="text-[10.5px] leading-relaxed text-slate-300 font-semibold italic">
                    &quot;{aiSuggestion || 'Mobilize local PWD supervisor and allocate ward repairs budget.'}&quot;
                  </p>
                )}
              </div>

              {/* Sentiment Meter */}
              {(() => {
                const sentiment = getCommentSentiment(activeIssue);
                return (
                  <div className="bg-slate-900/60 border border-white/5 rounded-2xl p-3.5 flex flex-col gap-2 shrink-0 select-none">
                    <div className="flex justify-between items-center text-[9px] font-black uppercase text-slate-500 tracking-wider">
                      <span>Citizen Sentiment Meter</span>
                      <span className="text-amber-500">{sentiment.tone}</span>
                    </div>
                    <div className="w-full h-2 rounded-full overflow-hidden flex bg-slate-800">
                      <div className="h-full bg-emerald-500" style={{ width: `${sentiment.positive}%` }} />
                      <div className="h-full bg-slate-500" style={{ width: `${sentiment.neutral}%` }} />
                      <div className="h-full bg-red-500" style={{ width: `${sentiment.negative}%` }} />
                    </div>
                  </div>
                );
              })()}

              {/* Inline comment timeline stream */}
              <div className="flex-1 flex flex-col gap-2 max-h-[220px] overflow-y-auto no-scrollbar border-t border-white/5 pt-3">
                <span className="text-[9.5px] font-black text-slate-500 uppercase tracking-widest shrink-0">Live Case Chat</span>
                {activeIssue.discussion?.length === 0 ? (
                  <span className="text-[10px] text-slate-500 font-bold italic py-4 block text-center">No discussion logs yet.</span>
                ) : (
                  activeIssue.discussion.map((comment) => (
                    <div 
                      key={comment.id} 
                      className={`p-2.5 rounded-2xl border text-[11px] leading-relaxed ${
                        comment.role === 'MLA' 
                          ? 'border-amber-500/40 border-l-4 border-l-amber-500 bg-amber-500/5' 
                          : comment.role === 'Yuva Neta' || comment.role === 'Moderator' 
                          ? 'border-teal-500/40 border-l-4 border-l-teal-500 bg-teal-500/5' 
                          : 'border-white/5 bg-slate-900/30'
                      }`}
                    >
                      <div className="flex justify-between font-bold text-slate-300">
                        <span className="flex items-center gap-1.5">
                          {comment.author}
                          {comment.role === 'MLA' && <span className="text-[7px] font-black bg-amber-500/25 text-amber-500 px-1 py-0.25 rounded uppercase">MLA</span>}
                          {(comment.role === 'Yuva Neta' || comment.role === 'Moderator') && <span className="text-[7px] font-black bg-teal-500/25 text-teal-400 px-1 py-0.25 rounded uppercase">Yuva-Neta</span>}
                        </span>
                        <span className="text-[8px] text-slate-500">{comment.time && comment.time.includes('T') ? new Date(comment.time).toLocaleString('en-US', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : comment.time}</span>
                      </div>
                      <p className="text-slate-400 mt-1 font-medium">{comment.text}</p>
                    </div>
                  ))
                )}
              </div>

              {/* MLA Comment input */}
              <form onSubmit={handlePostMlaComment} className="flex gap-2 shrink-0 border-t border-white/5 pt-3">
                <input
                  type="text"
                  required
                  placeholder="Message case board as Official MLA..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="flex-1 h-9 px-3 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold focus:outline-none text-white focus:border-amber-500/40 placeholder-slate-500"
                />
                <button type="submit" disabled={isSubmittingComment} className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-950 flex items-center justify-center shrink-0">
                  <Send size={13} />
                </button>
              </form>

              {/* Status action buttons */}
              {activeIssue.status === 'Solved' ? (
                <div className="w-full mt-auto shrink-0 border-t border-white/5 pt-3 select-none flex items-center justify-center gap-2 p-3.5 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl animate-fadeIn">
                  <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                  <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest leading-none">This case is officially Solved & Audited</span>
                </div>
              ) : (
                <div className="flex gap-2 mt-auto shrink-0 border-t border-white/5 pt-3 select-none">
                  <button
                    onClick={() => handleWip(activeIssue.id)}
                    disabled={activeIssue.status === 'In Progress'}
                    className="flex-1 h-10 rounded-xl bg-blue-500 hover:bg-blue-600 disabled:opacity-40 text-slate-950 font-black text-xs transition-all active:scale-98"
                  >
                    Mark In Progress (WIP)
                  </button>
                  <button
                    onClick={() => handleComplete(activeIssue.id)}
                    disabled={activeIssue.status === 'pending_verification'}
                    className="flex-1 h-10 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-slate-950 font-black text-xs transition-all active:scale-98"
                  >
                    Work Completed (Verify)
                  </button>
                </div>
              )}

            </motion.div>
          </div>
        )}

      </div>

      {/* 5. FULL-WIDTH CONSTITUENCY CITIZENS & PROMOTING PANEL (Positioned at the bottom of the page) */}
      <div className="w-full glass-panel p-5 rounded-[2.5rem] border border-white/60 flex flex-col gap-3.5 mt-6 select-none shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-2.5">
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-white/5">
            <button
              onClick={() => setMlaUserTab('citizens')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${
                mlaUserTab === 'citizens' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-450 hover:text-slate-200'
              }`}
            >
              Citizens ({citizens.filter(c => c.role === 'citizen').length})
            </button>
            <button
              onClick={() => setMlaUserTab('yuvanaetas')}
              className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase transition-all ${
                mlaUserTab === 'yuvanaetas' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-450 hover:text-slate-200'
              }`}
            >
              Yuva-Netas ({citizens.filter(c => c.role === 'yuvanaeta').length})
            </button>
          </div>
          <span className="text-[10px] text-slate-500 font-extrabold uppercase">
            {mlaUserTab === 'citizens' ? 'Promote Citizen to Moderator Desk' : 'Manage Constituency Moderators'}
          </span>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 max-h-[220px] overflow-y-auto no-scrollbar pr-1">
          {(() => {
            const list = citizens.filter(c => mlaUserTab === 'citizens' ? c.role === 'citizen' : c.role === 'yuvanaeta');
            if (list.length === 0) {
              return (
                <div className="col-span-full text-center py-6 text-slate-500 text-xs italic">
                  {mlaUserTab === 'citizens' 
                    ? 'No registered citizens in this constituency.' 
                    : 'No appointed Yuva-Neta moderators in this constituency.'}
                </div>
              );
            }
            return list.map((cit) => (
              <div key={cit.id} className="p-3 bg-slate-900/40 rounded-2xl border border-white/5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {/* Sync citizen avatar photo - fixed invalid w-8.5 class to w-10 */}
                  <div className="w-10 h-10 rounded-full bg-slate-950 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center shadow">
                    {cit.avatar ? (
                      <img src={cit.avatar} alt="Avatar" className="w-full h-full object-cover" />
                    ) : (
                      <img 
                        src={`https://api.dicebear.com/7.x/initials/svg?seed=${cit.displayName || 'Citizen'}&backgroundColor=475569&textColor=ffffff`} 
                        alt="Avatar" 
                        className="w-full h-full object-cover" 
                      />
                    )}
                  </div>

                  <div className="flex flex-col truncate min-w-0">
                    <span className="text-xs font-bold text-slate-200 truncate">{cit.displayName || 'Anonymous'}</span>
                    <span className="text-[9px] text-slate-500 truncate leading-none mt-0.5">{cit.email || cit.phone}</span>
                  </div>
                </div>
                {mlaUserTab === 'citizens' ? (
                  <button
                    onClick={() => promoteCitizen(cit.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 border border-amber-500/30 text-amber-500 hover:text-slate-950 text-[9.5px] font-black transition-all select-none whitespace-nowrap shrink-0"
                  >
                    Appoint Yuva
                  </button>
                ) : (
                  <button
                    onClick={async () => {
                      try {
                        await updateDoc(doc(db, 'users', cit.id), { role: 'citizen' });
                        setActionSuccess("Yuva-Neta demoted back to citizen.");
                        setTimeout(() => setActionSuccess(''), 3000);
                      } catch (err) {
                        console.error(err);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500 border border-red-500/30 text-red-400 hover:text-slate-950 text-[9.5px] font-black transition-all select-none whitespace-nowrap shrink-0"
                  >
                    Demote
                  </button>
                )}
              </div>
            ));
          })()}
        </div>
      </div>

    </div>
  );
}
