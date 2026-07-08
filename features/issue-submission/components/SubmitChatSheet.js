'use client';

import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Camera, Mic, Send, RefreshCw, X, Sparkles, Cpu, 
  MapPin, ShieldAlert, Check, HelpCircle, ThumbsUp, AlertTriangle, AlertCircle, Paperclip
} from 'lucide-react';
import { useIssueStore, PALAM_WARDS } from '@/store/useIssueStore';
import useConstituency from '@/features/constituency/hooks/useConstituency';
import { CATEGORY_COLORS } from '@/lib/constants/categories';

export default function SubmitChatSheet() {
  const { activeConstituency } = useConstituency();
  const { isReportModalOpen, setReportModalOpen, addIssue, upvoteIssue, setUndoAction, triggerUndo } = useIssueStore();

  const [messages, setMessages] = useState([]);
  const [inputValue, setInputValue] = useState('');
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeStep, setActiveStep] = useState('INIT'); // INIT | CLASSIFYING | DUPLICATES | PHOTO | LOCATION | CONFIRM | SUBMITTED
  
  // Accumulated data for issue creation
  const [complaintText, setComplaintText] = useState('');
  const [predictedCategory, setPredictedCategory] = useState('');
  const [generatedTitle, setGeneratedTitle] = useState('');
  const [compressedPhoto, setCompressedPhoto] = useState(null);
  const [selectedWard, setSelectedWard] = useState('');
  const [gpsCoords, setGpsCoords] = useState(null);
  const [duplicateCandidates, setDuplicateCandidates] = useState([]);

  const messagesEndRef = useRef(null);
  const mediaInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const recognitionRef = useRef(null);

  // Auto-scroll chat to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isProcessing]);

  // Set default ward & reset chat state on open
  useEffect(() => {
    if (isReportModalOpen) {
      // Set initial greeting
      const greetText = activeConstituency 
        ? `Namaste! Welcome to ${activeConstituency.name} Connect. I'm your AI Civic Assistant. What issue would you like to report today? You can describe it in Hindi or English, or tap the microphone to speak.`
        : `Namaste! Welcome to Jan Sampark. What issue would you like to report today? You can describe it in Hindi or English.`;

      setMessages([
        { id: 1, sender: 'ai', text: greetText, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
      ]);
      setInputValue('');
      setIsRecording(false);
      setIsProcessing(false);
      setActiveStep('INIT');
      setComplaintText('');
      setPredictedCategory('');
      setGeneratedTitle('');
      setCompressedPhoto(null);
      setDuplicateCandidates([]);
      if (activeConstituency?.wards?.length > 0) {
        setSelectedWard(activeConstituency.wards[0]);
      } else {
        setSelectedWard(PALAM_WARDS[0]);
      }
      
      // Auto-fetch GPS coordinates in the background for placement
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setGpsCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          },
          () => {
            // Fallback inside active constituency bounds
            const bounds = activeConstituency?.geo_bounds || { north: 28.61, south: 28.56, east: 77.12, west: 77.05 };
            setGpsCoords({
              lat: (bounds.north + bounds.south) / 2,
              lng: (bounds.east + bounds.west) / 2
            });
          }
        );
      }
    }
  }, [isReportModalOpen, activeConstituency]);

  // Setup Web Speech API for inline high-fidelity transcription
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = 'hi-IN'; // Default speech analysis target is Hindi/English mixed

        rec.onstart = () => {
          setIsRecording(true);
        };

        rec.onresult = (event) => {
          const transcript = event.results[0][0].transcript;
          setInputValue(transcript);
        };

        rec.onerror = (e) => {
          console.error("Speech recognition error:", e);
          setIsRecording(false);
        };

        rec.onend = () => {
          setIsRecording(false);
        };

        recognitionRef.current = rec;
      }
    }
  }, []);

  const toggleRecording = () => {
    if (!recognitionRef.current) {
      alert("Speech recognition is not supported on this browser. Please type your message.");
      return;
    }

    if (isRecording) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  // Canvas-based client-side JPEG compression utility
  const compressImageFile = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = (event) => {
        const img = new Image();
        img.src = event.target.result;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const MAX_WIDTH = 600;
          let width = img.width;
          let height = img.height;
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.7); // 70% compression factor
          resolve(dataUrl);
        };
      };
    });
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    const compressed = await compressImageFile(file);
    setCompressedPhoto(compressed);

    // Display image bubble from user
    setMessages(prev => [
      ...prev,
      { 
        id: Date.now(), 
        sender: 'user', 
        isMedia: true, 
        mediaUrl: compressed,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
      }
    ]);

    // If they are in the PHOTO step, perform vision check and transition to LOCATION
    if (activeStep === 'PHOTO') {
      try {
        const res = await fetch('/api/classify-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: compressed.split(',')[1],
            mimeType: file.type,
            category: predictedCategory || "Safety"
          })
        });
        const data = await res.json();
        
        if (data.valid === false) {
          setMessages(prev => [
            ...prev,
            { 
              id: Date.now() + 1, 
              sender: 'ai', 
              text: `⚠️ AI Warning: The uploaded photo doesn't look like a valid civic issue matching "${predictedCategory || 'Safety'}". (${data.reason}).\n\nYou can tap another photo, or proceed if you believe it is correct.`, 
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
            }
          ]);
        } else {
          setMessages(prev => [
            ...prev,
            { 
              id: Date.now() + 1, 
              sender: 'ai', 
              text: `Image analyzed. Verified as fitting. Let's confirm your ward boundaries.`, 
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
            }
          ]);
        }
      } catch (err) {
        console.error(err);
      }
      setIsProcessing(false);
      setActiveStep('LOCATION');
    } else {
      // In INIT step, alert that photo is attached and waiting for text
      setMessages(prev => [
        ...prev,
        { 
          id: Date.now() + 2, 
          sender: 'ai', 
          text: `📷 Photo attached successfully! Please type the description of the issue below and send it to submit.`, 
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
        }
      ]);
      setIsProcessing(false);
    }
  };

  // Immediate urgency validation logic
  const checkUrgencyAutoSubmit = async (text) => {
    const lower = text.toLowerCase();
    const urgentKeywords = ["fire", "accident", "flood", "cylinder blast", "short circuit", "structure collapse", "current laga", "aag", "hadsa", "baadh"];
    
    const matchedKeyword = urgentKeywords.find(kw => lower.includes(kw));
    if (matchedKeyword) {
      setIsProcessing(true);
      // Auto-categorize immediately using local lookup
      let cat = "Safety";
      if (lower.includes("fire") || lower.includes("aag") || lower.includes("circuit")) cat = "Safety";
      else if (lower.includes("flood") || lower.includes("baadh") || lower.includes("overflow")) cat = "Drainage";

      // Formulate issue object
      const issue = {
        constituency_id: activeConstituency?.eci_code || "DL-VS-37",
        title: `URGENT: ${matchedKeyword.toUpperCase()} REPORTED`,
        description: text,
        ward: selectedWard,
        lat: gpsCoords?.lat || 28.5833,
        lng: gpsCoords?.lng || 77.0833,
        image: "https://images.unsplash.com/photo-1544724569-5f546fd6f2b5?auto=format&fit=crop&w=600&q=80" // emergency visual template
      };

      const result = await addIssue(issue);
      
      // Auto-submit flow setup
      if (result) {
        const timerId = setTimeout(() => {
          useIssueStore.getState().setUndoAction(null);
        }, 10000);

        setUndoAction({
          issueId: result.id,
          timerId,
          title: result.title
        });
      }

      setMessages(prev => [
        ...prev,
        { 
          id: Date.now(), 
          sender: 'ai', 
          text: `🚨 URGENT EMERGENCY SIGNAL DETECTED!\nAn emergency request for "${matchedKeyword.toUpperCase()}" has been auto-submitted to the regional constituency responders. Ward: ${selectedWard}.`,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
        }
      ]);

      setIsProcessing(false);
      setActiveStep('SUBMITTED');
      setTimeout(() => {
        setReportModalOpen(false);
      }, 3500);
      return true;
    }
    return false;
  };

  const handleSendText = async () => {
    if (!inputValue.trim()) return;

    const text = inputValue.trim();
    setInputValue('');
    setMessages(prev => [
      ...prev,
      { id: Date.now(), sender: 'user', text, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
    ]);

    // Check emergency auto-submit
    const wasUrgent = await checkUrgencyAutoSubmit(text);
    if (wasUrgent) return;

    setIsProcessing(true);
    setComplaintText(text);

    // Call classification API
    try {
      const res = await fetch('/api/classify-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: '', description: text })
      });
      const aiResponse = await res.json();

      if (aiResponse.isSpam) {
        setMessages(prev => [
          ...prev,
          { 
            id: Date.now(), 
            sender: 'ai', 
            text: `⚠️ Spam Check Warning:\nThis text was identified as potentially abusive, commercial spam, or unrelated. Please submit a valid neighborhood issue.`, 
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
          }
        ]);
        setIsProcessing(false);
        return;
      }

      setPredictedCategory(aiResponse.category);
      setGeneratedTitle(aiResponse.title);

      // Check duplicates
      const dupRes = await fetch('/api/check-duplicates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lat: gpsCoords?.lat || 28.5833,
          lng: gpsCoords?.lng || 77.0833,
          description: text,
          category: aiResponse.category,
          constituencyId: activeConstituency?.eci_code
        })
      });
      const dupData = await dupRes.json();

      if (dupData.isDuplicate && dupData.duplicates?.length > 0) {
        setDuplicateCandidates(dupData.duplicates);
        setMessages(prev => [
          ...prev,
          { 
            id: Date.now(), 
            sender: 'ai', 
            text: `Wait! A similar issue was already reported nearby (within 300 meters). Please verify if it is the same issue:`, 
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            widget: 'duplicates'
          }
        ]);
        setActiveStep('DUPLICATES');
      } else {
        // Proceed directly to photo upload or skip if already attached
        if (compressedPhoto) {
          setMessages(prev => [
            ...prev,
            { 
              id: Date.now(), 
              sender: 'ai', 
              text: `I've categorized this under *${aiResponse.category}* 🏷️.\nTitle generated: "${aiResponse.title}"\n\nPhoto is already attached. Let's confirm your ward boundaries.`, 
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
            }
          ]);
          setActiveStep('LOCATION');
        } else {
          setMessages(prev => [
            ...prev,
            { 
              id: Date.now(), 
              sender: 'ai', 
              text: `I've categorized this under *${aiResponse.category}* 🏷️.\nTitle generated: "${aiResponse.title}"\n\nPlease add a photo to support verification.`, 
              time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
            }
          ]);
          setActiveStep('PHOTO');
        }
      }

    } catch (e) {
      console.error(e);
      // Fallback
      setPredictedCategory("Safety");
      setGeneratedTitle("Civic Issue");
      setActiveStep('PHOTO');
    }

    setIsProcessing(false);
  };

  const handleUpvoteDuplicate = async (dupId, title) => {
    setIsProcessing(true);
    await upvoteIssue(dupId);
    setMessages(prev => [
      ...prev,
      { 
        id: Date.now(), 
        sender: 'ai', 
        text: `Successfully upvoted "${title}"! We have added you to notifications. Closing reporter...`, 
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
      }
    ]);
    setIsProcessing(false);
    setTimeout(() => {
      setReportModalOpen(false);
    }, 2000);
  };

  const handleSelectWard = (ward) => {
    setSelectedWard(ward);
    setMessages(prev => [
      ...prev,
      { id: Date.now(), sender: 'user', text: `Selected: ${ward}`, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
    ]);
    
    setMessages(prev => [
      ...prev,
      { 
        id: Date.now() + 1, 
        sender: 'ai', 
        text: `Perfect. Review your details and submit when ready.`, 
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
      }
    ]);
    setActiveStep('CONFIRM');
  };

  const handleFinalSubmit = async () => {
    setIsProcessing(true);
    
    const issue = {
      constituency_id: activeConstituency?.eci_code || "DL-VS-37",
      title: generatedTitle || "Civic complaint",
      description: complaintText,
      category: predictedCategory || "Safety",
      ward: selectedWard,
      lat: gpsCoords?.lat || 28.5833,
      lng: gpsCoords?.lng || 77.0833,
      image: compressedPhoto || "https://images.unsplash.com/photo-1584824486509-112e4181ff6b?auto=format&fit=crop&w=600&q=80"
    };

    const result = await addIssue(issue);

    if (result) {
      // 10s Undo capability setup
      const timerId = setTimeout(() => {
        useIssueStore.getState().setUndoAction(null);
      }, 10000);

      setUndoAction({
        issueId: result.id,
        timerId,
        title: result.title
      });
    }

    setMessages(prev => [
      ...prev,
      { 
        id: Date.now(), 
        sender: 'ai', 
        text: `✅ Report successfully registered! Submitting to Ward Office for review. Closing bottom sheet...`, 
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
      }
    ]);

    setIsProcessing(false);
    setActiveStep('SUBMITTED');
    setTimeout(() => {
      setReportModalOpen(false);
    }, 2000);
  };

  return (
    <AnimatePresence>
      {isReportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center pointer-events-none select-none">
          
          {/* Backdrop glass cover */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => activeStep !== 'SUBMITTED' && setReportModalOpen(false)}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-md pointer-events-auto cursor-pointer"
          />

          {/* Bottom Chat Sheet Card */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 220 }}
            className="relative w-full max-w-[480px] rounded-t-[2.5rem] bg-slate-900 border-t border-white/10 p-5 flex flex-col gap-3 shadow-2xl pointer-events-auto z-10 h-[85vh] max-h-[700px] overflow-hidden"
          >
            
            {/* Header bar section */}
            <div className="flex items-center justify-between pb-3 border-b border-white/5 shrink-0 select-none">
              <div className="flex items-center gap-3">
                <div className="relative">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white">
                    <Cpu size={20} />
                  </div>
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 border border-slate-900 animate-pulse" />
                </div>
                <div className="flex flex-col">
                  <span className="text-sm font-black text-slate-100 flex items-center gap-1.5 leading-none">
                    AI Assistant
                    <Sparkles size={12} className="text-amber-500 fill-amber-500" />
                  </span>
                  <span className="text-[10px] text-slate-400 font-extrabold tracking-wider uppercase mt-1">Constituency Desk</span>
                </div>
              </div>
              
              <button
                onClick={() => setReportModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center text-slate-400 hover:text-white transition-colors"
              >
                <X size={16} />
              </button>
            </div>

            {/* Chat message threads view box */}
            <div className="flex-1 overflow-y-auto no-scrollbar py-2 flex flex-col gap-3">
              {messages.map((msg) => (
                <div 
                  key={msg.id}
                  className={`flex flex-col max-w-[82%] ${
                    msg.sender === 'user' ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <div 
                    className={`rounded-2xl px-4 py-2.5 text-xs font-semibold leading-relaxed ${
                      msg.sender === 'user' 
                        ? 'bg-amber-500 text-slate-950 rounded-tr-none' 
                        : 'bg-slate-800 text-slate-200 rounded-tl-none border border-white/5'
                    }`}
                  >
                    {msg.isMedia ? (
                      <div className="rounded-xl overflow-hidden max-w-[200px]">
                        <img src={msg.mediaUrl} alt="Complaint preview" className="w-full h-auto object-cover" />
                      </div>
                    ) : (
                      <span className="whitespace-pre-line">{msg.text}</span>
                    )}

                    {/* Rendering embedded widget elements */}
                    {msg.widget === 'duplicates' && (
                      <div className="mt-3 flex flex-col gap-2">
                        {duplicateCandidates.map((dup) => (
                          <div 
                            key={dup.id} 
                            className="bg-slate-900 border border-white/10 rounded-xl p-3 flex flex-col gap-2 relative shadow-lg"
                          >
                            <span className="absolute top-2 right-2 text-[9px] font-black text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded">
                              {dup.distanceMeters}m away
                            </span>
                            <div className="text-[10px] font-black text-slate-200 truncate pr-16">{dup.title}</div>
                            <p className="text-[9px] text-slate-400 line-clamp-2 leading-tight">{dup.description}</p>
                            {dup.image && (
                              <div className="w-full h-24 rounded-lg overflow-hidden my-1 bg-slate-950">
                                <img src={dup.image} alt="existing duplicate" className="w-full h-full object-cover" />
                              </div>
                            )}
                            <div className="flex gap-2 mt-1">
                              <button 
                                onClick={() => handleUpvoteDuplicate(dup.id, dup.title)}
                                className="flex-1 py-1.5 rounded-lg bg-amber-500 text-[10px] font-black text-slate-950 flex items-center justify-center gap-1 hover:bg-amber-600 transition-colors"
                              >
                                <ThumbsUp size={11} />
                                Same Issue (Upvote)
                              </button>
                            </div>
                          </div>
                        ))}
                        <button 
                          onClick={() => {
                            setMessages(prev => [
                              ...prev,
                              { id: Date.now(), sender: 'user', text: "No, this is a different issue.", time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
                              { id: Date.now() + 1, sender: 'ai', text: "Understood. Please add a photo of the issue to continue.", time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
                            ]);
                            setActiveStep('PHOTO');
                          }}
                          className="w-full py-1.5 border border-white/10 hover:bg-white/5 rounded-lg text-[9px] text-slate-400 font-bold transition-all text-center"
                        >
                          No, mine is a different issue
                        </button>
                      </div>
                    )}
                  </div>
                  <span className="text-[9px] text-slate-500 mt-1 select-none">{msg.time}</span>
                </div>
              ))}

              {isProcessing && (
                <div className="self-start flex items-center gap-2 bg-slate-800/50 border border-white/5 px-4 py-2.5 rounded-2xl rounded-tl-none">
                  <div className="flex gap-1">
                    <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '0ms' }} />
                    <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '150ms' }} />
                    <span className="w-2 h-2 rounded-full bg-slate-500 animate-bounce" style={{ animationDelay: '300ms' }} />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Steps & Interactive Input Bar Area */}
            <div className="border-t border-white/5 pt-3 flex flex-col gap-2 shrink-0 select-none">
              
              {/* Voice indicator element */}
              {isRecording && (
                <div className="w-full flex items-center justify-between bg-red-950/20 border border-red-900/30 rounded-xl px-3 py-2 animate-pulse">
                  <span className="text-[10px] text-red-500 font-bold flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-ping" />
                    Listening to voice transcription...
                  </span>
                  <button 
                    onClick={toggleRecording}
                    className="text-[9px] text-red-400 font-black hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {/* Context step choices (interactive options) */}
              <div className="flex flex-wrap gap-1.5 justify-center py-1">
                {activeStep === 'PHOTO' && (
                  <div className="flex gap-2">
                    <button
                      onClick={() => mediaInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <Camera size={14} className="text-amber-500" />
                      Take Photo (Camera)
                    </button>
                    <button
                      onClick={() => galleryInputRef.current?.click()}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-white/10 text-slate-300 font-bold text-xs flex items-center gap-1.5 transition-colors"
                    >
                      <Paperclip size={14} className="text-amber-500" />
                      Upload Gallery
                    </button>
                  </div>
                )}

                {activeStep === 'LOCATION' && (
                  <div className="w-full flex flex-col gap-2">
                    <div className="text-[10px] font-black text-slate-400 text-center mb-1">Select Constituency Ward</div>
                    <div className="flex flex-wrap gap-1.5 justify-center max-h-[120px] overflow-y-auto no-scrollbar">
                      {(activeConstituency?.wards || PALAM_WARDS).map((ward) => (
                        <button
                          key={ward}
                          onClick={() => handleSelectWard(ward)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] border border-white/5 transition-colors"
                        >
                          {ward}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {activeStep === 'CONFIRM' && (
                  <div className="w-full bg-slate-800/40 border border-white/5 rounded-2xl p-4 flex flex-col gap-3 select-none">
                    <div className="text-[10px] font-black text-slate-400 tracking-wider uppercase border-b border-white/5 pb-1">Report Review Summary</div>
                    <div className="flex flex-col gap-1.5 text-xs text-slate-300 font-semibold">
                      <div className="flex justify-between"><span className="text-slate-500">Title:</span> <span className="font-bold text-white truncate max-w-[200px]">{generatedTitle}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Category:</span> <span className="text-amber-500 font-bold">{predictedCategory}</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Ward Location:</span> <span className="text-white">{selectedWard}</span></div>
                    </div>
                    <button
                      onClick={handleFinalSubmit}
                      className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 active:scale-95 text-xs font-black text-slate-950 flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-amber-500/10"
                    >
                      <Check size={14} />
                      Verify and Submit
                    </button>
                  </div>
                )}
              </div>

              {/* Chat Input Text Box */}
              {activeStep === 'INIT' && (
                <div className="flex items-center gap-2 bg-slate-800/70 border border-white/10 rounded-2xl p-1.5 pl-3">
                  <input
                    type="text"
                    value={inputValue}
                    onChange={(e) => setInputValue(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSendText()}
                    placeholder="Describe the issue..."
                    className="flex-1 bg-transparent border-none outline-none text-slate-100 text-xs font-semibold placeholder-slate-500 py-1.5"
                  />
                  
                  {/* Camera capture button */}
                  <button
                    type="button"
                    onClick={() => mediaInputRef.current?.click()}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                      compressedPhoto 
                        ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-500' 
                        : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                    title="Take Photo (Camera)"
                  >
                    <Camera size={16} />
                  </button>

                  {/* Gallery selector button */}
                  <button
                    type="button"
                    onClick={() => galleryInputRef.current?.click()}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition-all ${
                      compressedPhoto 
                        ? 'bg-emerald-500/10 border border-emerald-500/30 text-emerald-500' 
                        : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                    title="Attach Gallery Photo"
                  >
                    <Paperclip size={16} />
                  </button>

                  <button
                    onClick={toggleRecording}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-all ${
                      isRecording 
                        ? 'bg-red-500 text-white animate-pulse' 
                        : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Mic size={16} />
                  </button>

                  <button
                    onClick={handleSendText}
                    disabled={!inputValue.trim()}
                    className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:bg-white/5 text-slate-950 disabled:text-slate-500 flex items-center justify-center transition-all"
                  >
                    <Send size={14} />
                  </button>
                </div>
              )}

              {/* Keep file inputs always mounted to support attachments in INIT step */}
              <input 
                type="file" 
                accept="image/*" 
                capture="environment"
                ref={mediaInputRef} 
                onChange={handlePhotoSelect} 
                className="hidden" 
              />
              <input 
                type="file" 
                accept="image/*" 
                ref={galleryInputRef} 
                onChange={handlePhotoSelect} 
                className="hidden" 
              />
            </div >

          </motion.div >

        </div >
      )}
    </AnimatePresence>
  );
}
