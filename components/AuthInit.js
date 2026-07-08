'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/useAuthStore';

export default function AuthInit() {
  const subscribeAuth = useAuthStore(state => state.subscribeAuth);

  useEffect(() => {
    const unsub = subscribeAuth();
    return () => {
      if (unsub) unsub();
    };
  }, [subscribeAuth]);

  return null;
}
