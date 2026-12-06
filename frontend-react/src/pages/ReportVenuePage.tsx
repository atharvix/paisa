import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Camera, MapPin, ShieldAlert, RefreshCw, Snowflake, CheckCircle2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Ticket } from '../types';
import { Alert, PageBar, Poster, Spinner } from '../components/ui';
import { dateTime } from '../lib/kaigi';

interface ReportResult {
  success: boolean;
  message: string;
  dispute_id: number;
  distance_from_venue_meters: number;
  exif_status: string;
  exif_details: string;
  automatic_fraud_freeze_triggered: boolean;
  current_dispute_count: number;
}

/** EXIF-verified live camera + GPS dispute report against a fake or empty venue. */
export const ReportVenuePage: React.FC = () => {
  const { ticketId } = useParams<{ ticketId: string }>();
  const { user } = useAuth();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(true);
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [loc, setLoc] = useState<{ lat: number; lon: number; accuracy: number } | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<ReportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const locate = () => {
    if (!navigator.geolocation) return;
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { setLoc({ lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }); setGeoLoading(false); },
      () => setGeoLoading(false),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => {
    api.getTicketById(Number(ticketId))
      .then((r) => (r.success && r.data ? setTicket(r.data) : setError(r.message || 'Ticket not found')))
      .finally(() => setLoading(false));
    locate();
  }, [ticketId]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  const onPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setPhoto(f);
    setPreview(URL.createObjectURL(f));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticket || !user) return;
    if (!photo) { setError('A live camera photo of the venue is required.'); return; }
    if (!loc) { setError('Your GPS location is required to prove you’re at the venue.'); return; }
    setSubmitting(true);
    setError(null);
    const fd = new FormData();
    fd.append('event_id', String(ticket.eventId));
    fd.append('reporter_user_id', String(user.id));
    fd.append('ticket_id', String(ticket.id));
    fd.append('latitude', String(loc.lat));
    fd.append('longitude', String(loc.lon));
    fd.append('accuracy', String(loc.accuracy));
    fd.append('report_text', text);
    fd.append('photo', photo);
    try {
      const res = await api.reportVenue(fd);
      if (res.success) setResult(res);
      else setError(res.detail || res.message || 'The report was rejected by the fraud engine.');
    } catch (err: any) {
      setError(err?.message || 'Could not reach the fraud engine');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <><PageBar title="Report venue" /><Spinner /></>;
  if (!ticket) return <><PageBar title="Report venue" /><div className="px-4 pt-4"><Alert>{error || 'Ticket not found'}</Alert></div></>;

  if (result) {
    const exifOk = result.exif_status === 'VERIFIED_VALID';
    return (
      <div className="push">
        <PageBar title="Report submitted" back="/" />
        <div className="px-4 pt-4 pb-10 md:py-8 stg text-center max-w-lg mx-auto">
          <span className="av mx-auto" style={{ width: 72, height: 72, background: result.automatic_fraud_freeze_triggered ? '#FDE8E8' : '#E7F6EC', color: result.automatic_fraud_freeze_triggered ? '#B42318' : '#157A3B' }}>
            {result.automatic_fraud_freeze_triggered ? <Snowflake size={32} /> : <CheckCircle2 size={32} />}
          </span>
          <h1 className="t-title mt-4">{result.automatic_fraud_freeze_triggered ? 'Escrow frozen' : 'Report received'}</h1>
          <p className="t-body muted mt-1">{result.automatic_fraud_freeze_triggered
            ? 'Enough verified guests reported this venue. The host’s payout is frozen and refunds will be issued.'
            : 'Thanks. If enough verified guests report the same, escrow freezes automatically. Admins also review every report.'}</p>
          <dl className="card p-4 mt-5 text-left">
            <div className="kv"><dt>Photo check (EXIF)</dt><dd><span className={`badge ${exifOk ? 'going' : 'pending'}`}>{result.exif_status.replace(/_/g, ' ').toLowerCase()}</span></dd></div>
            <div className="kv"><dt>Distance from venue</dt><dd>{Math.round(result.distance_from_venue_meters)} m</dd></div>
            <div className="kv"><dt>Verified reporters</dt><dd>{result.current_dispute_count}</dd></div>
          </dl>
          <p className="t-xs muted mt-3 text-left">{result.exif_details}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="push">
      <PageBar title="Report venue" />
      <form onSubmit={submit} className="px-4 pt-2 pb-10 md:py-8 stg max-w-lg mx-auto">
        <div className="flex items-center gap-3">
          <Poster title={ticket.eventTitle} coverIndex={ticket.coverIndex} template={ticket.coverTemplate} showText={false} style={{ width: 56, height: 56, borderRadius: 12 }} />
          <div className="min-w-0"><span className="t-h ell">{ticket.eventTitle}</span><span className="t-sm muted ell">{dateTime(ticket.startTime)} · {ticket.venueName}</span></div>
        </div>

        <div className="alert-box err mt-5" style={{ background: '#FDECEA' }}>
          <ShieldAlert size={18} className="flex-none mt-px" />
          <div><b>Fake or empty venue?</b> Take a live photo from where you’re standing. We check the camera’s EXIF data and your GPS. When enough verified guests report it, the escrow freezes and everyone is refunded.</div>
        </div>

        <p className="lbl">Live photo</p>
        <label className="box tap block cursor-pointer overflow-hidden" style={{ borderStyle: photo ? 'solid' : 'dashed', borderWidth: 1.5 }}>
          {preview ? (
            <img src={preview} alt="Venue evidence preview" style={{ width: '100%', maxHeight: 280, objectFit: 'cover', display: 'block' }} />
          ) : (
            <span className="flex flex-col items-center justify-center gap-2 text-center" style={{ height: 168, background: 'var(--fill)' }}>
              <Camera size={26} />
              <span style={{ fontWeight: 600 }}>Open camera</span>
              <span className="t-xs muted">Original photos only; screenshots and edits are flagged</span>
            </span>
          )}
          <input type="file" accept="image/*" capture="environment" className="sr" onChange={onPhoto} />
        </label>

        <p className="lbl">Your location</p>
        <div className="box">
          <div className="box-r">
            <span className="tile ic"><MapPin size={20} /></span>
            <span className="flex-1 min-w-0">
              {loc ? <><span className="block" style={{ fontWeight: 600 }}>Location captured</span><span className="t-sm muted">±{Math.round(loc.accuracy)} m accuracy</span></>
                : <><span className="block" style={{ fontWeight: 600 }}>{geoLoading ? 'Finding you…' : 'Location needed'}</span><span className="t-sm muted">Allow location access in your browser</span></>}
            </span>
            <button type="button" className="mini-btn" onClick={locate} aria-label="Refresh location">{geoLoading ? <span className="mini-spin dark" /> : <RefreshCw size={18} />}</button>
          </div>
        </div>

        <label className="lbl" htmlFor="rv-text">What’s wrong?</label>
        <textarea id="rv-text" className="input" rows={4} value={text} onChange={(e) => setText(e.target.value)} required minLength={10} maxLength={2000}
                  placeholder="The address is a locked warehouse, nobody from the event is here…" />

        {error && <Alert className="mt-4">{error}</Alert>}
        <button type="submit" className="btn dark tap mt-6" disabled={submitting || !photo || !loc}>
          {submitting ? <span className="mini-spin" /> : <ShieldAlert size={18} />}Submit report
        </button>
        <p className="t-xs muted text-center mt-2">False reports are reviewed by admins and may lead to account action.</p>
      </form>
    </div>
  );
};
