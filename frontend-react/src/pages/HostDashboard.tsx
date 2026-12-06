import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, RefreshCw, CalendarX, Check, X, Users, Megaphone, Clock, ExternalLink, ChevronDown } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { EscrowBreakdown, EventDetail, HostPage, HostRegistrationRow, HostRegistrations } from '../types';
import { StudioLayout } from '../components/Studio';
import { Alert, Avatar, Empty, EscrowBadge, Poster, Spinner, TicketBadge, useToast } from '../components/ui';
import { dateTime, inr, relTime, shortDate } from '../lib/kaigi';

type Tab = 'overview' | 'guests' | 'page';

const Countdown: React.FC<{ target: string }> = ({ target }) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const diff = new Date(target).getTime() - now;
  if (diff <= 0) return <span className="t-h">Release window open</span>;
  const h = Math.floor(diff / 3600_000), m = Math.floor((diff % 3600_000) / 60_000), s = Math.floor((diff % 60_000) / 1000);
  return <span className="t-h t-mono" style={{ fontVariantNumeric: 'tabular-nums' }}>{h}h {String(m).padStart(2, '0')}m {String(s).padStart(2, '0')}s</span>;
};

const STATUS_BADGE: Record<string, string> = {
  VERIFIED_LIVE: 'going', PENDING_VERIFICATION: 'pending', FROZEN_DISPUTE: 'danger', CANCELED: 'past', DRAFT: 'past', COMPLETED: 'past', RELEASED_SETTLED: 'past'
};

const answerText = (v: unknown) => Array.isArray(v) ? v.join(', ') : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v ?? '');

const RegistrationRow: React.FC<{ r: HostRegistrationRow; onDecide?: (approve: boolean) => void; busy?: boolean }> = ({ r, onDecide, busy }) => {
  const [open, setOpen] = useState(false);
  const answers = (r.answers || []).filter((a) => a.value !== null && a.value !== '' && !(Array.isArray(a.value) && !a.value.length));
  return (
    <div style={{ borderBottom: '1px solid var(--line)' }}>
      <div className="row" style={{ borderBottom: 0 }}>
        <Avatar name={r.attendeeName} colorIndex={r.userId} size={40} />
        <span className="flex-1 min-w-0">
          <span className="block ell" style={{ fontWeight: 600 }}>{r.attendeeName || 'Guest'}</span>
          <span className="t-sm muted ell">{r.attendeeEmail} · {r.tierName}{Number(r.price) > 0 ? ` · ${inr(r.price)}` : ''} · {relTime(r.createdAt)}</span>
        </span>
        {answers.length > 0 && (
          <button type="button" className="mini-btn" onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-label="Show answers">
            <ChevronDown size={18} style={{ transform: open ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />
          </button>
        )}
        {onDecide ? (
          <span className="flex gap-2 flex-none">
            <button type="button" className="btn light sm tap" disabled={busy} onClick={() => onDecide(false)} aria-label={`Decline ${r.attendeeName}`}><X size={16} />Decline</button>
            <button type="button" className="btn dark sm tap" disabled={busy} onClick={() => onDecide(true)} aria-label={`Approve ${r.attendeeName}`}><Check size={16} />Approve</button>
          </span>
        ) : <TicketBadge status={r.status} />}
      </div>
      {open && (
        <dl className="pb-3" style={{ paddingLeft: 52 }}>
          {answers.map((a) => <div key={a.id} className="kv"><dt>{a.label}</dt><dd style={{ textAlign: 'right', maxWidth: '60%', wordBreak: 'break-word' }}>{answerText(a.value)}</dd></div>)}
        </dl>
      )}
    </div>
  );
};

export const HostDashboard: React.FC = () => {
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [events, setEvents] = useState<EventDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [breakdown, setBreakdown] = useState<EscrowBreakdown | null>(null);
  const [regs, setRegs] = useState<HostRegistrations | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [canceling, setCanceling] = useState(false);
  const [me, setMe] = useState<HostPage | null>(null);
  const [profile, setProfile] = useState({ tagline: '', bio: '', avatarUrl: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [ann, setAnn] = useState({ title: '', body: '', eventId: '' });
  const [posting, setPosting] = useState(false);

  const tab = (params.get('tab') as Tab) || 'overview';
  const selectedId = Number(params.get('event')) || events[0]?.id;
  const selected = events.find((e) => e.id === selectedId) || null;
  const setQ = (next: { event?: number; tab?: Tab }) => {
    const p = new URLSearchParams(params);
    if (next.event !== undefined) p.set('event', String(next.event));
    if (next.tab) p.set('tab', next.tab);
    setParams(p, { replace: true });
  };

  const loadEvents = useCallback(() => {
    setLoading(true);
    api.getMyHostEvents()
      .then((r) => (r.success && r.data ? setEvents(r.data) : setError(r.message || 'Could not load events')))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadEvents(); }, [loadEvents]);
  useEffect(() => {
    if (!user) return;
    api.host(user.id).then((r) => {
      if (r.success && r.data) { setMe(r.data); setProfile({ tagline: r.data.tagline || '', bio: r.data.bio || '', avatarUrl: r.data.avatarUrl || '' }); }
    });
  }, [user]);

  const loadRegs = useCallback((id: number) => {
    api.hostRegistrations(id).then((r) => r.success && setRegs(r.data || null));
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    setBreakdown(null);
    setRegs(null);
    api.getEscrowBreakdown(selectedId).then((r) => r.success && setBreakdown(r.data || null));
    loadRegs(selectedId);
  }, [selectedId, loadRegs]);

  const decide = async (row: HostRegistrationRow, approve: boolean) => {
    setBusyId(row.ticketId);
    const r = approve ? await api.approveRegistration(row.ticketId) : await api.declineRegistration(row.ticketId);
    setBusyId(null);
    if (r.success) {
      toast(approve ? `${row.attendeeName} is going. We emailed their ticket` : `Declined ${row.attendeeName}`);
      if (selectedId) loadRegs(selectedId);
      loadEvents();
    } else toast(r.message || 'Could not update registration', true);
  };

  const cancel = async () => {
    if (!selected) return;
    if (!window.confirm(`Cancel “${selected.title}”? Ticket sales stop and every paid guest is refunded in full from escrow. Guests are notified.`)) return;
    setCanceling(true);
    const r = await api.cancelEvent(selected.id);
    setCanceling(false);
    if (r.success) { toast('Event canceled. Refunds are on their way'); loadEvents(); }
    else toast(r.message || 'Could not cancel the event', true);
  };

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    const r = await api.updateHostProfile({ tagline: profile.tagline, bio: profile.bio, avatarUrl: profile.avatarUrl });
    setSavingProfile(false);
    if (r.success && r.data) { setMe(r.data); toast('Host page updated'); } else toast(r.message || 'Could not save', true);
  };

  const postAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setPosting(true);
    const r = await api.announce({ title: ann.title, body: ann.body, eventId: ann.eventId ? Number(ann.eventId) : null });
    setPosting(false);
    if (r.success) { toast('Announcement sent to your followers and guests'); setAnn({ title: '', body: '', eventId: '' }); api.host(user!.id).then((x) => x.success && setMe(x.data || null)); }
    else toast(r.message || 'Could not post', true);
  };

  const pending = (regs?.registrations || []).filter((r) => r.status === 'PENDING_APPROVAL');
  const others = (regs?.registrations || []).filter((r) => r.status !== 'PENDING_APPROVAL');

  return (
    <StudioLayout kind="host" title="Your events" subtitle="Track RSVPs, approve guests, watch escrow and talk to your followers."
      actions={<>
        <button type="button" className="btn light sm tap" onClick={loadEvents} aria-label="Refresh"><RefreshCw size={16} /></button>
        <Link to="/host/create-event" className="btn dark sm tap"><Plus size={16} />New event</Link>
      </>}>
      {error && <Alert className="mb-4">{error}</Alert>}
      {loading ? <Spinner /> : (
        <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
          <aside>
            {events.length === 0 ? (
              <Empty icon={<CalendarX size={26} />} title="No events yet" body="Get KYC verified, then publish your first escrow-protected event."
                     action={<Link to="/host/create-event" className="btn dark auto tap"><Plus size={18} />Create event</Link>} />
            ) : (
              <div className="flex flex-col gap-2">
                {events.map((e) => (
                  <button key={e.id} type="button" onClick={() => setQ({ event: e.id })}
                          className={`box tap text-left ${e.id === selectedId ? 'sel' : ''}`} style={{ padding: 12 }}>
                    <span className="flex gap-3 items-center">
                      <Poster title={e.title} coverIndex={e.coverIndex} template={e.coverTemplate} showText={false} style={{ width: 52, height: 52, borderRadius: 10, flex: 'none' }} />
                      <span className="min-w-0 flex-1">
                        <span className="block ell" style={{ fontWeight: 600 }}>{e.title}</span>
                        <span className="t-xs muted ell">{shortDate(e.startTime)} · {e.goingCount ?? e.totalTicketsSold} going{(e.pendingCount ?? 0) > 0 ? ` · ${e.pendingCount} pending` : ''}</span>
                        <span className={`badge ${STATUS_BADGE[e.status] || 'past'} mt-1`}>{e.status.replace(/_/g, ' ').toLowerCase()}</span>
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </aside>

          <section className="min-w-0">
            <div className="seg-tabs flex gap-2 mb-4" role="tablist">
              {([['overview', 'Overview'], ['guests', `Guests${(selected?.pendingCount ?? 0) > 0 ? ` · ${selected?.pendingCount}` : ''}`], ['page', 'Host page']] as [Tab, string][]).map(([id, label]) => (
                <button key={id} type="button" role="tab" aria-selected={tab === id} className={`chip tap ${tab === id ? 'on' : ''}`} onClick={() => setQ({ tab: id })}>{label}</button>
              ))}
            </div>

            {tab === 'overview' && (selected ? (
              <div className="flex flex-col gap-4">
                <div className="card p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="t-title block">{selected.title}</span>
                      <span className="t-sm muted">{dateTime(selected.startTime)} · {selected.venueName}</span>
                    </div>
                    <Link to={`/events/${selected.id}`} className="btn light sm tap"><ExternalLink size={15} />Event page</Link>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-4">
                    <div className="stat"><div className="stat-v">{selected.goingCount ?? selected.totalTicketsSold}</div><div className="stat-l">Going</div></div>
                    <div className="stat"><div className="stat-v">{selected.pendingCount ?? 0}</div><div className="stat-l">Pending</div></div>
                    <div className="stat"><div className="stat-v">{selected.checkedInCount}</div><div className="stat-l">Checked in</div></div>
                    <div className="stat"><div className="stat-v" style={{ color: selected.disputeCount > 0 ? '#B42318' : undefined }}>{selected.disputeCount}</div><div className="stat-l">Disputes</div></div>
                  </div>
                  {selected.status === 'PENDING_VERIFICATION' && <Alert kind="warn" className="mt-4">Compliance is reviewing this event. It goes live (and your followers are notified) once it’s verified.</Alert>}
                </div>

                {breakdown && (
                  <div className="card p-5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="t-h">Escrow</span>
                      <EscrowBadge status={breakdown.escrowStatus === 'ON_HOLD' ? 'PAID_HELD_IN_ESCROW' : breakdown.escrowStatus === 'FROZEN_DISPUTE' ? 'FROZEN_DISPUTE' : breakdown.escrowStatus} />
                    </div>
                    {breakdown.escrowStatus === 'ON_HOLD' && (
                      <div className="flex items-center gap-2 mt-3"><Clock size={16} className="muted" /><span className="t-sm muted">Payout releases in</span><Countdown target={breakdown.onHoldUntil} /></div>
                    )}
                    <dl className="mt-3">
                      <div className="kv"><dt>Gross ticket sales</dt><dd>{inr(breakdown.grossTicketSales)}</dd></div>
                      <div className="kv"><dt>Gateway fees</dt><dd>−{inr(breakdown.gatewayFeeAmount)}</dd></div>
                      <div className="kv"><dt>Platform fee ({breakdown.platformFeePercent}%)</dt><dd>−{inr(breakdown.platformFeeAmount)}</dd></div>
                      <div className="kv"><dt style={{ color: 'var(--ink)', fontWeight: 600 }}>Net payout held</dt><dd style={{ fontWeight: 700 }}>{inr(breakdown.netHeldPayout)}</dd></div>
                      <div className="kv"><dt>Releases at</dt><dd>{dateTime(breakdown.onHoldUntil)}</dd></div>
                    </dl>
                    {breakdown.hostExternalAccountNote && <p className="t-xs muted mt-3">{breakdown.hostExternalAccountNote}</p>}
                  </div>
                )}

                {selected.status === 'VERIFIED_LIVE' && (
                  <div className="card p-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0"><span className="block" style={{ fontWeight: 600 }}>Cancel event</span><span className="t-sm muted">Stops sales and refunds every paid guest from escrow.</span></div>
                    <button type="button" className="btn sm tap" style={{ background: '#FDECEA', color: '#B42318' }} onClick={cancel} disabled={canceling}>
                      {canceling && <span className="mini-spin dark" />}Cancel event
                    </button>
                  </div>
                )}
              </div>
            ) : <Empty icon={<CalendarX size={26} />} title="Pick an event" />)}

            {tab === 'guests' && (selected ? (
              <div className="card p-5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="t-h">Guests</span>
                  <span className="t-sm muted flex items-center gap-1"><Users size={15} />{regs?.goingCount ?? 0} going · {regs?.pendingCount ?? 0} pending</span>
                </div>
                {!regs ? <Spinner /> : (
                  <>
                    {regs.requiresApproval && (
                      <>
                        <p className="ce-sec">Waiting for approval</p>
                        {pending.length === 0 ? <p className="t-sm muted">No pending requests.</p>
                          : pending.map((r) => <RegistrationRow key={r.ticketId} r={r} busy={busyId === r.ticketId} onDecide={(a) => decide(r, a)} />)}
                      </>
                    )}
                    <p className="ce-sec">Registered</p>
                    {others.length === 0 ? <p className="t-sm muted">No one yet. Share your event page to get the word out.</p>
                      : others.map((r) => <RegistrationRow key={r.ticketId} r={r} />)}
                  </>
                )}
              </div>
            ) : <Empty icon={<Users size={26} />} title="Pick an event" />)}

            {tab === 'page' && (
              <div className="grid gap-4 xl:grid-cols-2">
                <form className="card p-5" onSubmit={saveProfile}>
                  <div className="flex items-center gap-3">
                    <Avatar initials={me?.initials} colorIndex={me?.colorIndex} size={56} square src={profile.avatarUrl || null} />
                    <div className="min-w-0">
                      <span className="t-h block">{me?.name || 'Your host page'}</span>
                      <span className="t-sm muted">{me?.followerCount ?? 0} followers</span>
                    </div>
                  </div>
                  <label className="lbl" htmlFor="hp-tag">Tagline</label>
                  <input id="hp-tag" className="input" maxLength={140} value={profile.tagline} onChange={(e) => setProfile({ ...profile, tagline: e.target.value })} placeholder="Monthly AI meetups in Bengaluru" />
                  <label className="lbl" htmlFor="hp-bio">Bio</label>
                  <textarea id="hp-bio" className="input" rows={5} maxLength={2000} value={profile.bio} onChange={(e) => setProfile({ ...profile, bio: e.target.value })} placeholder="Tell guests who you are and what your events are like." />
                  <label className="lbl" htmlFor="hp-av">Avatar image URL</label>
                  <input id="hp-av" className="input" type="url" value={profile.avatarUrl} onChange={(e) => setProfile({ ...profile, avatarUrl: e.target.value })} placeholder="https://…" />
                  <p className="t-xs muted mt-1">Must be an https link. Leave empty to use your initials.</p>
                  <div className="flex gap-2 mt-5">
                    <button type="submit" className="btn dark tap" disabled={savingProfile}>{savingProfile && <span className="mini-spin" />}Save</button>
                    {user && <Link to={`/hosts/${user.id}`} className="btn light tap">View page</Link>}
                  </div>
                </form>

                <div className="flex flex-col gap-4">
                  <form className="card p-5" onSubmit={postAnnouncement}>
                    <span className="t-h flex items-center gap-2"><Megaphone size={18} />Post an update</span>
                    <p className="t-sm muted mt-1">Followers get it in-app and by email. If you pick an event, its guests are notified too.</p>
                    <label className="lbl" htmlFor="an-ev">About</label>
                    <select id="an-ev" className="input" value={ann.eventId} onChange={(e) => setAnn({ ...ann, eventId: e.target.value })}>
                      <option value="">All followers (no specific event)</option>
                      {events.filter((e) => e.status === 'VERIFIED_LIVE').map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
                    </select>
                    <label className="lbl" htmlFor="an-title">Title</label>
                    <input id="an-title" className="input" required maxLength={120} value={ann.title} onChange={(e) => setAnn({ ...ann, title: e.target.value })} placeholder="Doors open at 6:30" />
                    <label className="lbl" htmlFor="an-body">Message</label>
                    <textarea id="an-body" className="input" required rows={4} maxLength={2000} value={ann.body} onChange={(e) => setAnn({ ...ann, body: e.target.value })} />
                    <button type="submit" className="btn dark tap mt-5" disabled={posting}>{posting && <span className="mini-spin" />}Send update</button>
                  </form>
                  {me && me.announcements.length > 0 && (
                    <div className="card p-5">
                      <span className="t-h">Recent updates</span>
                      {me.announcements.slice(0, 5).map((a) => (
                        <div key={a.id} className="row" style={{ alignItems: 'flex-start' }}>
                          <span className="flex-1 min-w-0"><span className="block" style={{ fontWeight: 600 }}>{a.title}</span><span className="t-sm muted">{a.body}</span></span>
                          <span className="t-xs muted flex-none">{relTime(a.createdAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </StudioLayout>
  );
};
