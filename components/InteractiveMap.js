'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Navigation, ZoomIn, ZoomOut, Maximize2, Flame, CheckCircle, ArrowRight, MessageSquare, ThumbsUp, Sparkles, AlertTriangle } from 'lucide-react';
import { useIssueStore } from '@/store/useIssueStore';
import useConstituency from '@/features/constituency/hooks/useConstituency';
import { CATEGORY_COLORS } from '@/lib/constants/categories';

// Load Google Maps SDK via script tag injection (avoids npm package API changes)
function loadGoogleMapsScript(apiKey) {
  return new Promise((resolve, reject) => {
    if (window.google && window.google.maps) {
      resolve(window.google);
      return;
    }
    if (document.getElementById('google-maps-script')) {
      // Script already injected — wait for it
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

export default function InteractiveMap() {
  const { issues, activeCategory, setSelectedIssueId, upvoteIssue, selectedIssueId } = useIssueStore();
  const { activeConstituency } = useConstituency();
  
  const mapRef = useRef(null);
  const [map, setMap] = useState(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState(null);
  const [selectedIssue, setSelectedIssue] = useState(null);
  const overlayMarkersRef = useRef([]);

  // Filter issues based on active pill
  const filteredIssues = issues.filter(
    (issue) => activeCategory === 'All' || issue.category === activeCategory
  );

  // Initial Load of Google Maps SDK using new importLibrary() API
  useEffect(() => {
    if (!activeConstituency || !mapRef.current) return;

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (!apiKey) {
      setMapError("Google Maps API Key is missing in env configurations.");
      return;
    }

    // Load Google Maps via direct script injection — no npm package needed
    loadGoogleMapsScript(apiKey).then((google) => {
      const { Map, Polygon } = google.maps;
      const bounds = activeConstituency.geo_bounds;
      const centerLat = (bounds.north + bounds.south) / 2;
      const centerLng = (bounds.east + bounds.west) / 2;

      const mapInstance = new Map(mapRef.current, {
        center: { lat: centerLat, lng: centerLng },
        zoom: 13,
        disableDefaultUI: true,
        styles: [
          {
            "featureType": "all",
            "elementType": "labels.text.fill",
            "stylers": [{ "color": "#7c9bad" }]
          },
          {
            "featureType": "all",
            "elementType": "labels.text.stroke",
            "stylers": [{ "visibility": "off" }]
          },
          {
            "featureType": "administrative",
            "elementType": "geometry.fill",
            "stylers": [{ "color": "#000000" }]
          },
          {
            "featureType": "landscape",
            "elementType": "geometry",
            "stylers": [{ "color": "#090d16" }]
          },
          {
            "featureType": "poi",
            "elementType": "geometry",
            "stylers": [{ "color": "#0d1527" }]
          },
          {
            "featureType": "road",
            "elementType": "geometry",
            "stylers": [{ "color": "#182235" }]
          },
          {
            "featureType": "water",
            "elementType": "geometry",
            "stylers": [{ "color": "#070b12" }]
          }
        ]
      });

      // Highlight constituency boundaries with a glowing outline polygon
      new Polygon({
        paths: [
          { lat: bounds.north, lng: bounds.west },
          { lat: bounds.north, lng: bounds.east },
          { lat: bounds.south, lng: bounds.east },
          { lat: bounds.south, lng: bounds.west }
        ],
        strokeColor: '#F55D3E',
        strokeOpacity: 0.8,
        strokeWeight: 2,
        fillColor: '#F55D3E',
        fillOpacity: 0.03,
        map: mapInstance
      });

      setMap(mapInstance);
      setMapLoaded(true);
    }).catch(e => {
      console.error(e);
      setMapError("Failed to render Google Maps. Please check your API key and enabled APIs.");
    });

    return () => {
      // Cleanup all overlay markers on unmount
      overlayMarkersRef.current.forEach(marker => marker.setMap(null));
      overlayMarkersRef.current = [];
    };
  }, [activeConstituency]);

  // Handle markers plotting and updates in real-time
  useEffect(() => {
    if (!mapLoaded || !map || !window.google) return;

    // Clear old custom markers
    overlayMarkersRef.current.forEach(marker => marker.setMap(null));
    overlayMarkersRef.current = [];

    // Custom HTML marker class integration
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
        
        // Render custom glowing/pulsing React-style template node
        div.innerHTML = `
          <div class="relative w-7 h-7 flex items-center justify-center">
            <span class="absolute w-5 h-5 rounded-full animate-ping opacity-60" style="background-color: ${colors.hex}"></span>
            <span class="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-lg" style="background-color: ${colors.hex}"></span>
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
        if (this.div) {
          if (this.div.parentNode) {
            this.div.parentNode.removeChild(this.div);
          }
          this.div = null;
        }
      }
    }

    // Create new overlays for current issues list
    filteredIssues.forEach((issue) => {
      const marker = new GlowingOverlayMarker(issue, (selected) => {
        setSelectedIssue(selected);
        setSelectedIssueId(selected.id);
        map.panTo({ lat: selected.lat, lng: selected.lng });
      });
      overlayMarkersRef.current.push(marker);
    });

  }, [filteredIssues, mapLoaded, map, setSelectedIssueId]);

  // Pan to selected issue if changed externally
  useEffect(() => {
    if (!map || !selectedIssueId) return;
    const active = issues.find(i => i.id === selectedIssueId);
    if (active) {
      setSelectedIssue(active);
      map.panTo({ lat: active.lat, lng: active.lng });
    }
  }, [selectedIssueId, issues, map]);

  return (
    <div className="w-full h-full relative flex-1 bg-slate-950 flex flex-col items-center justify-center">
      
      {/* Google Maps Render Canvas container */}
      <div ref={mapRef} className="w-full h-full absolute inset-0 z-10" />

      {/* Map Control overlay UI hud */}
      <div className="absolute right-4 top-4 z-20 flex flex-col gap-2">
        <button 
          onClick={() => map && map.setZoom(map.getZoom() + 1)}
          className="w-10 h-10 rounded-2xl glass-panel flex items-center justify-center text-slate-400 hover:text-white transition-colors"
        >
          <ZoomIn size={18} />
        </button>
        <button 
          onClick={() => map && map.setZoom(map.getZoom() - 1)}
          className="w-10 h-10 rounded-2xl glass-panel flex items-center justify-center text-slate-400 hover:text-white transition-colors"
        >
          <ZoomOut size={18} />
        </button>
      </div>

      {/* Loading Overlay */}
      {!mapLoaded && !mapError && (
        <div className="absolute inset-0 bg-slate-950/70 z-30 flex flex-col items-center justify-center gap-3 backdrop-blur-md">
          <div className="w-10 h-10 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
          <span className="text-xs font-black text-slate-400 tracking-wider uppercase animate-pulse">
            Loading Google Maps SDK...
          </span>
        </div>
      )}

      {/* API Key Missing or Error State Screen */}
      {mapError && (
        <div className="absolute inset-0 bg-[#090d16] z-30 flex flex-col items-center justify-center text-center p-8 gap-5 overflow-hidden select-none">
          {/* Abstract SVG Map Contours Graphic */}
          <div className="absolute inset-0 opacity-10 pointer-events-none">
            <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(245,158,11,0.3)" strokeWidth="0.5"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
              <path d="M50,100 Q150,50 250,150 T450,100" fill="none" stroke="#f59e0b" strokeWidth="1.5" />
              <path d="M10,250 Q200,200 350,300 T600,200" fill="none" stroke="#3b82f6" strokeWidth="1.5" />
            </svg>
          </div>
          
          <div className="w-14 h-14 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shadow-lg border border-amber-500/20 z-10">
            <Sparkles size={24} className="animate-pulse" />
          </div>

          <div className="flex flex-col gap-1.5 z-10 max-w-sm">
            <h3 className="text-sm font-black text-slate-100 uppercase tracking-widest leading-none">
              Interactive Map Portal
            </h3>
            <span className="text-[10px] text-slate-500 font-extrabold uppercase tracking-wider">
              Constituency Sync Active
            </span>
          </div>

          <p className="text-xs font-semibold text-slate-400 max-w-[280px] leading-relaxed z-10">
            Google Maps is not supported on this device or browser session. All database feeds remain active. Use the constituency backlog sheet below to browse and discuss reported issues.
          </p>

          <span className="text-[9px] font-black text-slate-600 uppercase tracking-wider mt-4">
            Jan Sampark Governance Platform
          </span>
        </div>
      )}

      {/* SELECTED ISSUE DETAIL SHEET OVERLAY PANEL */}
      <AnimatePresence>
        {selectedIssue && selectedIssueId && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="absolute bottom-4 left-4 right-4 z-20 glass-panel p-4 rounded-3xl border border-white/60 dark:border-slate-800/80 shadow-2xl flex flex-col gap-3 max-w-md mx-auto"
          >
            {/* Header tags and close handle */}
            <div className="flex justify-between items-start">
              <div className="flex flex-col gap-0.5">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full shadow-[0_0_8px_currentColor]" style={{ color: (CATEGORY_COLORS[selectedIssue.category] || CATEGORY_COLORS.Safety).hex }} />
                  <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                    {selectedIssue.title}
                  </h4>
                </div>
                <span className="text-[9px] text-slate-400 font-semibold">{selectedIssue.ward}</span>
              </div>
              
              <button 
                onClick={() => { setSelectedIssue(null); setSelectedIssueId(null); }}
                className="text-[10px] font-black text-slate-400 hover:text-white px-2 py-0.5 rounded-lg bg-white/10"
              >
                Close
              </button>
            </div>

            {/* Description blurb */}
            <p className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400 line-clamp-2 leading-normal">
              {selectedIssue.description}
            </p>

            {/* Action buttons */}
            <div className="flex justify-between items-center border-t border-slate-100 dark:border-slate-800/80 pt-3 mt-1">
              <button
                onClick={() => upvoteIssue(selectedIssue.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[10px] font-black transition-all ${
                  selectedIssue.hasUpvoted 
                    ? 'bg-amber-500/20 border-amber-500/50 text-amber-500' 
                    : 'bg-white/5 border-white/10 text-slate-400 hover:text-slate-200'
                }`}
              >
                <ThumbsUp size={11} className={selectedIssue.hasUpvoted ? 'fill-amber-500' : ''} />
                <span>{selectedIssue.upvotes} Upvotes</span>
              </button>

              <button
                onClick={() => setSelectedIssueId(selectedIssue.id)}
                className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 px-3 py-1.5 rounded-xl text-[10px] font-black text-white shadow-[0_0_12px_rgba(245,158,11,0.2)] active:scale-95 transition-all"
              >
                <MessageSquare size={11} />
                <span>Join Discussion</span>
                <ArrowRight size={10} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

    </div>
  );
}
