'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { Shield, Sparkles, User, Mail, Lock, Phone, ArrowLeft, KeySquare, Cpu, CheckCircle } from 'lucide-react';
import { useAuthStore } from '@/store/useAuthStore';
import useConstituency from '@/features/constituency/hooks/useConstituency';
import { db } from '@/lib/firebase/client';
import { doc, getDoc, updateDoc } from 'firebase/firestore';

export default function LoginPage() {
  const router = useRouter();
  const { 
    signIn, 
    signUp, 
    signInWithPhone, 
    verifyOtp,
    loginMlaManually, 
    setupRecaptcha, 
    currentUser, 
    userProfile,
    isLoading 
  } = useAuthStore();

  const [activeTab, setActiveTab] = useState('citizen'); // citizen | official
  const [isRegister, setIsRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  
  // Phone Auth State
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const { allConstituencies, loadConstituencies } = useConstituency();
  const [isMlaSetup, setMlaSetup] = useState(false);
  const [selectedConstituency, setSelectedConstituency] = useState('');
  const [mlaRegistryInfo, setMlaRegistryInfo] = useState(null);
  const [isLoadingRegistry, setIsLoadingRegistry] = useState(false);

  // Load active constituencies list on mount
  useEffect(() => {
    loadConstituencies();
  }, [loadConstituencies]);

  // Fetch registered MLA profile details when constituency selection changes
  useEffect(() => {
    if (selectedConstituency) {
      const fetchMlaDetails = async () => {
        setIsLoadingRegistry(true);
        try {
          const docRef = doc(db, 'mla_registry', selectedConstituency);
          const snap = await getDoc(docRef);
          if (snap.exists()) {
            setMlaRegistryInfo(snap.data());
          } else {
            setMlaRegistryInfo(null);
          }
        } catch (e) {
          console.error("Error fetching MLA registry details:", e);
          setMlaRegistryInfo(null);
        }
        setIsLoadingRegistry(false);
      };
      fetchMlaDetails();
    } else {
      setMlaRegistryInfo(null);
    }
  }, [selectedConstituency]);

  // Redirect if already logged in
  useEffect(() => {
    if (currentUser && userProfile) {
      if (userProfile.role === 'admin') {
        router.push('/admin');
      } else if (userProfile.role === 'mla') {
        if (userProfile.constituency_id) {
          router.push('/mp');
        } else {
          setMlaSetup(true);
        }
      } else {
        router.push('/');
      }
    }
  }, [currentUser, userProfile, router]);

  // Setup Recaptcha invisible widget on official tab mount
  useEffect(() => {
    if (activeTab === 'official' && !isOtpSent) {
      setTimeout(() => {
        setupRecaptcha('recaptcha-container');
      }, 500);
    }
  }, [activeTab, isOtpSent, setupRecaptcha]);

  const handleCitizenSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (isRegister) {
      if (!displayName.trim()) {
        setErrorMsg('Please enter your full name');
        return;
      }
      const res = await signUp(email, password, displayName);
      if (res.success) {
        setSuccessMsg('Account successfully created! Logging in...');
        setTimeout(() => router.push('/'), 1500);
      } else {
        setErrorMsg(res.error || 'Failed to create account.');
      }
    } else {
      const res = await signIn(email, password);
      if (res.success) {
        setSuccessMsg('Logged in successfully!');
      } else {
        setErrorMsg(res.error || 'Invalid credentials.');
      }
    }
  };

  const handlePhoneSubmit = async (e) => {
    if (e) e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const targetPhone = mlaRegistryInfo?.phone || mlaRegistryInfo?.mla_phone_demo || activeConst?.mla_phone_demo;
    if (!targetPhone) {
      setErrorMsg('No registered phone number found for this constituency MLA. Please set one up in the Admin Panel.');
      return;
    }

    // Skip sending actual SMS, instead prompt for manual verification code
    setIsOtpSent(true);
    setSuccessMsg('Please enter your MLA verification PIN to proceed.');
  };

  const handleOtpVerify = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!otpCode) {
      setErrorMsg('Please enter a valid verification code.');
      return;
    }

    const res = await loginMlaManually(selectedConstituency, otpCode);
    if (res.success) {
      setSuccessMsg('Verification successful! Entering Legislative dashboard...');
      setTimeout(() => {
        router.push('/mp');
      }, 1500);
    } else {
      setErrorMsg(res.error || 'Invalid verification PIN code.');
    }
  };

  const handleConfirmMla = async () => {
    if (!selectedConstituency) return;
    try {
      const mlaName = mlaRegistryInfo?.name || "MLA Representative";
      const userRef = doc(db, 'users', currentUser.uid);
      await updateDoc(userRef, {
        constituency_id: selectedConstituency,
        displayName: mlaName
      });
      
      useAuthStore.setState({
        userProfile: {
          ...userProfile,
          constituency_id: selectedConstituency,
          displayName: mlaName
        }
      });
      
      setSuccessMsg(`Constituency mapped successfully: ${selectedConstituency}! Entering dashboard...`);
      setTimeout(() => {
        router.push('/mp');
      }, 1500);
    } catch (err) {
      setErrorMsg("Failed to assign constituency: " + err.message);
    }
  };

  const activeConst = allConstituencies.find(c => c.eci_code === selectedConstituency);
  const mlaDisplayName = mlaRegistryInfo?.name || activeConst?.mla_name || 'MLA Representative';
  const mlaDisplayParty = mlaRegistryInfo?.party || activeConst?.mla_party || 'Official Party';
  const mlaDisplayPhoto = mlaRegistryInfo?.photo || activeConst?.mla_photo_url || '';

  return (
    <div className="fixed inset-0 w-screen h-screen flex flex-col p-4 overflow-y-auto bg-slate-950 text-slate-100 items-center justify-center select-none">
      
      {/* Invisible Recaptcha Render Container */}
      <div id="recaptcha-container" className="hidden"></div>
      
      {/* Dynamic Background Circles */}
      <div className="absolute top-1/4 left-1/4 w-72 h-72 rounded-full bg-amber-500/10 blur-[100px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-blue-500/10 blur-[100px] pointer-events-none" />

      {/* Main Back Button */}
      <button
        onClick={() => router.push('/')}
        className="absolute top-6 left-6 flex items-center gap-2 text-xs font-black text-slate-400 hover:text-white transition-colors cursor-pointer bg-white/5 px-3.5 py-2 rounded-xl border border-white/5"
      >
        <ArrowLeft size={13} />
        Back to Maps
      </button>

      {/* Auth Card Box */}
      <div className="relative w-full max-w-[420px] glass-panel p-6 md:p-8 rounded-[2.5rem] border border-white/60 shadow-2xl flex flex-col gap-6 z-10">
        
        {isMlaSetup ? (
          <div className="flex flex-col gap-5 animate-fadeIn">
            <div className="flex flex-col items-center text-center gap-1.5 mt-2">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-xl shadow-amber-500/10">
                <Cpu size={24} />
              </div>
              <h2 className="text-lg font-black text-slate-100 flex items-center gap-1.5 mt-2 leading-none">
                Legislator Setup
                <Sparkles size={14} className="text-amber-500 fill-amber-500" />
              </h2>
              <span className="text-[10px] text-slate-400 font-extrabold tracking-wider uppercase">
                Step 2: Map Your Constituency
              </span>
            </div>

            {errorMsg && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5 text-[10.5px] font-bold text-red-400 animate-fadeIn">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-2.5 text-[10.5px] font-bold text-emerald-400 flex items-center gap-1.5 animate-fadeIn">
                <CheckCircle size={12} className="shrink-0" />
                {successMsg}
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider pl-1">Choose Constituency</label>
              <select
                value={selectedConstituency}
                onChange={(e) => setSelectedConstituency(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-500/50"
              >
                <option value="">-- Choose Constituency --</option>
                {allConstituencies.map((c) => (
                  <option key={c.eci_code} value={c.eci_code}>
                    {c.name} ({c.eci_code})
                  </option>
                ))}
              </select>
            </div>

            {selectedConstituency && (
              <div className="p-4 rounded-3xl bg-slate-900/60 border border-white/5 flex flex-col gap-3 items-center text-center animate-fadeIn">
                {isLoadingRegistry ? (
                  <div className="py-4 flex flex-col items-center gap-2">
                    <div className="w-5 h-5 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Verifying registry...</span>
                  </div>
                ) : (
                  <>
                     <div className="w-16 h-16 rounded-full border-2 border-amber-500/30 overflow-hidden bg-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/5">
                      {mlaDisplayPhoto ? (
                        <img src={mlaDisplayPhoto} alt={mlaDisplayName} className="w-full h-full object-cover" />
                      ) : (
                        <img 
                          src={`https://api.dicebear.com/7.x/initials/svg?seed=${mlaDisplayName}&backgroundColor=f59e0b&textColor=0f172a`} 
                          alt="MLA Avatar" 
                          className="w-full h-full object-cover" 
                        />
                      )}
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[8px] font-black text-amber-500 uppercase tracking-widest px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 inline-block mx-auto mb-1">
                        {mlaDisplayParty}
                      </span>
                      <h4 className="text-xs font-black text-slate-100">{mlaDisplayName}</h4>
                      <p className="text-[9px] font-bold text-slate-405">Constituency MLA Official</p>
                    </div>
                  </>
                )}
              </div>
            )}

            <button
              onClick={handleConfirmMla}
              disabled={!selectedConstituency || isLoadingRegistry}
              className="w-full py-3.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs hover:bg-amber-600 active:scale-98 transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/10 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle size={14} className="shrink-0" />
              <span>Confirm & Enter Legislative Dashboard</span>
            </button>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex flex-col items-center text-center gap-1.5 mt-2">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-amber-500 to-orange-600 flex items-center justify-center text-white shadow-xl shadow-amber-500/10">
                <Cpu size={24} />
              </div>
              <h2 className="text-lg font-black text-slate-100 flex items-center gap-1.5 mt-2 leading-none">
                Jan Sampark Auth Desk
                <Sparkles size={14} className="text-amber-500 fill-amber-500" />
              </h2>
              <span className="text-[10px] text-slate-400 font-extrabold tracking-wider uppercase">
                Official Constituency Access Gate
              </span>
            </div>

            {/* Tab Selectors */}
            <div className="flex bg-slate-900/60 p-1 rounded-2xl border border-white/5">
              <button
                onClick={() => {
                  setActiveTab('citizen');
                  setIsOtpSent(false);
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 text-xs font-black rounded-xl transition-all ${
                  activeTab === 'citizen' 
                    ? 'bg-amber-500 text-slate-950 shadow' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Citizen Sign-in
              </button>
              <button
                onClick={() => {
                  setActiveTab('official');
                  setErrorMsg('');
                  setSuccessMsg('');
                }}
                className={`flex-1 py-2 text-xs font-black rounded-xl transition-all ${
                  activeTab === 'official' 
                    ? 'bg-amber-500 text-slate-950 shadow' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Legislator (Manual PIN)
              </button>
            </div>

            {/* Notification Alert Message Panels */}
            {errorMsg && (
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2.5 text-[10.5px] font-bold text-red-400">
                {errorMsg}
              </div>
            )}
            {successMsg && (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-4 py-2.5 text-[10.5px] font-bold text-emerald-400 flex items-center gap-1.5">
                <CheckCircle size={12} className="shrink-0" />
                {successMsg}
              </div>
            )}

            {/* Dynamic Panels */}
            <div className="flex flex-col gap-4">
              <AnimatePresence mode="wait">
                
                {/* Tab 1: Citizen Sign-In/Register Panel */}
                {activeTab === 'citizen' && (
                  <motion.form
                    key="citizen-form"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    onSubmit={handleCitizenSubmit}
                    className="flex flex-col gap-4"
                  >
                    {isRegister && (
                      <div className="flex flex-col gap-1">
                        <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider pl-1">Full Name</label>
                        <div className="flex items-center gap-2.5 bg-slate-900 border border-white/10 rounded-xl px-3 py-2.5">
                          <User size={14} className="text-slate-400" />
                          <input
                            type="text"
                            required
                            placeholder="e.g. Ramesh Kumar"
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            className="flex-1 bg-transparent border-none outline-none text-xs font-semibold text-white placeholder-slate-500"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider pl-1">Email Address</label>
                      <div className="flex items-center gap-2.5 bg-slate-900 border border-white/10 rounded-xl px-3 py-2.5">
                        <Mail size={14} className="text-slate-400" />
                        <input
                          type="email"
                          required
                          placeholder="e.g. ramesh@gmail.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="flex-1 bg-transparent border-none outline-none text-xs font-semibold text-white placeholder-slate-500"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider pl-1">Password</label>
                      <div className="flex items-center gap-2.5 bg-slate-900 border border-white/10 rounded-xl px-3 py-2.5">
                        <Lock size={14} className="text-slate-400" />
                        <input
                          type="password"
                          required
                          placeholder="••••••••"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="flex-1 bg-transparent border-none outline-none text-xs font-semibold text-white placeholder-slate-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-black text-xs hover:bg-amber-600 active:scale-98 transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/10 cursor-pointer disabled:opacity-50"
                    >
                      {isLoading ? 'Processing Access Request...' : isRegister ? 'Register Account' : 'Secure Citizen Login'}
                    </button>

                    <div className="text-center mt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setIsRegister(!isRegister);
                          setErrorMsg('');
                          setSuccessMsg('');
                        }}
                        className="text-[10px] font-extrabold text-amber-500 hover:underline"
                      >
                        {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Register Here"}
                      </button>
                    </div>
                  </motion.form>
                )}
                {/* Tab 2: MLA Constituency Selection & Verification Gate */}
                {activeTab === 'official' && (
                  <motion.div
                    key="official-form"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    className="flex flex-col gap-4"
                  >
                    {!selectedConstituency ? (
                      <div className="flex flex-col gap-4 animate-fadeIn">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider pl-1">Select Constituency</label>
                          <select
                            value={selectedConstituency}
                            onChange={(e) => setSelectedConstituency(e.target.value)}
                            className="w-full h-11 px-3.5 rounded-xl bg-slate-900 border border-white/10 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-500/50"
                          >
                            <option value="">-- Choose Constituency --</option>
                            {allConstituencies.map((c) => (
                              <option key={c.eci_code} value={c.eci_code}>
                                {c.name} ({c.eci_code})
                              </option>
                            ))}
                          </select>
                        </div>
                        <p className="text-[9.5px] text-slate-500 leading-normal pl-1">
                          Legislators must select their official constituency to load verification profiles and start the secure login process.
                        </p>
                      </div>
                    ) : !isOtpSent ? (
                      <div className="flex flex-col gap-4 animate-fadeIn">
                        <div className="p-4 rounded-3xl bg-slate-900/60 border border-white/5 flex flex-col gap-3 items-center text-center">
                          {isLoadingRegistry ? (
                            <div className="py-4 flex flex-col items-center gap-2">
                              <div className="w-5 h-5 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
                              <span className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Loading Official Profile...</span>
                            </div>
                          ) : (
                            <>
                              <div className="w-16 h-16 rounded-full border-2 border-amber-500/30 overflow-hidden bg-slate-950 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/5">
                                {mlaDisplayPhoto ? (
                                  <img src={mlaDisplayPhoto} alt={mlaDisplayName} className="w-full h-full object-cover" />
                                ) : (
                                  <img 
                                    src={`https://api.dicebear.com/7.x/initials/svg?seed=${mlaDisplayName}&backgroundColor=f59e0b&textColor=0f172a`} 
                                    alt="MLA Avatar" 
                                    className="w-full h-full object-cover" 
                                  />
                                )}
                              </div>
                              <div className="flex flex-col gap-0.5 w-full text-left bg-slate-950/60 p-3.5 rounded-2xl border border-white/5 mt-2">
                                <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase">MLA Name</span>
                                  <span className="text-[11.5px] font-black text-white">{mlaDisplayName}</span>
                                </div>
                                <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase">Party</span>
                                  <span className="text-[10px] font-black text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">{mlaDisplayParty}</span>
                                </div>
                                <div className="flex justify-between items-center py-1.5 border-b border-white/5">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase">Ruling Period</span>
                                  <span className="text-[10px] font-black text-slate-200">{mlaRegistryInfo?.ruling_period || activeConst?.mla_ruling_period || '2025 - 2030'}</span>
                                </div>
                                <div className="flex justify-between items-center py-1.5">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase">Constituency</span>
                                  <span className="text-[10px] font-black text-slate-200">{activeConst?.name || 'Palam'}</span>
                                </div>
                              </div>
                            </>
                          )}
                        </div>

                        <button
                          onClick={() => handlePhoneSubmit()}
                          disabled={isLoadingRegistry || !activeConst}
                          className="w-full py-3.5 rounded-2xl bg-amber-500 text-slate-950 font-black text-xs hover:bg-amber-600 active:scale-98 transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/10 cursor-pointer disabled:opacity-50"
                        >
                          Verify & Proceed to Login
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedConstituency('');
                            setMlaRegistryInfo(null);
                          }}
                          className="text-center text-[10px] font-extrabold text-slate-450 hover:text-white"
                        >
                          Change Constituency
                        </button>
                      </div>
                    ) : (
                      <form onSubmit={handleOtpVerify} className="flex flex-col gap-4 animate-fadeIn">
                        <div className="flex flex-col gap-1">
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-wider pl-1">MLA Verification Passcode (PIN)</label>
                          <div className="flex items-center gap-2.5 bg-slate-900 border border-white/10 rounded-xl px-3 py-2.5">
                            <KeySquare size={14} className="text-slate-400" />
                            <input
                              type="password"
                              required
                              placeholder="Enter Login PIN"
                              value={otpCode}
                              onChange={(e) => setOtpCode(e.target.value)}
                              className="flex-1 bg-transparent border-none outline-none text-xs font-black tracking-widest text-center text-white placeholder-slate-500"
                            />
                          </div>
                          <span className="text-[9px] text-slate-500 pl-1 leading-normal mt-0.5">
                            Enter the verification PIN code set in the Admin Panel for the phone ending in **{(mlaRegistryInfo?.phone || mlaRegistryInfo?.mla_phone_demo || activeConst?.mla_phone_demo || 'XXXX').slice(-4)}.
                          </span>
                        </div>

                        <button
                          type="submit"
                          disabled={isLoading}
                          className="w-full py-3 rounded-xl bg-amber-500 text-slate-950 font-black text-xs hover:bg-amber-600 active:scale-98 transition-all flex items-center justify-center gap-1.5 shadow-lg shadow-amber-500/10 cursor-pointer disabled:opacity-50"
                        >
                          {isLoading ? 'Verifying OTP Passcode...' : 'Verify & Enter Legislator Portal'}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsOtpSent(false);
                            setOtpCode('');
                            setErrorMsg('');
                            setSuccessMsg('');
                          }}
                          className="text-center text-[10px] font-extrabold text-slate-400 hover:text-white"
                        >
                          Back to Profile Check
                        </button>
                      </form>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </>
        )}

      </div>
    </div>
  );
}
