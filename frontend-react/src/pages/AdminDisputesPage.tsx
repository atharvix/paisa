import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Scale, MapPin, Camera, ExternalLink } from 'lucide-react';
import { api } from '../services/api';
import type { VenueDispute } from '../types';
import { StudioLayout } from '../components/Studio';
import { Empty, Spinner, useToast } from '../components/ui';
import { relTime } from '../lib/kaigi';

const EXIF_BADGE: Record<VenueDispute['exifValidationStatus'], string> = {
  VERIFIED_VALID: 'going', SUSPECT_METADATA_MISSING: 'pending', TAMPERED_TIMESTAMPS: 'danger'
};
const STATUS_BADGE: Record<VenueDispute['status'], string> = {
  PENDING_REVIEW: 'pending', RESOLVED_SCAM_CONFIRMED: 'danger', DISMISSED_FALSE_REPORT: 'past'
};

export const AdminDisputesPage: React.FC = () => {
  const toast = useToast();
  const [disputes, setDisputes] = useState<VenueDispute[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<number | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});

  const load = () => { setLoading(true); api.getDisputes().then((r) => r.success && r.data && setDisputes(r.data)).finally(() => setLoading(false)); };
  useEffect(load, []);

  const byEvent = useMemo(() => {
    const m = new Map<number, VenueDispute[]>();
    disputes.forEach((d) => m.set(d.eventId, [...(m.get(d.eventId) || []), d]));
    return [...m.entries()];
  }, [disputes]);

  const act = async (eventId: number, action: 'FORCE_FREEZE_AND_REFUND' | 'DISMISS_DISPUTE_AND_RELEASE') => {
    const msg = action === 'FORCE_FREEZE_AND_REFUND' ? 'Freeze escrow and refund every guest for this event?' : 'Dismiss these reports and allow the payout to release?';
    if (!window.confirm(msg)) return;
    setBusy(eventId);
    const r = await api.disputeAction(eventId, action, notes[eventId]);
    setBusy(null);
    if (r.success) { toast(action === 'FORCE_FREEZE_AND_REFUND' ? 'Escrow frozen, refunds issued' : 'Reports dismissed'); load(); }
    else toast(r.message || 'Action failed', true);
  };

  return (
    <StudioLayout kind="admin" title="Venue disputes" subtitle="Guest reports with live GPS and EXIF-checked photos. Freeze to refund everyone, or dismiss to release the payout.">
      {loading ? <Spinner /> : byEvent.length === 0 ? <Empty icon={<Scale size={26} />} title="No disputes" body="Reports from guests at a venue will appear here." /> : (
        <div className="flex flex-col gap-4 pb-10">
          {byEvent.map(([eventId, list]) => {
            const open = list.some((d) => d.status === 'PENDING_REVIEW');
            return (
              <section key={eventId} className="card p-5">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <Link to={`/events/${eventId}`} className="t-h tap">Event #{eventId}</Link>
                    <span className="t-sm muted block">{list.length} report{list.length === 1 ? '' : 's'} · {list.filter((d) => d.exifValidationStatus === 'VERIFIED_VALID').length} with valid EXIF</span>
                  </div>
                  {open && (
                    <div className="flex gap-2 flex-wrap">
                      <button type="button" className="btn light sm tap" disabled={busy === eventId} onClick={() => act(eventId, 'DISMISS_DISPUTE_AND_RELEASE')}>Dismiss & release</button>
                      <button type="button" className="btn sm tap" style={{ background: '#B42318', color: '#fff' }} disabled={busy === eventId} onClick={() => act(eventId, 'FORCE_FREEZE_AND_REFUND')}>Freeze & refund</button>
                    </div>
                  )}
                </div>
                {open && <input className="input mt-3" placeholder="Admin notes (optional)" value={notes[eventId] || ''} onChange={(e) => setNotes({ ...notes, [eventId]: e.target.value })} aria-label="Admin notes" />}
                <div className="grid gap-3 md:grid-cols-2 mt-4">
                  {list.map((d) => (
                    <div key={d.id} className="box p-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`badge ${EXIF_BADGE[d.exifValidationStatus]}`}><Camera size={12} />{d.exifValidationStatus.replace(/_/g, ' ').toLowerCase()}</span>
                        <span className={`badge ${STATUS_BADGE[d.status]}`}>{d.status.replace(/_/g, ' ').toLowerCase()}</span>
                        <span className="t-xs muted ml-auto">{relTime(d.createdAt)}</span>
                      </div>
                      <p className="t-sm mt-2">{d.reportText}</p>
                      <dl className="mt-2">
                        <div className="kv"><dt className="flex items-center gap-1"><MapPin size={13} />Distance</dt><dd>{Math.round(d.distanceFromVenueMeters)} m (±{Math.round(d.gpsAccuracyMeters)} m)</dd></div>
                        {(d.exifCameraMake || d.exifCameraModel) && <div className="kv"><dt>Camera</dt><dd>{[d.exifCameraMake, d.exifCameraModel].filter(Boolean).join(' ')}</dd></div>}
                        {d.exifCaptureTime && <div className="kv"><dt>Captured</dt><dd>{new Date(d.exifCaptureTime).toLocaleString('en-IN')}</dd></div>}
                      </dl>
                      {d.photoUrl && <a className="t-sm tlink inline-flex items-center gap-1 mt-2" href={d.photoUrl.startsWith('http') ? d.photoUrl : `${api.pythonBase}${d.photoUrl}`} target="_blank" rel="noopener noreferrer"><ExternalLink size={13} />View photo</a>}
                      {d.adminNotes && <p className="t-xs muted mt-2">Notes: {d.adminNotes}</p>}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </StudioLayout>
  );
};
