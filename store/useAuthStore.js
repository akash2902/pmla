import { create } from 'zustand';
import { 
  getAuth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut as firebaseSignOut,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  signInAnonymously
} from 'firebase/auth';
import { db } from '@/lib/firebase/client';
import { doc, getDoc, setDoc, collection, query, where, getDocs, updateDoc } from 'firebase/firestore';

export const useAuthStore = create((set, get) => ({
  currentUser: null,
  userProfile: null,
  isLoading: true,
  recaptchaVerifier: null,
  confirmationResult: null,

  trackPresence: async (uid, role) => {
    if (typeof window === 'undefined') return;
    let sessionId = localStorage.getItem('jan_sampark_session_id');
    if (!sessionId) {
      sessionId = 'session_' + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('jan_sampark_session_id', sessionId);
    }
    try {
      const sessionRef = doc(db, 'active_sessions', sessionId);
      const userProfile = get().userProfile;
      await setDoc(sessionRef, {
        sessionId,
        uid: uid || 'guest',
        role: role || 'guest',
        constituency_id: userProfile?.constituency_id || null,
        last_seen: new Date().toISOString()
      });
    } catch (e) {
      console.error("Presence tracking error:", e);
    }
  },

  // Initialize Auth state listener
  subscribeAuth: () => {
    const auth = getAuth();
    
    // Set up presence heartbeat timer
    let presenceInterval;
    if (typeof window !== 'undefined') {
      presenceInterval = setInterval(() => {
        const uid = get().currentUser?.uid || 'guest';
        const role = get().userProfile?.role || 'guest';
        get().trackPresence(uid, role);
      }, 45 * 1000); // update every 45s
    }

    const unsub = onAuthStateChanged(auth, async (user) => {
      set({ isLoading: true });
      if (user) {
        try {
          const userDocRef = doc(db, 'users', user.uid);
          const userSnapshot = await getDoc(userDocRef);
          
          let profile = null;
          if (userSnapshot.exists()) {
            profile = userSnapshot.data();
            
            // Check ECI MLA Registry mapping by email match
            if (user.email) {
              const mlaRegistryQuery = query(collection(db, 'mla_registry'), where('email', '==', user.email));
              const mlaRegistrySnap = await getDocs(mlaRegistryQuery);
              if (!mlaRegistrySnap.empty) {
                const mlaDoc = mlaRegistrySnap.docs[0];
                const constituencyId = mlaDoc.id;
                
                if (profile.role !== 'mla' || profile.constituency_id !== constituencyId) {
                  profile.role = 'mla';
                  profile.constituency_id = constituencyId;
                  profile.displayName = mlaDoc.data().name || profile.displayName;
                  await updateDoc(userDocRef, {
                    role: 'mla',
                    constituency_id: constituencyId,
                    displayName: profile.displayName
                  });
                }
              }
            }
            
            set({ 
              currentUser: user, 
              userProfile: profile,
              isLoading: false 
            });
          } else {
            // ECI MLA Registry check on initial signup/registration auto-sync
            let role = 'citizen';
            let constituency_id = 'DL-VS-37';
            let displayName = user.displayName || 'Citizen';
            
            if (user.email) {
              const mlaRegistryQuery = query(collection(db, 'mla_registry'), where('email', '==', user.email));
              const mlaRegistrySnap = await getDocs(mlaRegistryQuery);
              if (!mlaRegistrySnap.empty) {
                const mlaDoc = mlaRegistrySnap.docs[0];
                role = 'mla';
                constituency_id = mlaDoc.id;
                displayName = mlaDoc.data().name || displayName;
              }
            }

            profile = {
              uid: user.uid,
              email: user.email || '',
              displayName,
              role,
              constituency_id,
              reputation: 85,
              created_at: new Date().toISOString()
            };
            
            await setDoc(userDocRef, profile);
            
            set({ 
              currentUser: user, 
              userProfile: profile,
              isLoading: false 
            });
          }
          get().trackPresence(user.uid, profile.role);
        } catch (err) {
          console.error("Error fetching user profile in auth listener:", err);
          set({ currentUser: user, userProfile: null, isLoading: false });
          get().trackPresence(user.uid, 'guest');
        }
      } else {
        set({ currentUser: null, userProfile: null, isLoading: false });
        get().trackPresence('guest', 'guest');
      }
    });

    return () => {
      unsub();
      if (presenceInterval) clearInterval(presenceInterval);
    };
  },

  // Citizen sign-up
  signUp: async (email, password, displayName, constituencyId = 'DL-VS-37') => {
    set({ isLoading: true });
    const auth = getAuth();
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      
      const newProfile = {
        uid: user.uid,
        email,
        displayName,
        role: 'citizen',
        constituency_id: constituencyId,
        reputation: 85,
        created_at: new Date().toISOString()
      };

      // Write profile to Firestore
      await setDoc(doc(db, 'users', user.uid), newProfile);
      set({ currentUser: user, userProfile: newProfile, isLoading: false });
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      console.error("Auth signUp error:", error);
      return { success: false, error: error.message };
    }
  },

  // Citizen Email/Password sign-in
  signIn: async (email, password) => {
    set({ isLoading: true });
    const auth = getAuth();
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      // onAuthStateChanged handles profile fetching automatically
      return { success: true, user: userCredential.user };
    } catch (error) {
      set({ isLoading: false });
      console.error("Auth signIn error:", error);
      return { success: false, error: error.message };
    }
  },

  // Initializing reCAPTCHA for Phone Authentication
  setupRecaptcha: (containerId) => {
    if (typeof window === 'undefined') return;
    const auth = getAuth();
    try {
      // Clear existing if any to avoid re-renders clashes
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
      }
      
      const verifier = new RecaptchaVerifier(auth, containerId, {
        size: 'invisible',
        callback: (response) => {
          // reCAPTCHA solved, direct sign-in logic proceeds
        },
        'expired-callback': () => {
          console.warn("reCAPTCHA expired. Please request OTP again.");
        }
      });
      set({ recaptchaVerifier: verifier });
      window.recaptchaVerifier = verifier;
      return verifier;
    } catch (error) {
      console.error("Error setting up reCAPTCHA verifier:", error);
    }
  },

  // Send OTP SMS to Phone Number (Dynamically resolved from ECI MLA Registry)
  signInWithPhone: async (phoneNumber) => {
    set({ isLoading: true });
    const auth = getAuth();
    let verifier = get().recaptchaVerifier;
    
    if (!verifier) {
      verifier = get().setupRecaptcha('recaptcha-container');
    }

    try {
      const confirmation = await signInWithPhoneNumber(auth, phoneNumber, verifier);
      set({ confirmationResult: confirmation, isLoading: false });
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      console.error("Phone Auth sign-in error:", error);
      return { success: false, error: error.message };
    }
  },

  // Manual MLA login with verification code
  loginMlaManually: async (eciCode, providedCode) => {
    set({ isLoading: true });
    try {
      let mlaData;
      const snap = await getDoc(doc(db, 'mla_registry', eciCode));
      if (snap.exists()) {
        mlaData = snap.data();
      } else {
        // Fallback for unconfigured MLAs to demo testing
        const constSnap = await getDoc(doc(db, 'constituencies', eciCode));
        if (!constSnap.exists()) {
          set({ isLoading: false });
          return { success: false, error: "MLA Profile not found in registry." };
        }
        const cData = constSnap.data();
        mlaData = {
          name: cData.mla_name || 'MLA Representative',
          phone: cData.mla_phone_demo || '',
          email: '',
          password: '112233', // Default test PIN for unconfigured MLAs
          photo: cData.mla_photo_url || ''
        };
      }
      if (mlaData.password !== providedCode) {
        set({ isLoading: false });
        return { success: false, error: "Invalid verification code." };
      }

      const auth = getAuth();
      let user = auth.currentUser;
      if (!user) {
        const dummyEmail = `mla_${eciCode.toLowerCase()}@jansampark.org`;
        const dummyPassword = providedCode + "MLA123!";
        try {
          const userCredential = await signInWithEmailAndPassword(auth, dummyEmail, dummyPassword);
          user = userCredential.user;
        } catch (e) {
          const userCredential = await createUserWithEmailAndPassword(auth, dummyEmail, dummyPassword);
          user = userCredential.user;
        }
      }

      const userDocRef = doc(db, 'users', user.uid);
      const profile = {
        uid: user.uid,
        phone: mlaData.phone || '',
        email: mlaData.email || `mla_${eciCode.toLowerCase()}@jansampark.org`,
        displayName: mlaData.name || 'MLA Representative',
        avatar: mlaData.photo || '',
        role: 'mla',
        constituency_id: eciCode,
        reputation: 250,
        created_at: new Date().toISOString()
      };

      await setDoc(userDocRef, profile);
      set({ currentUser: user, userProfile: profile, isLoading: false });
      return { success: true, role: 'mla', constituency_id: eciCode };
    } catch (error) {
      set({ isLoading: false });
      return { success: false, error: error.message };
    }
  },

  // Verify 6-digit OTP passcode
  verifyOtp: async (code, role = 'citizen') => {
    set({ isLoading: true });
    const confirmation = get().confirmationResult;
    if (!confirmation) {
      set({ isLoading: false });
      return { success: false, error: "Verification confirmation result not found. Please request OTP again." };
    }

    try {
      const result = await confirmation.confirm(code);
      const user = result.user;

      const cleanPhone = user.phoneNumber ? user.phoneNumber.replace(/\s+/g, '') : '';
      const tenDigitPhone = cleanPhone.slice(-10);

      // Now query mla_registry to check which constituency has this phone number registered
      const q = query(collection(db, 'mla_registry'));
      const snap = await getDocs(q);
      let matchedMla = null;
      let matchedEciCode = null;

      snap.forEach(d => {
        const data = d.data();
        const mlaPhone = data.phone || data.mla_phone_demo || '';
        const cleanMlaPhone = mlaPhone.replace(/\s+/g, '').slice(-10);
        if (cleanMlaPhone && cleanMlaPhone === tenDigitPhone) {
          matchedMla = data;
          matchedEciCode = d.id;
        }
      });

      // Fallback check in constituencies list
      if (!matchedMla) {
        const constSnap = await getDocs(collection(db, 'constituencies'));
        constSnap.forEach(d => {
          const data = d.data();
          const mlaPhone = data.mla_phone_demo || '';
          const cleanMlaPhone = mlaPhone.replace(/\s+/g, '').slice(-10);
          if (cleanMlaPhone && cleanMlaPhone === tenDigitPhone) {
            matchedMla = {
              name: data.mla_name,
              party: data.mla_party,
              photo: data.mla_photo_url || ''
            };
            matchedEciCode = d.id;
          }
        });
      }

      if (role === 'mla' || matchedMla) {
        if (!matchedMla) {
          set({ isLoading: false });
          return { success: false, error: `This phone number (${cleanPhone}) is not registered to any MLA constituency in the database. Please map it in the Admin panel.` };
        }

        const userDocRef = doc(db, 'users', user.uid);
        const profile = {
          uid: user.uid,
          phone: user.phoneNumber || '',
          email: user.email || `mla_${matchedEciCode.toLowerCase()}@jansampark.org`,
          displayName: matchedMla.name || 'MLA Representative',
          role: 'mla',
          constituency_id: matchedEciCode,
          reputation: 250,
          created_at: new Date().toISOString()
        };

        await setDoc(userDocRef, profile);
        set({ currentUser: user, userProfile: profile, isLoading: false });
        return { success: true, user, role: 'mla', constituency_id: matchedEciCode };
      }

      // For standard citizen phone login
      const userDocRef = doc(db, 'users', user.uid);
      const snapUser = await getDoc(userDocRef);
      let profile = snapUser.exists() ? snapUser.data() : null;

      if (!profile) {
        profile = {
          uid: user.uid,
          phone: user.phoneNumber || '',
          email: user.email || `citizen@jansampark.org`,
          displayName: 'Citizen Participant',
          role: 'citizen',
          constituency_id: 'DL-VS-37', // Default Palam
          reputation: 85,
          created_at: new Date().toISOString()
        };
        await setDoc(userDocRef, profile);
      }

      set({ currentUser: user, userProfile: profile, isLoading: false });
      return { success: true, user, role: profile.role };

    } catch (error) {
      set({ isLoading: false });
      console.error("OTP verification error:", error);
      return { success: false, error: error.message };
    }
  },

  // Sign out
  signOut: async () => {
    set({ isLoading: true });
    const auth = getAuth();
    try {
      await firebaseSignOut(auth);
      set({ currentUser: null, userProfile: null, isLoading: false });
      return { success: true };
    } catch (error) {
      set({ isLoading: false });
      console.error("Auth signOut error:", error);
      return { success: false, error: error.message };
    }
  },

  // Update profile avatar image url or base64 data
  updateProfileAvatar: async (avatarData) => {
    const profile = get().userProfile;
    const user = get().currentUser;
    if (!profile || !user) return { success: false, error: "No profile active." };
    
    try {
      const docRef = doc(db, 'users', user.uid);
      const updatedProfile = { ...profile, avatar: avatarData };
      await setDoc(docRef, updatedProfile);
      set({ userProfile: updatedProfile });
      return { success: true };
    } catch (e) {
      console.error("Failed to update profile avatar:", e);
      return { success: false, error: e.message };
    }
  }
}));
