'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Shield, BarChart3, AlertOctagon, Activity, RefreshCw, 
  CheckCircle2, ClipboardList, ShieldAlert, X, UserMinus, 
  UserCheck, Trash2, Database, Search, ChevronLeft, Award, Settings,
  MapPin, HelpCircle, User, Star, Plus, ShieldCheck
} from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import { useAuthStore } from '@/store/useAuthStore';
import { CATEGORY_COLORS } from '@/lib/constants/categories';
import { db } from '@/lib/firebase/client';
import { collection, getDocs, doc, updateDoc, query, where, onSnapshot, setDoc } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';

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

export default function AdminConsole() {
  const router = useRouter();
  const { issues, updateIssueStatus, subscribeIssues } = useIssueStore();
  const { currentUser, userProfile, signOut, isLoading } = useAuthStore();
  
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [actionSuccess, setActionSuccess] = useState('');
  const [actionError, setActionError] = useState('');
  const [isProcessingAction, setIsProcessingAction] = useState(false);

  // User control search queries
  const [mlaSearch, setMlaSearch] = useState('');
  const [yuvaSearch, setYuvaSearch] = useState('');
  const [citizenSearch, setCitizenSearch] = useState('');

  // All Users List and Active Sessions state
  const [allUsersList, setAllUsersList] = useState([]);
  const [activeSessionsList, setActiveSessionsList] = useState([]);
  const [showOnlineList, setShowOnlineList] = useState(false);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);

  // MLA Registry state
  const [constituenciesList, setConstituenciesList] = useState([]);
  const [mlaRegistry, setMlaRegistry] = useState({});
  const [editingMlaCode, setEditingMlaCode] = useState(null);
  const [editMlaForm, setEditMlaForm] = useState({ name: '', party: '', email: '', phone: '', password: '', photo: '', ruling_period: '' });

  // Map state
  const mapContainerRef = useRef(null);
  const [map, setMap] = useState(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const overlayMarkersRef = useRef([]);

  // State summaries
  const [selectedStateSummary, setSelectedStateSummary] = useState(null);
  const [leaderboardStateFilter, setLeaderboardStateFilter] = useState('All States');
  const [seedState, setSeedState] = useState('Delhi');
  const [seedLimit, setSeedLimit] = useState('5');

  // Live active devices counts
  const [activeDevices, setActiveDevices] = useState({
    guest: 0,
    citizen: 0,
    yuvanaeta: 0,
    mla: 0,
    total: 0
  });

  // Authorization check and global data load
  useEffect(() => {
    if (!isLoading) {
      if (!currentUser || !userProfile || userProfile.role !== 'admin') {
        router.push('/login');
      } else {
        // Real-time listener for users
        setIsSearchingUsers(true);
        const unsubUsers = onSnapshot(collection(db, 'users'), (snap) => {
          const list = [];
          snap.forEach(d => list.push({ id: d.id, ...d.data() }));
          setAllUsersList(list);
          setIsSearchingUsers(false);
        }, (err) => {
          console.error("Error fetching users list:", err);
          setIsSearchingUsers(false);
        });

        // Real-time listener for constituencies
        const unsubConst = onSnapshot(collection(db, 'constituencies'), (snap) => {
          const cList = [];
          snap.forEach(d => cList.push({ eci_code: d.id, ...d.data() }));
          setConstituenciesList(cList);
        }, (err) => console.error("Error loading constituencies:", err));

        // Real-time listener for registry
        const unsubReg = onSnapshot(collection(db, 'mla_registry'), (snap) => {
          const regMap = {};
          snap.forEach(d => { regMap[d.id] = d.data(); });
          setMlaRegistry(regMap);
        }, (err) => console.error("Error loading registry:", err));

        // Subscribe to GLOBAL issues list for India Map visualizer
        const unsubIssues = subscribeIssues('GLOBAL');
        
        return () => {
          unsubUsers();
          unsubConst();
          unsubReg();
          if (unsubIssues) unsubIssues();
        };
      }
    }
  }, [currentUser, userProfile, isLoading, router]);

  // Subscribe to real-time active devices sessions
  useEffect(() => {
    if (!currentUser || !userProfile || userProfile.role !== 'admin') return;
    
    const sessionsRef = collection(db, 'active_sessions');
    const unsub = onSnapshot(sessionsRef, (snapshot) => {
      const now = new Date().getTime();
      const counts = { guest: 0, citizen: 0, yuvanaeta: 0, mla: 0, total: 0 };
      const sessions = [];
      
      snapshot.forEach(doc => {
        const data = doc.data();
        const lastSeen = new Date(data.last_seen).getTime();
        const diff = Math.abs(now - lastSeen);
        
        if (diff < 5 * 60 * 1000) {
          sessions.push({ id: doc.id, ...data });
          const role = data.role === 'admin' ? 'mla' : data.role;
          if (counts.hasOwnProperty(role)) {
            counts[role]++;
          } else {
            counts.guest++;
          }
          counts.total++;
        }
      });
      setActiveDevices(counts);
      setActiveSessionsList(sessions);
    });
    return () => unsub();
  }, [currentUser, userProfile]);

  // Google Maps script injection for India Map
  useEffect(() => {
    if (!mapContainerRef.current || !currentUser || userProfile?.role !== 'admin') return;

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      setMapError("Google Maps API Key is missing.");
      return;
    }

    loadGoogleMapsScript(apiKey).then((google) => {
      const mapInstance = new google.maps.Map(mapContainerRef.current, {
        center: { lat: 20.5937, lng: 78.9629 }, // Center of India
        zoom: 4.5,
        disableDefaultUI: true,
        styles: [
          { "featureType": "all", "elementType": "labels.text.fill", "stylers": [{ "color": "#7c9bad" }] },
          { "featureType": "landscape", "elementType": "geometry", "stylers": [{ "color": "#090d16" }] },
          { "featureType": "road", "elementType": "geometry", "stylers": [{ "color": "#182235" }] },
          { "featureType": "water", "elementType": "geometry", "stylers": [{ "color": "#070b12" }] }
        ]
      });
      setMap(mapInstance);
      setMapLoaded(true);
    }).catch(e => {
      console.error(e);
      setMapError("Failed to initialize India visualizer Map.");
    });

    return () => {
      overlayMarkersRef.current.forEach(m => m.setMap(null));
      overlayMarkersRef.current = [];
    };
  }, [currentUser, userProfile]);

  // Sync markers for all active issues on India Map
  useEffect(() => {
    if (!mapLoaded || !map || !window.google) return;

    overlayMarkersRef.current.forEach(m => m.setMap(null));
    overlayMarkersRef.current = [];

    const activeIssues = issues.filter(i => i.status !== 'Solved');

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
          <div class="relative w-6 h-6 flex items-center justify-center group">
            <span class="absolute w-5 h-5 rounded-full animate-ping opacity-60" style="background-color: ${colors.hex}"></span>
            <span class="absolute w-3 h-3 rounded-full border border-white shadow-md" style="background-color: ${colors.hex}"></span>
            
            <div class="hidden group-hover:block absolute bottom-full mb-2 bg-slate-900 border border-white/10 text-white text-[9px] font-black px-2 py-1 rounded shadow-lg whitespace-nowrap z-50 select-none">
              ${this.issue.title}
            </div>
          </div>
        `;
        div.addEventListener('click', (e) => {
          e.stopPropagation();
          this.onClick(this.issue);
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

    activeIssues.forEach(issue => {
      if (issue.lat && issue.lng) {
        const marker = new GlowingOverlayMarker(issue, (i) => handleMapClickMarker(i));
        overlayMarkersRef.current.push(marker);
      }
    });

  }, [mapLoaded, map, issues]);

  // Resolve state of ECI code
  const getConstituencyState = (eciCode) => {
    if (!eciCode) return 'Unknown';
    if (eciCode.startsWith('DL')) return 'Delhi';
    if (eciCode.startsWith('UP')) return 'Uttar Pradesh';
    if (eciCode.startsWith('KA')) return 'Karnataka';
    return 'Other State';
  };

  // State-wide metrics calculation on marker select click
  const handleMapClickMarker = (issue) => {
    const stateName = getConstituencyState(issue.constituency_id);
    const stateIssues = issues.filter(i => getConstituencyState(i.constituency_id) === stateName && i.status !== 'Solved');
    
    const categoryCounts = {};
    stateIssues.forEach(i => {
      categoryCounts[i.category] = (categoryCounts[i.category] || 0) + 1;
    });

    setSelectedStateSummary({
      state: stateName,
      total: stateIssues.length,
      categories: categoryCounts
    });
  };

  // API dispatch helper for auto-seeding and flushes
  const handleApiAction = async (endpoint, actionName, bodyData = null) => {
    setIsProcessingAction(true);
    setActionSuccess('');
    setActionError('');
    try {
      const auth = getAuth();
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error("Missing auth access credentials.");

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: bodyData ? JSON.stringify(bodyData) : undefined
      });
      const data = await res.json();
      
      if (res.ok) {
        setActionSuccess(data.message || `${actionName} execution completed successfully!`);
      } else {
        setActionError(data.error || "Action dispatch was rejected on server.");
      }
    } catch (err) {
      setActionError("Server dispatch failed: " + err.message);
    }
    setIsProcessingAction(false);
  };

  // Save changes to MLA Registry ECI mappings
  const handleSaveMlaRegistry = async () => {
    if (!editingMlaCode) return;
    try {
      // Use setDoc merge true to create registry doc if missing
      await setDoc(doc(db, 'mla_registry', editingMlaCode), editMlaForm, { merge: true });
      setEditingMlaCode(null);
      setActionSuccess("MLA registered profile credentials successfully saved.");
    } catch (err) {
      setActionError("Failed to save registry details: " + err.message);
    }
  };

  // ECI local compression image file upload change
  const handleMlaPhotoChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        canvas.width = 200;
        canvas.height = 200;
        ctx.drawImage(img, 0, 0, 200, 200);
        const compressedBase64 = canvas.toDataURL('image/jpeg', 0.6);
        setEditMlaForm(prev => ({ ...prev, photo: compressedBase64 }));
      };
    };
    reader.readAsDataURL(file);
  };

  // Demote Yuva-Neta back to Citizen
  const demoteYuvaNeta = async (userId) => {
    try {
      await updateDoc(doc(db, 'users', userId), { role: 'citizen' });
      setActionSuccess("Yuva-Neta successfully demoted to Citizen.");
    } catch (err) {
      setActionError("Demotion failed: " + err.message);
    }
  };

  // Reassign Yuva-Neta's constituency mapping
  const reassignYuvaConstituency = async (userId, eciCode) => {
    try {
      await updateDoc(doc(db, 'users', userId), { constituency_id: eciCode });
      setActionSuccess("Yuva-Neta mapped constituency reassigned successfully.");
    } catch (err) {
      setActionError("Reassignment failed: " + err.message);
    }
  };

  // Add reputation points manually
  const addReputation = async (userId, pointsToAdd) => {
    try {
      const { increment } = await import('firebase/firestore');
      await updateDoc(doc(db, 'users', userId), { reputation: increment(pointsToAdd) });
      setActionSuccess(`Added ${pointsToAdd} reputation points to user.`);
    } catch (err) {
      setActionError("Failed to add points: " + err.message);
    }
  };

  // Ban/Unban Citizen
  const handleToggleBan = async (userId, currentBanStatus) => {
    try {
      await updateDoc(doc(db, 'users', userId), { is_banned: !currentBanStatus });
      setActionSuccess(currentBanStatus ? "User unbanned successfully." : "User banned successfully.");
    } catch (err) {
      setActionError("Ban modification failed: " + err.message);
    }
  };

  // Promote Citizen with specific mapped ECI constituency selector
  const promoteCitizenToYuva = async (userId, eciCode) => {
    if (!eciCode) return;
    try {
      await updateDoc(doc(db, 'users', userId), { role: 'yuvanaeta', constituency_id: eciCode });
      setActionSuccess(`Citizen promoted to Yuva-Neta for ${eciCode}.`);
    } catch (err) {
      setActionError("Promotion failed: " + err.message);
    }
  };

  // Search MLA list across all states (constituency & MLA representative name)
  const filteredMlas = constituenciesList.filter(c => {
    const registry = mlaRegistry[c.eci_code] || {};
    const query = mlaSearch.toLowerCase().trim();
    if (!query) return true;
    
    const mlaName = c.mla_name || registry.name || '';
    const constituencyName = c.name || '';
    const eciCode = c.eci_code || '';
    
    return (
      constituencyName.toLowerCase().includes(query) ||
      eciCode.toLowerCase().includes(query) ||
      mlaName.toLowerCase().includes(query)
    );
  });

  // Search Yuva-Netas list
  const filteredYuvas = allUsersList
    .filter(u => u.role === 'yuvanaeta')
    .filter(u => {
      const query = yuvaSearch.toLowerCase().trim();
      if (!query) return true;
      return (
        (u.displayName && u.displayName.toLowerCase().includes(query)) ||
        (u.email && u.email.toLowerCase().includes(query))
      );
    });

  // Search standard Citizens list
  const filteredCitizens = allUsersList
    .filter(u => u.role === 'citizen')
    .filter(u => {
      const query = citizenSearch.toLowerCase().trim();
      if (!query) return true;
      return (
        (u.displayName && u.displayName.toLowerCase().includes(query)) ||
        (u.email && u.email.toLowerCase().includes(query))
      );
    });

  // Filter leaderboard users by selected state
  const leaderboardUsers = allUsersList
    .filter(u => u.role === 'citizen' || u.role === 'yuvanaeta')
    .filter(u => {
      if (leaderboardStateFilter === 'All States') return true;
      return getConstituencyState(u.constituency_id) === leaderboardStateFilter;
    })
    .sort((a, b) => (b.reputation || 0) - (a.reputation || 0))
    .slice(0, 5);

  return (
    <div className="min-h-screen w-full bg-slate-950 text-slate-100 flex flex-col font-sans select-none overflow-y-auto no-scrollbar pb-24">
      
      {/* Background radial gradient mesh */}
      <div className="absolute top-0 left-0 right-0 h-[500px] bg-gradient-to-b from-amber-500/5 to-transparent blur-[150px] pointer-events-none" />

      {/* Expanded Main container */}
      <div className="w-full max-w-[95%] mx-auto px-6 py-8 flex flex-col gap-6 z-10 flex-1">
        
        {/* Brand Header */}
        <div className="w-full flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-xl shadow-amber-500/10">
              <Shield size={22} />
            </div>
            <div className="flex flex-col">
              <h1 className="text-base font-black text-slate-100 flex items-center gap-1.5 leading-none">
                Jan Sampark Admin Console
                <span className="text-[9px] font-black uppercase bg-amber-500/10 text-amber-500 px-2 py-0.5 rounded border border-amber-500/20">Official Desk</span>
              </h1>
              <span className="text-[10px] font-extrabold text-slate-400 tracking-wider uppercase mt-1.5">
                ECI Mappings, Moderator promotion & Database control desks
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => router.push('/')}
              className="px-4 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-black hover:bg-amber-600 active:scale-98 transition-all cursor-pointer shadow-lg shadow-amber-500/10"
            >
              Citizen live Map
            </button>
            <button
              onClick={signOut}
              className="px-4 py-2 rounded-xl bg-red-950/20 border border-red-500/20 text-xs font-black text-red-400 hover:bg-red-500 hover:text-slate-950 transition-all cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Live device tracker online */}
        <div className="w-full bg-slate-900/60 border border-white/5 p-4 rounded-2xl flex flex-col gap-4 z-10 shrink-0 select-none animate-fadeIn">
          <div className="flex flex-wrap gap-4 items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping shrink-0" />
              <span className="text-[11.5px] font-black text-slate-200 uppercase tracking-wider">
                Live Active Devices Online: {activeDevices.total}
              </span>
              <button
                onClick={() => setShowOnlineList(!showOnlineList)}
                className="ml-3 px-3 py-1 rounded-lg bg-amber-500 text-slate-950 text-[10px] font-black hover:bg-amber-600 active:scale-95 transition-all cursor-pointer"
              >
                {showOnlineList ? "Hide Online Details" : "Show Online Details"}
              </button>
            </div>
            <div className="flex flex-wrap gap-3.5 text-[10.5px] font-extrabold text-slate-400">
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-slate-500" />Guests: {activeDevices.guest}</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-blue-500" />Citizens: {activeDevices.citizen}</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-amber-500" />Yuva Netas: {activeDevices.yuvanaeta}</span>
              <span className="flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-orange-500" />MLAs / Admins: {activeDevices.mla}</span>
            </div>
          </div>

          {/* Active Sessions List details grid */}
          {showOnlineList && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 pt-3 border-t border-white/5 animate-fadeIn">
              {activeSessionsList.length === 0 ? (
                <span className="text-slate-500 text-[11px] font-bold italic col-span-full text-center py-2">No active sessions tracked in the last 5 minutes.</span>
              ) : (
                activeSessionsList.map((session) => {
                  const userDetails = allUsersList.find(u => u.id === session.uid);
                  const displayName = userDetails?.displayName || (session.uid === 'guest' ? 'Guest Visitor' : 'Registered User');
                  const roleColors = 
                    session.role === 'yuvanaeta' ? 'text-teal-400 border-teal-500/20 bg-teal-500/10' :
                    session.role === 'mla' ? 'text-amber-500 border-amber-500/20 bg-amber-500/10' :
                    session.role === 'admin' ? 'text-orange-500 border-orange-500/20 bg-orange-500/10' :
                    session.role === 'citizen' ? 'text-blue-400 border-blue-500/20 bg-blue-500/10' :
                    'text-slate-450 border-slate-550/20 bg-slate-550/10';

                  const minutesAgo = Math.max(0, Math.round((new Date() - new Date(session.last_seen)) / 60000));

                  return (
                    <div key={session.id} className="p-3 bg-slate-950/80 border border-white/5 rounded-2xl flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-slate-900 border border-white/10 flex items-center justify-center text-[10px] font-black text-slate-350 shrink-0">
                        {displayName.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex flex-col min-w-0 truncate">
                        <span className="text-xs font-black text-slate-200 truncate">{displayName}</span>
                        <div className="flex items-center gap-1.5 mt-0.5 select-none">
                          <span className={`text-[8px] font-black uppercase px-1.5 py-0.25 rounded border ${roleColors}`}>
                            {session.role}
                          </span>
                          <span className="text-[9px] text-slate-500 font-semibold truncate leading-none">
                            {session.constituency_id || 'Global'}
                          </span>
                        </div>
                        <span className="text-[8.5px] text-slate-650 font-bold mt-1">
                          Active {minutesAgo === 0 ? 'just now' : `${minutesAgo}m ago`}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Success / Error notification flags */}
        <AnimatePresence>
          {actionSuccess && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-xs text-emerald-400 font-bold flex items-center gap-2"
            >
              <CheckCircle2 size={16} />
              {actionSuccess}
            </motion.div>
          )}
          {actionError && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="bg-red-500/10 border border-red-500/30 rounded-2xl p-4 text-xs text-red-400 font-bold flex items-center gap-2"
            >
              <AlertOctagon size={16} />
              {actionError}
            </motion.div>
          )}
        </AnimatePresence>

        {/* User Control 1: Relocated Full-Width ECI MLA Registry (4x4 Grid Dashboard) */}
        <div className="w-full glass-panel p-6 rounded-[2rem] border border-white/60 shadow-xl flex flex-col gap-5 select-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
            <span className="text-xs font-black text-slate-200 flex items-center gap-2 uppercase tracking-wider">
              <ShieldCheck size={16} className="text-amber-500" />
              🏛️ ECI MLA Registry Mappings ({constituenciesList.length} constituencies)
            </span>

            {/* Search MLA */}
            <div className="flex items-center gap-2 bg-slate-900 border border-white/10 rounded-xl px-3 py-1.5 w-full sm:max-w-xs">
              <Search size={13} className="text-slate-500" />
              <input
                type="text"
                placeholder="Search MLAs or constituencies..."
                value={mlaSearch}
                onChange={(e) => setMlaSearch(e.target.value)}
                className="flex-1 bg-transparent border-none outline-none text-[11px] text-white placeholder-slate-500"
              />
            </div>
          </div>

          {/* Editing Form Overlay card */}
          {editingMlaCode && (
            <div className="p-5 rounded-3xl border border-amber-500/35 bg-amber-500/5 flex flex-col gap-4 animate-fadeIn">
              <h4 className="text-xs font-black text-amber-555 uppercase tracking-wider">Modify MLA profile: {editingMlaCode}</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] font-black text-amber-500 uppercase">Representative Name</span>
                  <input
                    type="text"
                    placeholder="e.g. Ramesh Kumar"
                    value={editMlaForm.name || ''}
                    onChange={(e) => setEditMlaForm(prev => ({ ...prev, name: e.target.value }))}
                    className="h-10 px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] font-black text-amber-500 uppercase">Political Party</span>
                  <input
                    type="text"
                    placeholder="e.g. AAP"
                    value={editMlaForm.party || ''}
                    onChange={(e) => setEditMlaForm(prev => ({ ...prev, party: e.target.value }))}
                    className="h-10 px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] font-black text-amber-500 uppercase">Authorized Login Email</span>
                  <input
                    type="email"
                    placeholder="authorized@email.com"
                    value={editMlaForm.email}
                    onChange={(e) => setEditMlaForm(prev => ({ ...prev, email: e.target.value }))}
                    className="h-10 px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] font-black text-amber-500 uppercase">Authorized Login Phone</span>
                  <input
                    type="text"
                    placeholder="e.g. 9999999999"
                    value={editMlaForm.phone || ''}
                    onChange={(e) => setEditMlaForm(prev => ({ ...prev, phone: e.target.value }))}
                    className="h-10 px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] font-black text-amber-500 uppercase">Authorized Login PIN / Password</span>
                  <input
                    type="text"
                    placeholder="e.g. 12345"
                    value={editMlaForm.password || ''}
                    onChange={(e) => setEditMlaForm(prev => ({ ...prev, password: e.target.value }))}
                    className="h-10 px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-500/50"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[9px] font-black text-amber-500 uppercase">Period of Ruling</span>
                  <input
                    type="text"
                    placeholder="e.g. 2025 - 2030"
                    value={editMlaForm.ruling_period || ''}
                    onChange={(e) => setEditMlaForm(prev => ({ ...prev, ruling_period: e.target.value }))}
                    className="h-10 px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-505"
                  />
                </div>
              </div>

              {/* Upload Base64 custom Portrait */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-950 p-3.5 rounded-2xl border border-white/5">
                <div className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-wider">MLA Custom Portrait photo</span>
                  <span className="text-[9px] text-slate-500">Will fallback automatically to Initials Avatar if broke or empty.</span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => document.getElementById('mla-file-input').click()}
                    className="py-1.5 px-3 rounded-xl bg-slate-900 border border-white/10 hover:bg-white/5 text-[10px] font-black text-slate-350 transition-all select-none"
                  >
                    Select portrait file
                  </button>
                  <input
                    id="mla-file-input"
                    type="file"
                    accept="image/*"
                    onChange={handleMlaPhotoChange}
                    className="hidden"
                  />
                  {editMlaForm.photo ? (
                    <div className="w-10 h-10 rounded-full border border-amber-500/40 overflow-hidden shrink-0">
                      <img src={editMlaForm.photo} alt="preview" className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <span className="text-[9.5px] text-slate-500 italic">No custom photo uploaded</span>
                  )}
                </div>
              </div>

              <div className="flex gap-2 justify-end select-none">
                <button onClick={() => setEditingMlaCode(null)} className="h-9 px-4 rounded-xl bg-slate-800 hover:bg-slate-750 text-xs font-black transition-colors">Cancel</button>
                <button onClick={handleSaveMlaRegistry} className="h-9 px-5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-black transition-colors">Save Registry Changes</button>
              </div>
            </div>
          )}

          {/* MLAs registries 4x4 grid list */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 max-h-[520px] overflow-y-auto no-scrollbar pr-1">
            {filteredMlas.length === 0 ? (
              <div className="col-span-full text-center py-12 text-slate-500 text-xs font-bold bg-slate-900/20 rounded-2xl border border-white/5">
                No matching ECI constituency records.
              </div>
            ) : (
              filteredMlas.map((c) => {
                const mla = mlaRegistry[c.eci_code] || {};
                const isOnline = activeSessionsList.some(s => s.role === 'mla' && s.constituency_id === c.eci_code);
                
                return (
                  <div key={c.eci_code} className="p-4 bg-slate-900/60 border border-white/5 rounded-2xl flex flex-col items-center text-center gap-3 relative shadow-md">
                    {/* Dicebear fallback portrait */}
                    <div className="w-16 h-16 rounded-full bg-slate-950 border-2 border-amber-500/30 overflow-hidden flex items-center justify-center shadow-lg shrink-0">
                      {mla.photo ? (
                        <img src={mla.photo} alt={mla.name} className="w-full h-full object-cover" />
                      ) : (
                        <img 
                          src={`https://api.dicebear.com/7.x/initials/svg?seed=${mla.name || c.mla_name}&backgroundColor=f59e0b&textColor=0f172a`} 
                          alt="MLA Avatar" 
                          className="w-full h-full object-cover" 
                        />
                      )}
                    </div>

                    <div className="flex flex-col items-center min-w-0 w-full flex-1">
                      <span className="text-xs font-black text-slate-200 truncate max-w-full">
                        {mla.name || c.mla_name || 'Representative Official'}
                      </span>
                      <span className="text-[10px] text-slate-400 font-extrabold truncate mt-0.5">
                        {c.name} • {c.eci_code}
                      </span>
                      <span className="text-[9px] text-slate-500 font-semibold truncate mt-0.5 font-mono">
                        {getConstituencyState(c.eci_code)}
                      </span>
                      <span className="text-[9.5px] text-amber-500 font-extrabold tracking-wider uppercase mt-1 leading-none">
                        Term: {mla.ruling_period || c.mla_ruling_period || '2025 - 2030'}
                      </span>
                      
                      {/* Dynamic Credentials Listing */}
                      <div className="mt-2.5 py-2 px-2.5 bg-slate-950/40 rounded-xl border border-white/5 w-full flex flex-col items-center gap-0.5 select-all">
                        <span className="text-[9px] text-slate-400 font-bold truncate leading-none">Login ID: {mla.email || 'None'}</span>
                        <span className="text-[9px] text-slate-450 font-bold truncate leading-none mt-1 font-mono">Phone: {mla.phone || c.mla_phone_demo || 'None'}</span>
                        <span className="text-[9px] text-slate-500 font-extrabold truncate leading-none mt-1 font-mono">PIN: {mla.password || 'Not Set'}</span>
                      </div>
                      
                      <div className="flex items-center gap-1.5 mt-2.5 select-none">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-slate-600'}`} />
                        <span className="text-[8.5px] font-black text-slate-500 uppercase">{isOnline ? 'Online' : 'Offline'}</span>
                        <span className="text-slate-700 font-bold text-[8.5px]">•</span>
                        <span className="text-[8.5px] font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 uppercase leading-none">{mla.party || c.mla_party || 'AAP'}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        const m = mlaRegistry[c.eci_code] || {};
                        setEditMlaForm({
                          name: m.name || c.mla_name || '',
                          party: m.party || c.mla_party || '',
                          email: m.email || '',
                          password: m.password || '',
                          phone: m.phone || c.mla_phone_demo || '',
                          photo: m.photo || '',
                          ruling_period: m.ruling_period || c.mla_ruling_period || '2025 - 2030'
                        });
                        setEditingMlaCode(c.eci_code);
                      }}
                      className="w-full py-2 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 text-[9.5px] font-black text-slate-350 transition-all select-none mt-auto"
                    >
                      Modify MLA Credentials
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* TWO-COLUMN GRID SECTIONS */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          
          {/* LEFT 7 COLUMNS: Redesigned 2 user controls panels (Yuva-Neta & Citizens) */}
          <div className="col-span-1 md:col-span-7 flex flex-col gap-6">
            
            {/* User Control 2: Yuva-Neta control card */}
            <div className="glass-panel p-5 rounded-[2rem] border border-white/60 shadow-lg flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                <span className="text-xs font-black text-slate-350 flex items-center gap-2 uppercase tracking-wider">
                  <Star size={15} className="text-amber-500" />
                  🌟 Yuva-Neta Moderators ({allUsersList.filter(u => u.role === 'yuvanaeta').length})
                </span>
              </div>

              <div className="flex items-center gap-2 bg-slate-900 border border-white/10 rounded-xl px-3 py-2">
                <Search size={14} className="text-slate-500" />
                <input
                  type="text"
                  placeholder="Search Yuva-Netas by name, email..."
                  value={yuvaSearch}
                  onChange={(e) => setYuvaSearch(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none text-xs text-white placeholder-slate-500"
                />
              </div>

              <div className="flex flex-col gap-2 max-h-[180px] overflow-y-auto no-scrollbar">
                {filteredYuvas.length === 0 ? (
                  <span className="text-center py-6 text-slate-500 text-xs font-bold">No Yuva-Netas found.</span>
                ) : (
                  filteredYuvas.map((u) => {
                    const isOnline = activeSessionsList.some(s => s.uid === u.id);
                    return (
                      <div key={u.id} className="p-3 bg-slate-900/60 border border-white/5 rounded-xl flex items-center justify-between gap-3 animate-fadeIn">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* Sync Yuva-Neta uploaded avatar photo - fixed to w-10 h-10 */}
                          <div className="relative w-10 h-10 rounded-full bg-slate-950 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center shadow">
                            {u.avatar ? (
                              <img src={u.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                              <img 
                                src={`https://api.dicebear.com/7.x/initials/svg?seed=${u.displayName}&backgroundColor=0d9488&textColor=ffffff`} 
                                alt="Avatar" 
                                className="w-full h-full object-cover" 
                              />
                            )}
                            {isOnline && (
                              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-slate-900 animate-pulse" title="Online" />
                            )}
                          </div>
                          
                          <div className="flex flex-col min-w-0 truncate">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-black text-slate-200 truncate">{u.displayName}</span>
                              {isOnline && (
                                <span className="text-[7px] font-black text-emerald-400 bg-emerald-500/10 px-1.5 py-0.25 rounded border border-emerald-550/20 uppercase tracking-widest leading-none">Online</span>
                              )}
                            </div>
                            <span className="text-[10px] text-slate-450 font-semibold truncate leading-none mt-0.5">{u.email || u.phone}</span>
                            <div className="flex items-center gap-1.5 mt-1 select-none">
                              <span className="text-[9px] font-black text-teal-400 bg-teal-500/10 border border-teal-500/20 px-2 py-0.5 rounded leading-none uppercase">
                                {u.constituency_id || 'No constituency mapped'}
                              </span>
                            </div>
                          </div>
                        </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {/* Constituency Reassignment dropdown select */}
                        <select
                          onChange={(e) => reassignYuvaConstituency(u.id, e.target.value)}
                          className="h-8 px-2 rounded-lg bg-slate-900 border border-white/10 text-[9.5px] font-black text-slate-350 focus:outline-none"
                          value={u.constituency_id || ''}
                        >
                          <option value="">Map ECI</option>
                          {constituenciesList.map(c => (
                            <option key={c.eci_code} value={c.eci_code}>{c.name}</option>
                          ))}
                        </select>
                        <button
                          onClick={() => demoteYuvaNeta(u.id)}
                          className="px-2.5 h-8 rounded-lg bg-red-950/20 border border-red-500/20 text-red-400 hover:bg-red-500 hover:text-slate-950 text-[9.5px] font-black transition-colors"
                        >
                          Demote
                        </button>
                      </div>
                    </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* User Control 3: Registered Citizens Control Panel (Restructured scalable direct mapping) */}
            <div className="glass-panel p-5 rounded-[2rem] border border-white/60 shadow-lg flex flex-col gap-4">
              <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                <span className="text-xs font-black text-slate-350 flex items-center gap-2 uppercase tracking-wider">
                  <User size={15} className="text-amber-500" />
                  👤 Registered Citizens ({allUsersList.filter(u => u.role === 'citizen').length})
                </span>
              </div>

              <div className="flex items-center gap-2 bg-slate-900 border border-white/10 rounded-xl px-3 py-2">
                <Search size={14} className="text-slate-500" />
                <input
                  type="text"
                  placeholder="Search citizens by name, email..."
                  value={citizenSearch}
                  onChange={(e) => setCitizenSearch(e.target.value)}
                  className="flex-1 bg-transparent border-none outline-none text-xs text-white placeholder-slate-500"
                />
              </div>

              <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto no-scrollbar">
                {filteredCitizens.length === 0 ? (
                  <span className="text-center py-6 text-slate-500 text-xs font-bold">No matching citizens.</span>
                ) : (
                  filteredCitizens.map((u) => {
                    const userConstituency = constituenciesList.find(c => c.eci_code === u.constituency_id);
                    
                    return (
                      <div key={u.id} className="p-3 bg-slate-900/60 border border-white/5 rounded-xl flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {/* Sync citizen avatar photo - fixed to w-10 h-10 */}
                          <div className="w-10 h-10 rounded-full bg-slate-950 border border-white/10 overflow-hidden shrink-0 flex items-center justify-center shadow">
                            {u.avatar ? (
                              <img src={u.avatar} alt="Avatar" className="w-full h-full object-cover" />
                            ) : (
                              <img 
                                src={`https://api.dicebear.com/7.x/initials/svg?seed=${u.displayName || 'Citizen'}&backgroundColor=475569&textColor=ffffff`} 
                                alt="Avatar" 
                                className="w-full h-full object-cover" 
                              />
                            )}
                          </div>

                          <div className="flex flex-col min-w-0 truncate">
                            <span className="text-xs font-black text-slate-200 truncate">{u.displayName || 'Anonymous Citizen'}</span>
                            <span className="text-[10px] text-slate-450 font-semibold truncate leading-none mt-0.5">{u.email || u.phone}</span>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 select-none text-[8.5px] font-black uppercase">
                              <span className="text-slate-500 font-bold">REP: {u.reputation || 85}</span>
                              <span className="text-slate-700 font-black">•</span>
                              {u.constituency_id ? (
                                <span className="text-amber-500">Area: {userConstituency?.name || u.constituency_id}</span>
                              ) : (
                                <span className="text-red-500 italic font-bold">Area Unset</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {/* Direct Appoint to mapped constituency (no huge dropdown searching) */}
                          {u.constituency_id ? (
                            <button
                              onClick={() => promoteCitizenToYuva(u.id, u.constituency_id)}
                              className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500 border border-amber-500/30 text-amber-500 hover:text-slate-950 text-[9.5px] font-black transition-all select-none"
                            >
                              Appoint Yuva-Neta
                            </button>
                          ) : (
                            <select
                              onChange={(e) => promoteCitizenToYuva(u.id, e.target.value)}
                              className="h-8 px-2 rounded-lg bg-slate-900 border border-white/10 text-[9.5px] font-black text-slate-350 focus:outline-none"
                              defaultValue=""
                            >
                              <option value="">Promote</option>
                              {constituenciesList.map(c => (
                                <option key={c.eci_code} value={c.eci_code}>Appoint {c.name}</option>
                              ))}
                            </select>
                          )}
                          
                          <button
                            onClick={() => handleToggleBan(u.id, u.is_banned)}
                            className={`px-2.5 h-8 rounded-lg text-[9.5px] font-black border transition-colors ${
                              u.is_banned 
                                ? 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20 hover:bg-emerald-500' 
                                : 'bg-red-500/10 text-red-400 border-red-500/20 hover:bg-red-500'
                            }`}
                          >
                            {u.is_banned ? 'Unban' : 'Ban'}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

          </div>

          {/* RIGHT 5 COLUMNS: India map, state summaries, leaderboards */}
          <div className="col-span-1 md:col-span-5 flex flex-col gap-6">
            
            {/* Visualizer India Map Replacing Ward Density */}
            <div className="glass-panel p-5 rounded-[2rem] border border-white/60 shadow-lg flex flex-col gap-4">
              <div className="flex items-center gap-1.5 border-b border-white/5 pb-2.5 select-none">
                <BarChart3 size={15} className="text-amber-500" />
                <span className="text-xs font-black text-slate-300">
                  India Map Visualizer (Active backlog)
                </span>
              </div>

              <div className="relative w-full h-[220px] rounded-2xl overflow-hidden border border-white/10 bg-slate-950 flex items-center justify-center">
                {mapError ? (
                  <span className="text-[10px] text-slate-500 font-bold">{mapError}</span>
                ) : (
                  <div ref={mapContainerRef} className="w-full h-full" />
                )}
              </div>

              {/* State-wide issue summary side panel */}
              {selectedStateSummary && (
                <div className="p-3 bg-slate-900 border border-white/10 rounded-2xl flex flex-col gap-2 animate-fadeIn relative select-none">
                  <button onClick={() => setSelectedStateSummary(null)} className="absolute top-2 right-2 text-slate-500 hover:text-white">
                    <X size={12} />
                  </button>
                  <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest leading-none">
                    State wide Summaries
                  </span>
                  <h4 className="text-xs font-black text-slate-200">{selectedStateSummary.state} Active Backlog: {selectedStateSummary.total}</h4>
                  
                  <div className="flex flex-col gap-1.5 mt-1 text-[10px] font-semibold text-slate-400">
                    {Object.entries(selectedStateSummary.categories).map(([cat, count]) => (
                      <div key={cat} className="flex justify-between items-center bg-slate-950 p-2 rounded-xl">
                        <span>{cat}</span>
                        <span className="font-bold text-slate-200">{count} active complaints</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Database controls */}
            <div className="glass-panel p-5 rounded-[2rem] border border-white/60 shadow-lg flex flex-col gap-4 select-none">
              <div className="flex items-center gap-1.5 border-b border-white/5 pb-2.5">
                <Settings size={15} className="text-amber-500" />
                <span className="text-xs font-black text-slate-300">
                  Constituency Database Controls
                </span>
              </div>
              
              <div className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] font-black text-slate-550 uppercase">Target State</span>
                    <select
                      value={seedState}
                      onChange={(e) => setSeedState(e.target.value)}
                      className="h-9 px-2 rounded-xl bg-slate-900 border border-white/10 text-[10px] font-bold text-slate-200 focus:outline-none"
                    >
                      <option value="Delhi">Delhi</option>
                      <option value="Uttar Pradesh">Uttar Pradesh</option>
                      <option value="Karnataka">Karnataka</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[9px] font-black text-slate-550 uppercase">Fetch Limit</span>
                    <select
                      value={seedLimit}
                      onChange={(e) => setSeedLimit(e.target.value)}
                      className="h-9 px-2 rounded-xl bg-slate-900 border border-white/10 text-[10px] font-bold text-slate-200 focus:outline-none"
                    >
                      <option value="3">3 Seats</option>
                      <option value="5">5 Seats</option>
                      <option value="10">10 Seats</option>
                      <option value="20">20 Seats</option>
                      <option value="50">50 Seats</option>
                      <option value="all">All Seats</option>
                    </select>
                  </div>
                </div>

                <button
                  onClick={() => handleApiAction('/api/admin/seed-eci-data', 'SEED ECI DATABASE', { state: seedState, limit: seedLimit })}
                  disabled={isProcessingAction}
                  className="w-full py-2.5 rounded-xl bg-amber-500 text-slate-950 font-black text-xs hover:bg-amber-600 active:scale-98 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw size={13} className={isProcessingAction ? "animate-spin" : ""} />
                  Auto-Seed ECI Mappings
                </button>
                <button
                  onClick={() => handleApiAction('/api/admin/flush-database', 'FLUSH DATABASE')}
                  disabled={isProcessingAction}
                  className="w-full py-2.5 rounded-xl bg-red-950/20 border border-red-500/20 text-xs font-black text-red-400 hover:bg-red-500 hover:text-slate-950 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Trash2 size={13} />
                  Flush Active Test Data
                </button>
              </div>
            </div>

            {/* Filtered reputation Leaderboard */}
            <div className="glass-panel p-5 rounded-[2rem] border border-white/60 shadow-lg flex flex-col gap-4 select-none">
              <div className="flex justify-between items-center border-b border-white/5 pb-2.5">
                <div className="flex items-center gap-1.5">
                  <Award size={15} className="text-amber-500" />
                  <span className="text-xs font-black text-slate-300">
                    Reputation Leaderboard
                  </span>
                </div>
                {/* State selector dropdown filter */}
                <select
                  value={leaderboardStateFilter}
                  onChange={(e) => setLeaderboardStateFilter(e.target.value)}
                  className="h-7 px-2 rounded-lg bg-slate-900 border border-white/10 text-[9.5px] font-black text-slate-350 focus:outline-none"
                >
                  <option value="All States">All States</option>
                  <option value="Delhi">Delhi</option>
                  <option value="Uttar Pradesh">Uttar Pradesh</option>
                  <option value="Karnataka">Karnataka</option>
                </select>
              </div>
              
              <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto no-scrollbar">
                {leaderboardUsers.length === 0 ? (
                  <span className="text-center py-6 text-slate-500 text-[10.5px] italic">No active citizen reputations in this state.</span>
                ) : (
                  leaderboardUsers.map((user, idx) => (
                    <div key={user.id} className="flex justify-between items-center p-2.5 bg-slate-900/50 rounded-xl border border-white/5">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-black text-slate-500">#{idx + 1}</span>
                        <span className="text-[10.5px] font-bold text-slate-300">{user.displayName || 'Citizen'}</span>
                      </div>
                      <span className="text-[10px] font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
                        {user.reputation || 85} REP
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
