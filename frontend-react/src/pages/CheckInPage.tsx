import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Crosshair, MapPin, CheckCircle2, Navigation } from 'lucide-react';
import { api } from '../services/api';
import type { Ticket } from '../types';
import { Alert, PageBar, Poster, Spinner, TicketBadge } from '../components/ui';
import { haversineMeters, dateTime } from '../lib/kaigi';

const GEOFENCE_M = 300;      // mirrors DEFAULT_GEOFENCE_RADIUS_METERS (server enforces the live value)
const ACCURACY_CEIL_M = 150; // mirrors DEFAULT_GPS_ACCURACY_CEILING_METERS

/** Haversine GPS check-in: client preview, server (Python geo engine) is the source of truth. */
export const CheckInPage: React.FC = () => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [geoLoading, setGeoLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loc, setLoc] = useState<{ lat: number; lon: number; accuracy: number } | null>(null);
  const [distance, setDistance] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    api.getTicketById(Number(ticketId))
      .then((r) => (r.success && r.data ? setTicket(r.data) : setError(r.message || 'Ticket not found')))
      .finally(() => setLoading(false));
  }, [ticketId]);

  const locate = () => {
    if (!navigator.geolocation) { setError('Location isn’t supported by this browser.'); return; }
    setGeoLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setLoc({ lat: latitude, lon: longitude, accuracy });
        if (ticket) setDistance(haversineMeters(latitude, longitude, Number(ticket.venueLatitude), Number(ticket.venueLongitude)));
        setGeoLoading(false);
      },
      (err) => { setError(`Couldn’t get your location: ${err.message}. Allow location access and try again.`); setGeoLoading(false); },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  const checkIn = async () => {
    if (!ticket || !loc) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.geoCheckIn(ticket.id, loc.lat, loc.lon, loc.accuracy);
      if (res.success) {
        setSuccess(res.message || 'You’re checked in');
        setTicket({ ...ticket, status: 'CHECKED_IN' });
      } else setError(res.detail || res.message || 'Check-in was rejected.');
    } catch (e: any) {
      setError(e?.message || 'Could not reach the geo-verification service');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <><PageBar title="Check in" /><Spinner /></>;
  if (!ticket) return <><PageBar title="Check in" /><div className="px-4 pt-4"><Alert>{error || 'Ticket not found'}</Alert></div></>;

  const eligible = ticket.status === 'PAID_HELD_IN_ESCROW' || ticket.status === 'GOING';
  const inside = distance !== null && distance <= GEOFENCE_M;
  const accurate = loc !== null && loc.accuracy <= ACCURACY_CEIL_M;

  return (
    <div className="push">
      <PageBar title="Check in" />
      <div className="px-4 pt-2 pb-10 md:py-8 stg max-w-lg mx-auto">
        <div className="flex items-center gap-3">
          <Poster title={ticket.eventTitle} coverIndex={ticket.coverIndex} template={ticket.coverTemplate} showText={false} style={{ width: 56, height: 56, borderRadius: 12 }} />
          <div className="min-w-0 flex-1">
            <span className="t-h ell">{ticket.eventTitle}</span>
            <span className="t-sm muted ell">{dateTime(ticket.startTime)} · {ticket.venueName}</span>
          </div>
          <TicketBadge status={ticket.status} />
        </div>

        <div className="card mt-5 p-5 text-center">
          <span className="av mx-auto" style={{ width: 72, height: 72, background: ticket.status === 'CHECKED_IN' ? '#E7F6EC' : inside ? '#E7F6EC' : '#F4F5F6', color: ticket.status === 'CHECKED_IN' || inside ? '#157A3B' : '#131517' }}>
            {ticket.status === 'CHECKED_IN' ? <CheckCircle2 size={34} /> : <Crosshair size={32} />}
          </span>
          {ticket.status === 'CHECKED_IN' ? (
            <>
              <span className="t-title block mt-4">You’re checked in</span>
              <span className="t-body muted">Enjoy the event. Your attendance is recorded on the ledger.</span>
            </>
          ) : (
            <>
              <span className="t-title block mt-4">{distance === null ? 'Confirm you’re here' : inside ? 'You’re at the venue' : `${Math.round(distance)} m away`}</span>
              <span className="t-body muted">We compare your GPS position with the venue using the Haversine formula. You need to be within {GEOFENCE_M} m with accuracy better than {ACCURACY_CEIL_M} m.</span>
            </>
          )}
          {loc && (
            <div className="grid grid-cols-2 gap-2 mt-4 text-left">
              <div className="stat"><div className="stat-v">{distance !== null ? `${Math.round(distance)} m` : '–'}</div><div className="stat-l">Distance to venue</div></div>
              <div className="stat"><div className="stat-v" style={{ color: accurate ? undefined : '#B42318' }}>±{Math.round(loc.accuracy)} m</div><div className="stat-l">GPS accuracy</div></div>
            </div>
          )}
        </div>

        {success && <Alert kind="ok" className="mt-4">{success}</Alert>}
        {error && <Alert className="mt-4">{error}</Alert>}
        {!eligible && ticket.status !== 'CHECKED_IN' && <Alert kind="warn" className="mt-4">This ticket can’t be checked in (status: {ticket.status.replace(/_/g, ' ').toLowerCase()}).</Alert>}
        {loc && !accurate && <Alert kind="warn" className="mt-4">GPS accuracy is too low. Move near a window or outdoors and try again.</Alert>}

        {eligible && (
          <div className="flex flex-col gap-2 mt-5">
            <button type="button" className={`btn tap ${loc ? 'light' : 'dark'}`} onClick={locate} disabled={geoLoading}>
              {geoLoading ? <span className="mini-spin dark" /> : <Navigation size={18} />}{loc ? 'Refresh location' : 'Use my location'}
            </button>
            {loc && (
              <button type="button" className="btn dark tap" onClick={checkIn} disabled={submitting || !inside || !accurate}>
                {submitting ? <span className="mini-spin" /> : <CheckCircle2 size={18} />}Check in now
              </button>
            )}
          </div>
        )}

        <a className="row tap mt-4" href={`https://www.google.com/maps/search/?api=1&query=${ticket.venueLatitude},${ticket.venueLongitude}`} target="_blank" rel="noopener noreferrer">
          <span className="tile ic"><MapPin size={20} /></span>
          <span className="flex-1 min-w-0"><span className="block ell" style={{ fontWeight: 600 }}>{ticket.venueName}</span><span className="t-sm muted ell">{ticket.venueAddress}</span></span>
        </a>
      </div>
    </div>
  );
};
