import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Ticket, Clock, Check, X, Megaphone, CalendarPlus, ShieldAlert, UserPlus, AlarmClock, Settings2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useNotifications } from '../context/NotificationContext';
import type { AppNotification, NotificationType } from '../types';
import { TabHeader } from '../components/TabBar';
import { Empty, Spinner, useToast } from '../components/ui';
import { relTime } from '../lib/kaigi';

const ICON: Record<NotificationType, { icon: React.ReactNode; bg: string; fg: string }> = {
  REGISTRATION_CONFIRMED: { icon: <Ticket size={18} />, bg: '#E7F6EC', fg: '#157A3B' },
  TICKET_PURCHASED: { icon: <Ticket size={18} />, bg: '#E7F6EC', fg: '#157A3B' },
  REGISTRATION_APPROVED: { icon: <Check size={18} />, bg: '#E7F6EC', fg: '#157A3B' },
  REGISTRATION_PENDING: { icon: <Clock size={18} />, bg: '#FFF3E0', fg: '#9A5B00' },
  REGISTRATION_DECLINED: { icon: <X size={18} />, bg: '#F4F5F6', fg: '#131517' },
  REGISTRATION_REQUEST: { icon: <UserPlus size={18} />, bg: '#EAF1FF', fg: '#2357C6' },
  EVENT_REMINDER: { icon: <AlarmClock size={18} />, bg: '#FFF5D1', fg: '#7A5A00' },
  EVENT_UPDATE: { icon: <Megaphone size={18} />, bg: '#FFEADB', fg: '#8A3A0E' },
  HOST_ANNOUNCEMENT: { icon: <Megaphone size={18} />, bg: '#ECE7FF', fg: '#4B2FC2' },
  HOST_NEW_EVENT: { icon: <CalendarPlus size={18} />, bg: '#E3EEFF', fg: '#2357C6' },
  ESCROW_STATUS: { icon: <ShieldAlert size={18} />, bg: '#FDE6EE', fg: '#9B1C46' }
};

const bucket = (iso: string) => {
  const d = (Date.now() - new Date(iso).getTime()) / 86400_000;
  return d < 1 ? 'Today' : d < 7 ? 'This week' : 'Earlier';
};

export const NotificationsPage: React.FC = () => {
  const { isAuthenticated, user } = useAuth();
  const { setUnread } = useNotifications();
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  useEffect(() => {
    if (!isAuthenticated) { setLoading(false); return; }
    api.notifications(100).then((r) => {
      if (r.success && r.data) { setItems(r.data.items); setUnreadCount(r.data.unreadCount); setUnread(r.data.unreadCount); }
    }).finally(() => setLoading(false));
  }, [isAuthenticated, setUnread]);

  const readAll = async () => {
    const r = await api.markAllRead();
    if (r.success) {
      setItems((xs) => xs.map((x) => ({ ...x, read: true })));
      setUnreadCount(0);
      setUnread(0);
      toast('All caught up');
    } else toast(r.message || 'Could not mark as read', true);
  };

  const openItem = async (n: AppNotification) => {
    if (!n.read) {
      api.markRead(n.id);
      setItems((xs) => xs.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      const left = Math.max(0, unreadCount - 1);
      setUnreadCount(left);
      setUnread(left);
    }
    if (n.type === 'REGISTRATION_REQUEST' && (user?.role === 'ROLE_HOST' || user?.role === 'ROLE_ADMIN')) navigate(`/host/events?event=${n.eventId}&tab=guests`);
    else if (n.ticketId && n.type !== 'REGISTRATION_DECLINED') navigate(`/tickets/${n.ticketId}`);
    else if (n.eventId) navigate(`/events/${n.eventId}`);
    else if (n.actorUserId && n.type === 'HOST_ANNOUNCEMENT') navigate(`/hosts/${n.actorUserId}`);
  };

  const shown = filter === 'unread' ? items.filter((x) => !x.read) : items;
  const groups = useMemo(() => {
    const out: { label: string; items: AppNotification[] }[] = [];
    shown.forEach((n) => {
      const b = bucket(n.createdAt);
      const g = out.find((x) => x.label === b);
      if (g) g.items.push(n); else out.push({ label: b, items: [n] });
    });
    return out;
  }, [shown]);

  if (!isAuthenticated) {
    return (
      <>
        <TabHeader title={<span className="t-title">Notifications</span>} />
        <Empty icon={<Bell size={26} />} title="Sign in for updates" body="Approvals, reminders, host announcements and escrow updates show up here."
               action={<Link to="/login" className="btn dark auto tap">Sign in</Link>} />
      </>
    );
  }

  return (
    <>
      <TabHeader title={<span className="t-title">Notifications</span>}
                 right={unreadCount > 0 ? <button type="button" className="btn light sm tap" onClick={readAll}><CheckCheck size={16} />Read all</button> : undefined} />
      <div className="max-w-3xl mx-auto md:pt-4">
        <div className="flex items-center justify-between gap-2 px-4 md:px-8">
          <div className="flex gap-2">
            <button type="button" className={`chip tap ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')} aria-pressed={filter === 'all'}>All</button>
            <button type="button" className={`chip tap ${filter === 'unread' ? 'on' : ''}`} onClick={() => setFilter('unread')} aria-pressed={filter === 'unread'}>Unread{unreadCount ? ` · ${unreadCount}` : ''}</button>
          </div>
          <Link to="/profile#notifications" className="mini-btn" aria-label="Notification settings"><Settings2 size={19} /></Link>
        </div>

        {loading ? <Spinner /> : groups.length === 0 ? (
          <Empty icon={<Bell size={26} />} title={filter === 'unread' ? 'No unread notifications' : 'Nothing yet'}
                 body="Follow hosts and register for events to get approvals, reminders and announcements." />
        ) : groups.map((g) => (
          <section key={g.label} className="sec" style={{ paddingTop: 20 }}>
            <div className="sec-t"><span>{g.label}</span></div>
            <ul className="stg">
              {g.items.map((n) => {
                const meta = ICON[n.type] || ICON.EVENT_UPDATE;
                return (
                  <li key={n.id}>
                    <button type="button" className="row tap" onClick={() => openItem(n)} style={{ alignItems: 'flex-start', paddingTop: 12, paddingBottom: 12 }}>
                      <span className="set-i" style={{ width: 40, height: 40, borderRadius: 12, background: meta.bg, color: meta.fg }} aria-hidden="true">{meta.icon}</span>
                      <span className="flex-1 min-w-0">
                        <span className="block" style={{ fontWeight: n.read ? 500 : 650 }}>{n.title}</span>
                        <span className="t-sm muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{n.body}</span>
                      </span>
                      <span className="flex flex-col items-end gap-2 flex-none">
                        <span className="t-xs muted">{relTime(n.createdAt)}</span>
                        {!n.read && <span aria-label="Unread" style={{ width: 8, height: 8, borderRadius: 4, background: '#2B7FFF' }} />}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
};
