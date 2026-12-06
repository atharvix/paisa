import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, ShieldCheck, Ticket as TicketIcon, Compass } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { EventDetail, Ticket } from '../types';
import { TabHeader } from '../components/TabBar';
import { EventCard, PosterCard } from '../components/EventCard';
import { TicketSheet } from '../components/TicketSheet';
import { Empty, Poster, Spinner } from '../components/ui';
import { dayKey, weekday, longDate, shortDate } from '../lib/kaigi';

/** Ticket -> the EventDetail shape the timeline card expects. */
const ticketEvent = (t: Ticket): EventDetail => ({
  id: t.eventId, hostId: t.hostId || 0, hostName: t.hostName || '', hostBusinessName: t.hostName, title: t.eventTitle,
  descriptionMarkdown: '', venueName: t.venueName, venueAddress: t.venueAddress, venueLatitude: t.venueLatitude,
  venueLongitude: t.venueLongitude, startTime: t.startTime, endTime: t.endTime, escrowReleaseTime: t.escrowReleaseTime,
  status: t.eventStatus || 'VERIFIED_LIVE', venueBookingProofUrl: '', ticketTiers: [], totalTicketsSold: 0, checkedInCount: 0,
  disputeCount: 0, coverIndex: t.coverIndex, coverTemplate: t.coverTemplate, requiresApproval: t.requiresApproval
});

export const HomePage: React.FC = () => {
  const { user, isAuthenticated, isLoading } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [live, setLive] = useState<EventDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [seg, setSeg] = useState<'upcoming' | 'past'>('upcoming');
  const [open, setOpen] = useState<Ticket | null>(null);

  useEffect(() => {
    if (isLoading) return;
    setLoading(true);
    Promise.all([
      api.getLiveEvents(),
      isAuthenticated ? api.getMyTickets() : Promise.resolve({ success: true, data: [] as Ticket[] })
    ]).then(([ev, tk]) => {
      if (ev.success && ev.data) setLive(ev.data);
      if (tk.success && tk.data) setTickets(tk.data);
    }).finally(() => setLoading(false));
  }, [isAuthenticated, isLoading]);

  const now = Date.now();
  const mine = useMemo(() => {
    const visible = tickets.filter((t) => t.status !== 'DECLINED' || new Date(t.endTime).getTime() > now);
    const list = visible.filter((t) => (seg === 'upcoming' ? new Date(t.endTime).getTime() >= now : new Date(t.endTime).getTime() < now));
    list.sort((a, b) => (seg === 'upcoming' ? 1 : -1) * (new Date(a.startTime).getTime() - new Date(b.startTime).getTime()));
    const groups: { key: string; iso: string; items: Ticket[] }[] = [];
    list.forEach((t) => {
      const k = dayKey(t.startTime);
      const g = groups.find((x) => x.key === k);
      if (g) g.items.push(t); else groups.push({ key: k, iso: t.startTime, items: [t] });
    });
    return groups;
  }, [tickets, seg, now]);

  const myEventIds = new Set(tickets.map((t) => t.eventId));
  const forYou = live.filter((e) => !myEventIds.has(e.id) && new Date(e.endTime).getTime() > now).slice(0, 10);
  const todayKey = dayKey(new Date().toISOString());

  return (
    <>
      <TabHeader />
      {!isAuthenticated && !isLoading && (
        <section className="px-4 md:px-8 pt-2 md:pt-8 stg">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-12 items-center card md:p-10 p-0 border-0 md:border">
            <div className="order-2 md:order-1">
              <h1 className="t-display md:text-[42px] md:leading-[48px]">Events you can <span className="t-serif" style={{ fontSize: '1.18em' }}>actually</span> trust.</h1>
              <p className="t-body muted mt-3 max-w-lg">RSVP free, or pay into escrow. Hosts get paid 12 hours after the event, and verified guests can freeze the money if the venue is fake.</p>
              <div className="grid grid-cols-2 gap-2.5 mt-6 md:max-w-xs">
                <Link to="/register" className="btn dark tap">Get started</Link>
                <Link to="/login" className="btn light tap">Sign in</Link>
              </div>
            </div>
            <div className="order-1 md:order-2 relative mx-auto w-full max-w-[360px]" style={{ height: 230 }}>
              <Poster title="Events you can trust" coverIndex={0} style={{ position: 'absolute', left: 0, top: 18, width: 150, height: 150, borderRadius: 18, transform: 'rotate(-7deg)' }} showText={false} />
              <Poster title="Escrow protected" coverIndex={4} template="sticker" dateText="Free" style={{ position: 'absolute', left: '50%', marginLeft: -88, top: 0, width: 176, height: 176, borderRadius: 18, zIndex: 2, boxShadow: '0 20px 40px rgba(19,21,23,.14)' }} />
              <Poster title="Meet people" coverIndex={1} style={{ position: 'absolute', right: 0, top: 22, width: 150, height: 150, borderRadius: 18, transform: 'rotate(7deg)' }} showText={false} />
            </div>
          </div>
        </section>
      )}

      {isAuthenticated && (
        <section className="sec" style={{ paddingTop: 12 }}>
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <span className="t-sm muted">{longDate(new Date().toISOString())}</span>
              <h1 className="t-title">Hi, {user?.fullName.split(' ')[0]}</h1>
            </div>
            <div className={`seg ${seg === 'past' ? 'r' : ''}`} role="tablist" aria-label="Your events" style={{ width: 176 }}>
              <span className="seg-th" aria-hidden="true" />
              <button type="button" role="tab" aria-selected={seg === 'upcoming'} className={`seg-b ${seg === 'upcoming' ? 'on' : ''}`} onClick={() => setSeg('upcoming')}>Upcoming</button>
              <button type="button" role="tab" aria-selected={seg === 'past'} className={`seg-b ${seg === 'past' ? 'on' : ''}`} onClick={() => setSeg('past')}>Past</button>
            </div>
          </div>

          {loading ? <Spinner /> : mine.length === 0 ? (
            <Empty icon={<TicketIcon size={26} />} title={seg === 'upcoming' ? 'Nothing planned yet' : 'No past events'}
                   body={seg === 'upcoming' ? 'Events you register for or buy tickets to show up here, with your QR ticket.' : 'Events you attended will appear here.'}
                   action={seg === 'upcoming' ? <Link to="/discover" className="btn dark auto tap"><Compass size={18} />Discover events</Link> : undefined} />
          ) : (
            <div className="tl stg" key={seg}>
              {mine.map((g) => (
                <div key={g.key} className="tl-item">
                  <div className="tl-date">
                    <span className={`tl-dot ${g.key === todayKey ? 'now' : ''}`} aria-hidden="true" />
                    <span className="t-h" style={{ fontSize: 15.5 }}>{g.key === todayKey ? 'Today' : shortDate(g.iso)}</span>
                    <span className="t-sm muted">{weekday(g.iso)}</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {g.items.map((t) => <EventCard key={t.id} event={ticketEvent(t)} ticket={t} onClick={() => setOpen(t)} />)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="sec">
        <div className="sec-t"><span>For you</span><Link to="/discover" className="t-sm tlink">See all</Link></div>
        {loading ? null : forYou.length === 0 ? (
          <Empty icon={<CalendarDays size={26} />} title="No live events right now" body="Follow hosts to hear the moment they publish something new." />
        ) : (
          <div className="flex overflow-x-auto gap-3 pt-4 pb-1 noscroll -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-3 lg:grid-cols-5 md:gap-4 md:overflow-visible">
            {forYou.map((e) => <PosterCard key={e.id} event={e} />)}
          </div>
        )}
      </section>

      <section className="sec">
        <div className="card p-4 flex gap-3 items-start">
          <span className="set-i" style={{ width: 40, height: 40, borderRadius: 11 }}><ShieldCheck size={20} /></span>
          <div>
            <span className="t-h" style={{ fontSize: 15.5 }}>How escrow protects you</span>
            <p className="t-sm muted mt-1">Ticket money is locked until 12 hours after the event. If three or more verified guests report a fake or empty venue with live GPS and camera evidence, the escrow freezes and everyone is refunded.</p>
          </div>
        </div>
      </section>

      <TicketSheet ticket={open} open={!!open} onClose={() => setOpen(null)} />
    </>
  );
};
