import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, CalendarPlus, Download, MapPin, ShieldAlert, Crosshair, Clock, ExternalLink, Info } from 'lucide-react';
import type { Ticket } from '../types';
import { api } from '../services/api';
import { Sheet, TicketBadge, EscrowBadge, Alert } from './ui';
import { QrCode, ticketQrPayload } from './QrCode';
import { useToast } from './ui';
import { dateTime, timeRange, priceLabel, googleCalendarUrl, mapsUrl, shortDate } from '../lib/kaigi';

const LIVE = ['GOING', 'PAID_HELD_IN_ESCROW', 'CHECKED_IN'];

/** Wallet / calendar / check-in / dispute actions for one ticket (used by the sheet and /tickets/:id). */
export const TicketBody: React.FC<{ ticket: Ticket; onChanged?: () => void }> = ({ ticket: t }) => {
  const toast = useToast();
  const [walletBusy, setWalletBusy] = useState(false);
  const [walletNote, setWalletNote] = useState<string | null>(null);
  const issued = LIVE.includes(t.status) || t.status === 'DISPUTE_FROZEN' || t.status === 'SETTLED_RELEASED';
  const pending = t.status === 'PENDING_APPROVAL';
  const live = LIVE.includes(t.status) && t.eventStatus !== 'CANCELED';
  const paid = Number(t.purchasePrice) > 0;
  const started = new Date(t.startTime).getTime() - Date.now() < 3 * 3600_000;
  const ended = new Date(t.endTime).getTime() < Date.now();
  const gcal = googleCalendarUrl(
    { title: t.eventTitle, startTime: t.startTime, endTime: t.endTime, venueName: t.venueName, venueAddress: t.venueAddress },
    `${window.location.origin}/tickets/${t.id}`
  );

  const addToAppleWallet = async () => {
    setWalletBusy(true);
    setWalletNote(null);
    try {
      const r = await api.appleWallet(t.id);
      if (r.ok && !r.json) { toast('Pass downloaded. Open it to add to Apple Wallet'); return; }
      if (r.json?.success === false) { toast(r.json.message || 'Wallet pass unavailable', true); return; }
      // Server has no Apple certificates: fall back to the calendar file.
      setWalletNote('Apple Wallet signing isn’t configured on this server yet, so we saved a calendar file with your ticket link instead.');
      await api.ticketIcs(t.id);
    } catch {
      toast('Could not reach the wallet service', true);
    } finally {
      setWalletBusy(false);
    }
  };

  const addToGoogleWallet = async () => {
    const r = await api.googleWallet(t.id);
    if (r.success && r.data?.configured && r.data.saveUrl) window.open(r.data.saveUrl, '_blank', 'noopener');
    else toast(r.message || 'Google Wallet isn’t configured here. Use Google Calendar instead.', !r.success);
  };

  return (
    <div className="flex flex-col items-center text-center">
      <span className="t-h">{t.eventTitle}</span>
      <span className="t-sm muted">{dateTime(t.startTime)} · {t.venueName}</span>
      <div className="flex gap-2 mt-3 flex-wrap justify-center">
        <TicketBadge status={t.status} />
        {paid && <EscrowBadge status={t.escrowStatus === 'FROZEN_DISPUTE' ? 'FROZEN_DISPUTE' : t.escrowStatus === 'RELEASED' ? 'RELEASED' : t.status} />}
      </div>

      <div className="mt-5 relative">
        <QrCode value={ticketQrPayload(t.ticketNumber, t.qrCodeSignature)} muted={!issued || pending} label={`QR code for ticket ${t.ticketNumber}`} />
        {pending && (
          <span className="absolute inset-0 grid place-items-center">
            <span className="mlock" style={{ position: 'static', transform: 'none' }}><Clock size={16} />Awaiting host approval</span>
          </span>
        )}
      </div>
      <span className="t-sm mt-3" style={{ fontWeight: 600 }}>{t.attendeeName || 'Guest'} · {t.tierName}</span>
      <span className="t-xs muted t-mono" style={{ fontSize: 11 }}>{t.ticketNumber}</span>

      {t.status === 'DECLINED' && <Alert kind="neutral" className="mt-4 text-left w-full">The host couldn’t approve this request.</Alert>}
      {t.eventStatus === 'CANCELED' && <Alert kind="warn" className="mt-4 text-left w-full">This event was canceled. Paid tickets are refunded from escrow automatically.</Alert>}
      {t.status === 'DISPUTE_FROZEN' && <Alert kind="err" className="mt-4 text-left w-full">Escrow is frozen after verified venue reports. A full refund is on its way.</Alert>}

      {issued && !pending && t.status !== 'DECLINED' && (
        <div className="w-full flex flex-col gap-2 mt-5">
          <button type="button" className="btn light tap" onClick={addToAppleWallet} disabled={walletBusy}>
            {walletBusy ? <span className="mini-spin dark" /> : <Wallet size={18} />}Add to Wallet
          </button>
          <div className="grid grid-cols-2 gap-2">
            <a className="btn outline tap" href={gcal} target="_blank" rel="noopener noreferrer"><CalendarPlus size={17} />Google Calendar</a>
            <button type="button" className="btn outline tap" onClick={() => api.ticketIcs(t.id)}><Download size={17} />.ics file</button>
          </div>
          <button type="button" className="t-sm muted tap" style={{ marginTop: 2 }} onClick={addToGoogleWallet}>Save to Google Wallet</button>
          {walletNote && <Alert kind="info" className="text-left">{walletNote}</Alert>}
        </div>
      )}

      {live && (
        <div className="w-full box mt-5 text-left">
          <Link to={`/checkin/${t.id}`} className="box-r tap">
            <span className="set-i"><Crosshair size={17} /></span>
            <span className="flex-1 min-w-0">
              <span className="block" style={{ fontWeight: 600 }}>GPS check-in</span>
              <span className="t-sm muted">{t.status === 'CHECKED_IN' ? 'You’re checked in' : started ? 'Confirm you’re at the venue' : `Opens on ${shortDate(t.startTime)}`}</span>
            </span>
          </Link>
          {paid && !ended && (
            <Link to={`/report/${t.id}`} className="box-r tap">
              <span className="set-i" style={{ background: '#FDECEA', color: '#B42318' }}><ShieldAlert size={17} /></span>
              <span className="flex-1 min-w-0">
                <span className="block" style={{ fontWeight: 600 }}>Report fake or empty venue</span>
                <span className="t-sm muted">Live photo + GPS. Freezes escrow if verified</span>
              </span>
            </Link>
          )}
          <a href={mapsUrl(t.venueLatitude, t.venueLongitude)} target="_blank" rel="noopener noreferrer" className="box-r tap">
            <span className="set-i"><MapPin size={17} /></span>
            <span className="flex-1 min-w-0">
              <span className="block" style={{ fontWeight: 600 }}>Directions</span>
              <span className="t-sm muted ell">{t.venueAddress}</span>
            </span>
            <ExternalLink size={15} className="muted" />
          </a>
        </div>
      )}

      <dl className="w-full text-left mt-5">
        <div className="kv"><dt>When</dt><dd>{shortDate(t.startTime)}, {timeRange(t.startTime, t.endTime)}</dd></div>
        <div className="kv"><dt>Paid</dt><dd>{priceLabel(t.purchasePrice)}</dd></div>
        {paid && <div className="kv"><dt>Escrow releases</dt><dd>{dateTime(t.escrowReleaseTime)}</dd></div>}
        {t.hostName && <div className="kv"><dt>Host</dt><dd><Link className="tlink" to={`/hosts/${t.hostId}`}>{t.hostName}</Link></dd></div>}
      </dl>
      {paid && (
        <p className="t-xs muted text-left w-full mt-3 flex gap-1.5"><Info size={14} className="flex-none mt-px" />
          Your money stays in escrow until 12 hours after the event ends. If the venue is fake or empty, verified reports freeze it and you’re refunded.
        </p>
      )}
    </div>
  );
};

export const TicketSheet: React.FC<{ ticket: Ticket | null; open: boolean; onClose: () => void }> = ({ ticket, open, onClose }) => (
  <Sheet open={open && !!ticket} onClose={onClose} title="Your ticket" tall>
    {ticket && <div className="enter-f" style={{ paddingTop: 6 }}><TicketBody ticket={ticket} /></div>}
    <div style={{ height: 8 }} />
    {ticket && (
      <div className="text-center pb-2">
        <Link to={`/events/${ticket.eventId}`} className="t-sm tlink" onClick={onClose}>View event page</Link>
      </div>
    )}
  </Sheet>
);
