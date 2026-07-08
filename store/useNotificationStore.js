import { create } from 'zustand';
import { db } from '@/lib/firebase/client';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  limit, 
  onSnapshot, 
  addDoc 
} from 'firebase/firestore';

export const useNotificationStore = create((set, get) => ({
  notifications: [],
  unsubscribeNotifications: null,

  // Listen to Firestore notifications for the active constituency in real-time
  subscribeNotifications: (constituencyId) => {
    if (!constituencyId) return;

    // Clean up existing listener if any
    const existingUnsub = get().unsubscribeNotifications;
    if (existingUnsub) {
      existingUnsub();
    }

    const q = query(
      collection(db, 'notifications'),
      where('constituency_id', '==', constituencyId),
      orderBy('created_at', 'desc'),
      limit(25)
    );

    const unsub = onSnapshot(q, (snapshot) => {
      const list = [];
      const readIds = getReadNotificationIds();

      snapshot.forEach((doc) => {
        const data = doc.data();
        list.push({
          id: doc.id,
          text: data.text,
          type: data.type || 'alert',
          time: formatRelativeTime(data.created_at),
          read: readIds.includes(doc.id),
          created_at: data.created_at
        });
      });

      set({ notifications: list });
    }, (error) => {
      console.error("Firestore notifications subscription failed:", error);
    });

    set({ unsubscribeNotifications: unsub });
  },

  // Mark all current notifications as read locally (on this device)
  markNotificationsAsRead: () => {
    const current = get().notifications;
    if (current.length === 0) return;

    const readIds = getReadNotificationIds();
    const updatedReadIds = Array.from(new Set([...readIds, ...current.map(n => n.id)]));
    
    if (typeof window !== 'undefined') {
      localStorage.setItem('jan_sampark_read_notification_ids', JSON.stringify(updatedReadIds));
    }

    set({
      notifications: current.map(n => ({ ...n, read: true }))
    });
  }
}));

// Local storage helper to get read notifications
function getReadNotificationIds() {
  if (typeof window === 'undefined') return [];
  const raw = localStorage.getItem('jan_sampark_read_notification_ids');
  return raw ? JSON.parse(raw) : [];
}

// Push helper to write notification to Firestore
export async function pushNotification(constituencyId, text, type) {
  try {
    await addDoc(collection(db, 'notifications'), {
      constituency_id: constituencyId,
      text,
      type,
      created_at: new Date().toISOString()
    });
  } catch (e) {
    console.error("Failed to write notification to Firestore:", e);
  }
}

// Relative time formatting helper
function formatRelativeTime(isoString) {
  if (!isoString) return 'Just now';
  const now = new Date();
  const date = new Date(isoString);
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  
  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
