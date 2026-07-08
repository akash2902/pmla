import { create } from 'zustand';
import { db } from '@/lib/firebase/client';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { isPointInBoundingBox } from '../utils/geo-containment';

export const useConstituency = create((set, get) => ({
  activeConstituency: null, // Active constituency object
  allConstituencies: [],     // All active constituencies
  isLoading: false,
  error: null,

  // Load active constituencies from Firestore
  loadConstituencies: async () => {
    set({ isLoading: true, error: null });
    try {
      const q = query(collection(db, 'constituencies'), where('active', '==', true));
      const querySnapshot = await getDocs(q);
      const list = [];
      querySnapshot.forEach((doc) => {
        list.push({ eci_code: doc.id, ...doc.data() });
      });
      
      set({ allConstituencies: list, isLoading: false });

      // Client-side localstorage load
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('jan_sampark_constituency_code');
        if (saved) {
          const found = list.find(c => c.eci_code === saved);
          if (found) {
            set({ activeConstituency: found });
          }
        }
      }
      return list;
    } catch (e) {
      console.error('Error loading constituencies:', e);
      set({ error: e.message, isLoading: false });
      return [];
    }
  },

  // Set selected constituency manually
  setConstituency: async (constituency) => {
    if (constituency) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('jan_sampark_constituency_code', constituency.eci_code);
      }
      set({ activeConstituency: constituency });

      // Sync active constituency to logged-in user profile in Firestore
      try {
        const { getAuth } = await import('firebase/auth');
        const auth = getAuth();
        const user = auth.currentUser;
        if (user) {
          const { doc, updateDoc } = await import('firebase/firestore');
          await updateDoc(doc(db, 'users', user.uid), {
            constituency_id: constituency.eci_code
          });

          const { useAuthStore } = await import('@/store/useAuthStore');
          const profile = useAuthStore.getState().userProfile;
          if (profile) {
            useAuthStore.setState({
              userProfile: {
                ...profile,
                constituency_id: constituency.eci_code
              }
            });
          }
        }
      } catch (err) {
        console.error("Failed to sync constituency selection to user doc:", err);
      }
    }
  },

  // Detect constituency from GPS coordinates
  detectFromGPS: async (lat, lng) => {
    const list = get().allConstituencies.length > 0 
      ? get().allConstituencies 
      : await get().loadConstituencies();

    const matched = list.find(c => isPointInBoundingBox(lat, lng, c.geo_bounds));
    if (matched) {
      get().setConstituency(matched);
      return matched;
    }
    return null;
  }
}));
export default useConstituency;
