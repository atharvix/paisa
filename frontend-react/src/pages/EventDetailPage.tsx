import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import { MapPin, Share2, Lock, CalendarPlus, Download, ShieldCheck, BadgeCheck, Navigation, Users, ExternalLink } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { EventDetail, GuestList, HostPage, Ticket } from '../types';
import { Avatar, DateTile, EscrowBadge, Empty, IconTile, PageBar, Poster, SecTitle, Spinner, TicketBadge, useToast } from '../components/ui';
import { RegistrationSheet } from '../components/RegistrationSheet';
import { TicketSheet } from '../components/TicketSheet';
import { eventPriceLabel, minPrice } from '../components/EventCard';
import { COVERS, dayNum, googleCalendarUrl, longDate, mapsUrl, monthShort, timeRange } from '../lib/kaigi';

const STATUS_NOTE: Partial<Record<EventDetail['status'], string>> = {
  PENDING_VERIFICATION: 'Waiting for compliance review',
  DRAFT: 'Draft',
  CANCELED: 'Canceled',
  FROZEN_DISPUTE: 'Escrow frozen',
  COMPLETED: 'Event ended',
  RELEASED_SETTLED: 'Event ended'
};

export const EventDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated, user } = useAuth();
  const [event, setEvent] = useState<EventDetail | null>(null);
  const [mine, setMine] = useState<Ticket | null>(null);
  const [guests, setGuests] = useState<GuestList | null>(null);
  const [host, setHost] = useState<HostPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [regOpen, setRegOpen] = useState(false);
  const [ticketOpen, setTicketOpen] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    const res = await api.getEventById(id);
    if (!res.success || !res.data) { setError(res.message || 'Event not found'); setLoading(false); return; }
    setEvent(res.data);
    setLoading(false);
    const [g, h, m] = await Promise.all([
      api.guests(res.data.id),
      api.host(res.data.hostId),
      isAuthenticated ? api.myRegistration(res.data.id) : Promise.resolve(null)
    ]);
    if (g.success) setGuests(g.data);
    if (h.success) setHost(h.data);
    if (m && m.success) setMine(m.data || null);
  }, [id, isAuthenticated]);

  useEffect(() => { window.scrollTo(0, 0); load(); }, [load]);

  if (loading) return <><PageBar /><Spinner label="Loading event" /></>;
  if (error || !event) {
    return <><PageBar /><Empty icon={<MapPin size={26} />} title="Event not found" body={error || undefined} action={<Link to="/discover" className="btn dark auto tap">Discover events</Link>} /></>;
  }

  const isHost = user && (user.id === event.hostId || user.role === 'ROLE_ADMIN');
  const ended = new Date(event.endTime).getTime() < Date.now();
  const open = event.status === 'VERIFIED_LIVE' && !ended;
  const soldOut = (event.ticketTiers || []).every((t) => t.availableSeats <= 0);
  const free = minPrice(event) === 0;
  const anyPaid = (event.ticketTiers || []).some((t) => Number(t.price) > 0);
  const going = event.goingCount ?? event.totalTicketsSold;
  const hostName = event.hostBusinessName || event.hostName;
  const gcal = googleCalendarUrl(event, window.location.href);

  const share = async () => {
    const data = { title: event.title, text: `${event.title} · ${longDate(event.startTime)}`, url: window.location.href };
    if (navigator.share) { try { await navigator.share(data); } catch { /* dismissed */ } }
    else {
      try { await navigator.clipboard.writeText(window.location.href); toast('Link copied'); }
      catch { toast('Copy the URL from the address bar', true); }
    }
  };

  const onRegistered = (t: Ticket) => {
    setMine(t);
    if (t.status !== 'PENDING_APPROVAL') {
      setRegOpen(false);
      toast(Number(t.purchasePrice) > 0 ? 'Payment locked in escrow. You’re going!' : 'You’re going! Ticket saved');
      setTimeout(() => setTicketOpen(true), 320);
    }
    load();
  };

  const toggleFollow = async () => {
    if (!isAuthenticated) { navigate('/login'); return; }
    if (!host) return;
    const res = host.following ? await api.unfollow(host.hostId) : await api.follow(host.hostId);
    if (res.success && res.data) {
      setHost({ ...host, following: res.data.following, followerCount: res.data.followerCount });
      toast(res.data.following ? `Following ${host.name}` : `Unfollowed ${host.name}`);
    } else toast(res.message || 'Could not update follow', true);
  };

  // ---------------------------------------------------------------- CTA state
  let cta: React.ReactNode;
  const hasLive = mine && ['GOING', 'PAID_HELD_IN_ESCROW', 'CHECKED_IN', 'DISPUTE_FROZEN', 'SETTLED_RELEASED', 'AUTO_REFUNDED'].includes(mine.status);
  if (isHost && user?.id === event.hostId) {
    cta = <Link to="/host/events" className="btn dark tap">Manage event</Link>;
  } else if (hasLive) {
    cta = <button type="button" className="btn dark tap" onClick={() => setTicketOpen(true)}>View Ticket</button>;
  } else if (mine?.status === 'PENDING_APPROVAL') {
    cta = <button type="button" className="btn light tap" onClick={() => setTicketOpen(true)}>Requested</button>;
  } else if (mine?.status === 'DECLINED' && event.requiresApproval) {
    cta = <button type="button" className="btn light" disabled>Request declined</button>;
  } else if (!open) {
    cta = <button type="button" className="btn light" disabled>{ended ? 'Event ended' : STATUS_NOTE[event.status] || 'Not open'}</button>;
  } else if (soldOut) {
    cta = <button type="button" className="btn light" disabled>Sold out</button>;
  } else {
    const label = event.requiresApproval && free && !anyPaid ? 'Request to Join' : free && !anyPaid ? 'Register' : 'Get Tickets';
    cta = <button type="button" className="btn dark tap" onClick={() => (isAuthenticated ? setRegOpen(true) : navigate('/login', { state: { from: `/events/${event.id}` } }))}>{label}</button>;
  }

  const coverBg = COVERS[((event.coverIndex ?? 0) % 8 + 8) % 8].bg;
  const lockedGuests = guests && !guests.visible;
  const shownGuests = guests?.guests || [];

  const hostCard = (
    <div>
      <SecTitle>Hosted by</SecTitle>
      <div className="row" style={{ paddingTop: 14 }}>
        <Link to={`/hosts/${event.hostId}`} className="flex items-center gap-3 flex-1 min-w-0 tap">
          <Avatar initials={host?.initials} name={hostName} colorIndex={host?.colorIndex ?? event.hostId} size={48} square src={host?.avatarUrl} />
          <span className="min-w-0">
            <span className="flex items-center gap-1" style={{ fontWeight: 600 }}><span className="ell">{hostName}</span>{host?.verified && <BadgeCheck size={15} color="#2B7FFF" className="flex-none" />}</span>
            <span className="t-sm muted ell">{host?.tagline || event.hostTagline || `${host?.followerCount ?? 0} followers`}</span>
          </span>
        </Link>
        {!(user && user.id === event.hostId) && (
          <button type="button" className={`btn sm tap ${host?.following ? 'light' : 'dark'}`} onClick={toggleFollow} aria-pressed={!!host?.following}>
            {host?.following ? 'Following' : 'Follow'}
          </button>
        )}
      </div>
    </div>
  );

  const locationCard = (
    <div>
      <SecTitle>Location</SecTitle>
      <a className="map tap" href={mapsUrl(event.venueLatitude, event.venueLongitude)} target="_blank" rel="noopener noreferrer" aria-label={`Open ${event.venueName} in Maps`}>
        <span className="map-r" style={{ left: 0, right: 0, top: '38%', height: 14 }} />
        <span className="map-r" style={{ top: 0, bottom: 0, left: '30%', width: 12 }} />
        <span className="map-r" style={{ top: 0, bottom: 0, left: '72%', width: 9, transform: 'rotate(14deg)' }} />
        <span className="map-r" style={{ left: 0, right: 0, top: '74%', height: 9 }} />
        <span className="map-src"><Navigation size={12} />Directions</span>
        <span className="map-pin"><MapPin size={18} /></span>
      </a>
      <p className="t-sm muted mt-2">{event.venueName}, {event.venueAddress}</p>
      <p className="t-xs muted mt-1">GPS check-in opens near the venue (geofenced) on the day.</p>
    </div>
  );

  const myTicketBanner = mine && (
    <button type="button" className="box w-full tap" onClick={() => setTicketOpen(true)}>
      <div className="box-r">
        <TicketBadge status={mine.status} />
        <span className="flex-1 min-w-0 t-sm">{mine.status === 'PENDING_APPROVAL' ? 'Your request is with the host' : `${mine.tierName} · ${mine.ticketNumber}`}</span>
        <span className="t-sm tlink">Open</span>
      </div>
    </button>
  );

  const escrowBanner = anyPaid && (
    <div className="card p-4 flex gap-3 items-start">
      <span className="set-i" style={{ width: 36, height: 36, borderRadius: 10, background: '#EAF1FF', color: '#2357C6' }}><ShieldCheck size={18} /></span>
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap"><span style={{ fontWeight: 600 }}>Escrow protected</span>
          <EscrowBadge status={event.status === 'FROZEN_DISPUTE' ? 'FROZEN_DISPUTE' : event.status === 'RELEASED_SETTLED' ? 'RELEASED' : 'PAID_HELD_IN_ESCROW'} compact />
        </div>
        <p className="t-sm muted mt-1">Payments stay locked until 12h after the event. Guests at the venue can report a fake or empty venue with live GPS + camera; verified reports freeze the escrow and refund everyone.</p>
      </div>
    </div>
  );

  return (
    <div className="push pb-28 md:pb-12">
      <PageBar float title={event.title} right={<button type="button" className="rbtn tap" onClick={share} aria-label="Share"><Share2 size={18} /></button>} />

      <div className="md:px-8 md:pt-8">
        <div className="grid grid-cols-1 md:grid-cols-[340px_1fr] lg:grid-cols-[420px_1fr] gap-6 lg:gap-10 items-start">
          {/* Left sticky column on laptop/desktop: square pastel poster + host card + location map */}
          <aside className="flex flex-col gap-6 md:sticky md:top-24">
            <div className="px-4 pt-[72px] md:p-0 md:bg-none" style={{ background: `linear-gradient(${coverBg}, #fff 70%)` }}>
              <Poster title={event.title} coverIndex={event.coverIndex} template={event.coverTemplate}
                      dateText={`${dayNum(event.startTime)} ${monthShort(event.startTime)}`} free={free} label={event.category || undefined}
                      style={{ width: '100%', aspectRatio: '1', borderRadius: 18, boxShadow: '0 18px 44px rgba(19,21,23,.12)' }}>
                {event.status !== 'VERIFIED_LIVE' && <span className="poster-chip">{STATUS_NOTE[event.status] || event.status}</span>}
              </Poster>
            </div>
            <div className="hidden md:block card p-5">{hostCard}</div>
            <div className="hidden md:block card p-5">{locationCard}</div>
          </aside>

          {/* Right column: title, date/venue, registration/escrow card, attendees, description, tiers */}
          <div className="min-w-0 px-4 md:px-0 pt-5 md:pt-0 flex flex-col gap-6 stg">
            <div>
              {event.category && <span className="badge past mb-2">{event.category}</span>}
              <h1 className="t-title md:text-[32px] md:leading-[38px]">{event.title}</h1>
              <Link to={`/hosts/${event.hostId}`} className="t-sm muted mt-1.5 inline-flex items-center gap-1 tap">
                Hosted by <span className="tlink" style={{ fontWeight: 600 }}>{hostName}</span>
                {host?.verified && <BadgeCheck size={15} color="#2B7FFF" aria-label="Verified host" />}
              </Link>
            </div>

            <div className="flex flex-col gap-1">
              <div className="row" style={{ paddingTop: 0 }}>
                <DateTile iso={event.startTime} />
                <div className="flex-1 min-w-0">
                  <span className="block" style={{ fontWeight: 600 }}>{longDate(event.startTime)}</span>
                  <span className="t-sm muted">{timeRange(event.startTime, event.endTime)} IST</span>
                </div>
              </div>
              <a className="row tap" href={mapsUrl(event.venueLatitude, event.venueLongitude)} target="_blank" rel="noopener noreferrer">
                <IconTile><MapPin size={20} /></IconTile>
                <div className="flex-1 min-w-0">
                  <span className="block ell" style={{ fontWeight: 600 }}>{event.venueName}</span>
                  <span className="t-sm muted ell">{event.venueAddress}</span>
                </div>
                <ExternalLink size={15} className="muted flex-none" />
              </a>
            </div>

            <div className="grid grid-cols-2 gap-2 max-w-md">
              <a className="btn outline sm tap" style={{ width: '100%' }} href={gcal} target="_blank" rel="noopener noreferrer"><CalendarPlus size={16} />Google Calendar</a>
              <a className="btn outline sm tap" style={{ width: '100%' }} href={api.eventIcsUrl(event.id)}><Download size={16} />.ics file</a>
            </div>

            {/* Desktop registration / RSVP / escrow action card */}
            <div className="hidden md:flex flex-col gap-3 card p-5">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <span className="t-xs muted block uppercase tracking-wider">Registration</span>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="t-title">{eventPriceLabel(event)}</span>
                    <span className="t-sm muted">
                      {event.requiresApproval && free ? '· Host approval required' : anyPaid ? '· Escrow protected' : `· ${going} going`}
                    </span>
                  </div>
                </div>
                <div className="min-w-[200px]">{cta}</div>
              </div>
              {myTicketBanner}
              {anyPaid && (
                <div className="pt-3 border-t border-line flex items-start gap-2.5">
                  <ShieldCheck size={17} className="flex-none mt-0.5" color="#2357C6" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="t-sm" style={{ fontWeight: 600 }}>Escrow protection</span>
                      <EscrowBadge status={event.status === 'FROZEN_DISPUTE' ? 'FROZEN_DISPUTE' : event.status === 'RELEASED_SETTLED' ? 'RELEASED' : 'PAID_HELD_IN_ESCROW'} compact />
                    </div>
                    <p className="t-xs muted mt-0.5">Funds stay locked until 12h after the event ends. Verified guest reports freeze payouts and trigger full refunds.</p>
                  </div>
                </div>
              )}
            </div>

            {/* Mobile banners */}
            {mine && <div className="md:hidden">{myTicketBanner}</div>}
            {anyPaid && <div className="md:hidden">{escrowBanner}</div>}

            <section>
              <SecTitle right={<span className="t-xs flex items-center gap-1"><Users size={13} />{going} going</span>}>Who’s coming</SecTitle>
              {going === 0 ? (
                <p className="t-sm muted pt-4">Be the first to {event.requiresApproval ? 'request a spot' : 'register'}.</p>
              ) : (
                <div className={`mstack ${lockedGuests ? 'lock' : ''}`} aria-label={lockedGuests ? 'Guest list hidden' : 'Guest list'}>
                  {(lockedGuests || shownGuests.length === 0 ? [0, 1, 2] : shownGuests.slice(0, 3).map((_, i) => i)).map((i) => {
                    const g = shownGuests[i] || { name: 'Guest', initials: '•', colorIndex: i * 3 };
                    return (
                      <div key={i} className={`mcard m${i + 1}`} aria-hidden={lockedGuests ? true : undefined}>
                        <div className="mc-top" style={{ background: COVERS[g.colorIndex % 8].bg }}>{lockedGuests ? '' : g.initials}</div>
                        <div className="mc-b">
                          <span className="t-h ell" style={{ fontSize: 15 }}>{lockedGuests ? 'Guest' : g.name}</span>
                          <span className="t-sm muted">Going</span>
                        </div>
                      </div>
                    );
                  })}
                  {lockedGuests && <span className="mlock"><Lock size={15} />{guests?.lockedReason || 'Register to see who’s coming'}</span>}
                </div>
              )}
              {!lockedGuests && shownGuests.length > 3 && (
                <div className="flex items-center gap-2 mt-1">
                  <div className="facepile">{shownGuests.slice(3, 9).map((g, i) => <Avatar key={i} initials={g.initials} colorIndex={g.colorIndex} size={28} />)}</div>
                  <span className="t-sm muted">+{shownGuests.length - 3} more</span>
                </div>
              )}
            </section>

            <section>
              <SecTitle>About</SecTitle>
              <div className="md pt-4"><ReactMarkdown rehypePlugins={[rehypeSanitize]}>{event.descriptionMarkdown}</ReactMarkdown></div>
            </section>

            {event.ticketTiers?.length > 1 && (
              <section>
                <SecTitle>Tickets</SecTitle>
                {event.ticketTiers.map((t) => (
                  <div key={t.id} className="row">
                    <span className="flex-1 min-w-0"><span className="block" style={{ fontWeight: 600 }}>{t.name}</span><span className="t-sm muted">{t.availableSeats > 0 ? `${t.availableSeats} of ${t.totalCapacity} left` : 'Sold out'}</span></span>
                    <span style={{ fontWeight: 600 }}>{Number(t.price) > 0 ? `₹${Number(t.price).toLocaleString('en-IN')}` : 'Free'}</span>
                  </div>
                ))}
              </section>
            )}

            <section className="md:hidden">{locationCard}</section>
            <section className="md:hidden">{hostCard}</section>
          </div>
        </div>
      </div>

      <div className="cta fix md:hidden">
        <div className="flex-none" style={{ minWidth: 92 }}>
          <span className="t-h">{eventPriceLabel(event)}</span>
          <span className="t-xs muted">{event.requiresApproval && free ? 'Approval required' : anyPaid ? 'Escrow protected' : `${going} going`}</span>
        </div>
        <div className="flex-1">{cta}</div>
      </div>

      <RegistrationSheet event={event} open={regOpen} onClose={() => setRegOpen(false)} onDone={onRegistered} />
      <TicketSheet ticket={mine} open={ticketOpen} onClose={() => setTicketOpen(false)} />
    </div>
  );
};
