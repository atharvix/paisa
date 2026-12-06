import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Users } from 'lucide-react';
import type { EventDetail, Ticket } from '../types';
import { Poster, TicketBadge } from './ui';
import { timeShort, priceLabel, shortDate, dayNum, monthShort } from '../lib/kaigi';

export const minPrice = (e: EventDetail) => {
  const prices = (e.ticketTiers || []).map((t) => Number(t.price));
  return prices.length ? Math.min(...prices) : 0;
};

export const eventPriceLabel = (e: EventDetail) => {
  const prices = (e.ticketTiers || []).map((t) => Number(t.price));
  if (!prices.length) return '';
  const lo = Math.min(...prices), hi = Math.max(...prices);
  if (hi === 0) return 'Free';
  return lo === hi ? priceLabel(lo) : lo === 0 ? `Free – ${priceLabel(hi)}` : `${priceLabel(lo)}+`;
};

/** Timeline card (Kaigi .ecard): time, title, host, venue, status, poster thumbnail. */
export const EventCard: React.FC<{ event: EventDetail; ticket?: Ticket | null; to?: string; onClick?: () => void }> = ({ event: e, ticket, to, onClick }) => {
  const body = (
    <>
      <div className="ecard-m">
        <span className="t-sm muted">{timeShort(e.startTime)}{e.category ? ` · ${e.category}` : ''}</span>
        <span className="t-h" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{e.title}</span>
        <span className="t-sm muted ell">By {e.hostBusinessName || e.hostName}</span>
        <span className="t-sm muted ell flex items-center gap-1"><MapPin size={13} className="flex-none" />{e.venueName}</span>
        <div className="flex items-center gap-2 mt-2 flex-wrap">
          {ticket ? <TicketBadge status={ticket.status} /> : <span className="badge past">{eventPriceLabel(e)}</span>}
          {e.requiresApproval && !ticket && <span className="badge pending">Approval</span>}
          {(e.goingCount ?? 0) > 0 && <span className="t-xs muted flex items-center gap-1"><Users size={13} />{e.goingCount} going</span>}
        </div>
      </div>
      <Poster title={e.title} coverIndex={e.coverIndex} template={e.coverTemplate} showText={false} style={{ width: 88, height: 88, borderRadius: 11 }} />
    </>
  );
  if (onClick) return <button type="button" className="ecard tap" onClick={onClick}>{body}</button>;
  return <Link to={to || `/events/${e.id}`} className="ecard tap">{body}</Link>;
};

/** Compact row with a date tile (host page lists, past events). */
export const EventRow: React.FC<{ event: EventDetail }> = ({ event: e }) => (
  <Link to={`/events/${e.id}`} className="row tap">
    <span className="tile" aria-hidden="true"><span className="tile-m">{monthShort(e.startTime)}</span><span className="tile-d">{dayNum(e.startTime)}</span></span>
    <span className="flex-1 min-w-0">
      <span className="block ell" style={{ fontWeight: 600 }}>{e.title}</span>
      <span className="t-sm muted ell">{shortDate(e.startTime)} · {e.venueName}</span>
    </span>
    <span className="t-sm muted">{eventPriceLabel(e)}</span>
  </Link>
);

/** Square poster card for horizontal "For you" rails on mobile and responsive grid on desktop. */
export const PosterCard: React.FC<{ event: EventDetail }> = ({ event: e }) => (
  <Link to={`/events/${e.id}`} className="tap flex-none w-[168px] md:w-auto block min-w-0">
    <Poster title={e.title} coverIndex={e.coverIndex} template={e.coverTemplate} dateText={`${dayNum(e.startTime)} ${monthShort(e.startTime)}`}
            free={minPrice(e) === 0} label={e.category || undefined}
            className="w-[168px] h-[168px] md:w-full md:h-auto md:aspect-square rounded-[14px]" />
    <span className="block ell mt-2" style={{ fontWeight: 600, fontSize: 14.5 }}>{e.title}</span>
    <span className="t-xs muted ell">{shortDate(e.startTime)} · {eventPriceLabel(e)}</span>
  </Link>
);
