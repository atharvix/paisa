import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

interface NotificationCtx {
  unread: number;
  refresh: () => Promise<void>;
  setUnread: (n: number) => void;
}

const Ctx = createContext<NotificationCtx>({ unread: 0, refresh: async () => {}, setUnread: () => {} });

/** Polls the unread badge every 30s (and on tab focus) while signed in. */
export const NotificationProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [unread, setUnread] = useState(0);

  const refresh = useCallback(async () => {
    if (!localStorage.getItem('token')) { setUnread(0); return; }
    const res = await api.unreadCount();
    if (res.success && res.data) setUnread(res.data.unreadCount);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) { setUnread(0); return; }
    refresh();
    const t = setInterval(refresh, 30000);
    const onFocus = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onFocus);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', onFocus); };
  }, [isAuthenticated, refresh]);

  return <Ctx.Provider value={{ unread, refresh, setUnread }}>{children}</Ctx.Provider>;
};

export const useNotifications = () => useContext(Ctx);
