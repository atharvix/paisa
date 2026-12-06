import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Ticket as TicketIcon, LayoutGrid, Plus, ShieldCheck, Scale, BookOpen, SlidersHorizontal, User as UserIcon, ChevronRight, BadgeCheck, Mail, Bell, Globe } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { HostSummary, NotificationPrefs, Ticket } from '../types';
import { TabHeader } from '../components/TabBar';
import { Avatar, Empty, Switch, TicketBadge, useToast } from '../components/ui';
import { TicketSheet } from '../components/TicketSheet';
import { shortDate } from '../lib/kaigi';

const PREF_ROWS: { key: keyof NotificationPrefs; label: string; sub: string }[] = [
  { key: 'remindersEnabled', label: 'Event reminders', sub: '24 hours and 1 hour before' },
  { key: 'approvalsEnabled', label: 'Approvals', sub: 'When a host accepts or declines' },
  { key: 'hostUpdatesEnabled', label: 'Host updates', sub: 'Announcements and event changes' },
  { key: 'newEventsEnabled', label: 'New events', sub: 'From hosts you follow' },
  { key: 'escrowUpdatesEnabled', label: 'Escrow updates', sub: 'Freezes, refunds and payouts' }
];
const CHANNEL_ROWS: { key: keyof NotificationPrefs; label: string; icon: React.ReactNode }[] = [
  { key: 'inAppEnabled', label: 'In-app', icon: <Bell size={17} /> },
  { key: 'emailEnabled', label: 'Email', icon: <Mail size={17} /> }
];

const ROLE_LABEL = { ROLE_ATTENDEE: 'Attendee', ROLE_HOST: 'Host', ROLE_ADMIN: 'Admin' } as const;

export const ProfilePage: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const { hash } = useLocation();
  const toast = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [following, setFollowing] = useState<HostSummary[]>([]);
  const [prefs, setPrefs] = useState<NotificationPrefs | null>(null);
  const [open, setOpen] = useState<Ticket | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    api.getMyTickets().then((r) => r.success && r.data && setTickets(r.data));
    api.following().then((r) => r.success && r.data && setFollowing(r.data));
    api.getPrefs().then((r) => r.success && r.data && setPrefs(r.data));
  }, [isAuthenticated]);

  useEffect(() => {
    if (hash === '#notifications' && prefs) document.getElementById('notifications')?.scrollIntoView({ behavior: 'smooth' });
  }, [hash, prefs]);

  const setPref = async (key: keyof NotificationPrefs, value: boolean) => {
    if (!prefs) return;
    const prev = prefs;
    setPrefs({ ...prefs, [key]: value });
    const r = await api.updatePrefs({ [key]: value });
    if (r.success && r.data) setPrefs(r.data);
    else { setPrefs(prev); toast(r.message || 'Could not save', true); }
  };

  const unfollow = async (h: HostSummary) => {
    const r = await api.unfollow(h.hostId);
    if (r.success) { setFollowing((xs) => xs.filter((x) => x.hostId !== h.hostId)); toast(`Unfollowed ${h.name}`); }
  };

  if (!isAuthenticated || !user) {
    return (
      <>
        <TabHeader title={<span className="t-title">Profile</span>} />
        <Empty icon={<UserIcon size={26} />} title="You’re not signed in" body="Sign in to see your tickets, the hosts you follow and your notification settings."
               action={<div className="flex gap-2"><Link to="/login" className="btn dark auto tap">Sign in</Link><Link to="/register" className="btn light auto tap">Create account</Link></div>} />
      </>
    );
  }

  const now = Date.now();
  const upcoming = tickets.filter((t) => new Date(t.endTime).getTime() >= now && t.status !== 'DECLINED' && t.status !== 'AUTO_REFUNDED');
  const isHost = user.role === 'ROLE_HOST' || user.role === 'ROLE_ADMIN';

  return (
    <>
      <TabHeader title={<span className="t-title">Profile</span>} />

      <div className="px-4 md:px-8 pt-2 md:pt-6 grid grid-cols-1 lg:grid-cols-[360px_1fr] gap-6 lg:gap-8 items-start">
        <div className="flex flex-col gap-6 lg:sticky lg:top-24">
          <section>
            <div className="card p-4 flex items-center gap-4">
              <Avatar name={user.fullName} colorIndex={user.id} size={60} />
              <div className="min-w-0 flex-1">
                <span className="t-h ell">{user.fullName}</span>
                <span className="t-sm muted ell">{user.email}</span>
                <span className="badge past mt-1">{ROLE_LABEL[user.role]}</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 mt-3">
              <div className="stat"><div className="stat-v">{upcoming.length}</div><div className="stat-l">Upcoming</div></div>
              <div className="stat"><div className="stat-v">{tickets.filter((t) => t.status === 'CHECKED_IN' || t.status === 'SETTLED_RELEASED').length}</div><div className="stat-l">Attended</div></div>
              <div className="stat"><div className="stat-v">{following.length}</div><div className="stat-l">Following</div></div>
            </div>
          </section>

          {isHost && (
            <section>
              <div className="sec-t"><span>Hosting</span></div>
              <div className="box set-box mt-3">
                <Link to="/host/events" className="set-r tap"><span className="set-i"><LayoutGrid size={17} /></span><span className="set-l">Host studio</span><ChevronRight size={18} className="muted" /></Link>
                <Link to="/host/create-event" className="set-r tap"><span className="set-i"><Plus size={17} /></span><span className="set-l">Create event</span><ChevronRight size={18} className="muted" /></Link>
                <Link to="/host/kyc" className="set-r tap"><span className="set-i"><ShieldCheck size={17} /></span><span className="set-l">KYC & payouts</span><ChevronRight size={18} className="muted" /></Link>
                <Link to={`/hosts/${user.id}`} className="set-r tap"><span className="set-i"><Globe size={17} /></span><span className="set-l">My public page</span><ChevronRight size={18} className="muted" /></Link>
              </div>
            </section>
          )}

          {user.role === 'ROLE_ADMIN' && (
            <section>
              <div className="sec-t"><span>Compliance</span></div>
              <div className="box set-box mt-3">
                <Link to="/admin" className="set-r tap"><span className="set-i"><ShieldCheck size={17} /></span><span className="set-l">KYC & event queues</span><ChevronRight size={18} className="muted" /></Link>
                <Link to="/admin/disputes" className="set-r tap"><span className="set-i"><Scale size={17} /></span><span className="set-l">Venue disputes</span><ChevronRight size={18} className="muted" /></Link>
                <Link to="/admin/ledger" className="set-r tap"><span className="set-i"><BookOpen size={17} /></span><span className="set-l">Audit ledger</span><ChevronRight size={18} className="muted" /></Link>
                <Link to="/admin/settings" className="set-r tap"><span className="set-i"><SlidersHorizontal size={17} /></span><span className="set-l">Platform settings</span><ChevronRight size={18} className="muted" /></Link>
              </div>
            </section>
          )}

          <section className="hidden lg:block">
            <div className="box set-box">
              <button type="button" className="set-r danger tap" onClick={() => { logout(); navigate('/'); }}>
                <span className="set-i"><LogOut size={17} /></span><span className="set-l">Log out</span>
              </button>
            </div>
            <p className="t-xs muted mt-4">veritix · escrow-protected events</p>
          </section>
        </div>

        <div className="flex flex-col gap-7 min-w-0">
          <section>
            <div className="sec-t"><span>Your tickets</span><span className="t-xs">{tickets.length}</span></div>
            {tickets.length === 0 ? (
              <p className="t-sm muted pt-4">No tickets yet. <Link to="/discover" className="tlink">Discover events</Link></p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                {tickets.slice().sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime()).slice(0, 8).map((t) => (
                  <button key={t.id} type="button" className="row tap" onClick={() => setOpen(t)}>
                    <span className="set-i" style={{ width: 40, height: 40, borderRadius: 10 }}><TicketIcon size={18} /></span>
                    <span className="flex-1 min-w-0"><span className="block ell" style={{ fontWeight: 600 }}>{t.eventTitle}</span><span className="t-sm muted ell">{shortDate(t.startTime)} · {t.tierName}</span></span>
                    <TicketBadge status={t.status} />
                  </button>
                ))}
              </div>
            )}
          </section>

          <section>
            <div className="sec-t"><span>Following</span><Link to="/discover" className="t-sm tlink">Find hosts</Link></div>
            {following.length === 0 ? <p className="t-sm muted pt-4">Follow hosts to get notified when they publish new events.</p> : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">
                {following.map((h) => (
                  <div key={h.hostId} className="row">
                    <Link to={`/hosts/${h.hostId}`} className="flex items-center gap-3 flex-1 min-w-0 tap">
                      <Avatar initials={h.initials} colorIndex={h.colorIndex} size={40} square />
                      <span className="min-w-0">
                        <span className="flex items-center gap-1" style={{ fontWeight: 600 }}><span className="ell">{h.name}</span>{h.verified && <BadgeCheck size={14} color="#2B7FFF" />}</span>
                        <span className="t-sm muted">{h.upcomingCount} upcoming</span>
                      </span>
                    </Link>
                    <button type="button" className="btn light sm tap" onClick={() => unfollow(h)}>Following</button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section id="notifications">
            <div className="sec-t"><span>Notifications</span></div>
            {prefs && (
              <>
                <div className="box set-box mt-3">
                  {PREF_ROWS.map((r) => (
                    <div key={r.key} className="set-r">
                      <span className="set-l"><span className="block">{r.label}</span><span className="t-sm muted">{r.sub}</span></span>
                      <Switch checked={!!prefs[r.key]} onChange={(v) => setPref(r.key, v)} label={r.label} />
                    </div>
                  ))}
                </div>
                <p className="ce-sec">Channels</p>
                <div className="box set-box">
                  {CHANNEL_ROWS.map((r) => (
                    <div key={r.key} className="set-r">
                      <span className="set-i">{r.icon}</span>
                      <span className="set-l">{r.label}</span>
                      <Switch checked={!!prefs[r.key]} onChange={(v) => setPref(r.key, v)} label={`${r.label} notifications`} />
                    </div>
                  ))}
                </div>
                <p className="t-xs muted mt-2">Ticket and RSVP confirmations aren’t affected by the topic switches above; they still follow your channel choices.</p>
              </>
            )}
          </section>

          <section className="lg:hidden">
            <div className="box set-box">
              <button type="button" className="set-r danger tap" onClick={() => { logout(); navigate('/'); }}>
                <span className="set-i"><LogOut size={17} /></span><span className="set-l">Log out</span>
              </button>
            </div>
            <p className="t-xs muted text-center mt-6">veritix · escrow-protected events</p>
          </section>
        </div>
      </div>

      <TicketSheet ticket={open} open={!!open} onClose={() => setOpen(null)} />
    </>
  );
};
