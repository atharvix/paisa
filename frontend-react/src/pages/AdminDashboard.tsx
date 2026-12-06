import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ShieldCheck, CalendarCheck, ExternalLink } from 'lucide-react';
import { api } from '../services/api';
import type { EventDetail, HostProfile } from '../types';
import { StudioLayout } from '../components/Studio';
import { Empty, Poster, Spinner, useToast } from '../components/ui';
import { dateTime } from '../lib/kaigi';
import { eventPriceLabel } from '../components/EventCard';

export const AdminDashboard: React.FC = () => {
  const toast = useToast();
  const [kyc, setKyc] = useState<HostProfile[]>([]);
  const [events, setEvents] = useState<EventDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    const [k, e] = await Promise.all([api.getKycQueue(), api.getAdminEvents()]);
    if (k.success && k.data) setKyc(k.data);
    if (e.success && e.data) setEvents(e.data);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  const verifyKyc = async (p: HostProfile, approve: boolean) => {
    setBusy(`k${p.id}`);
    const r = await api.verifyKyc(p.id, approve);
    setBusy(null);
    if (r.success) { toast(`${p.businessName}: KYC ${approve ? 'approved' : 'rejected'}`); load(); } else toast(r.message || 'Action failed', true);
  };

  const verifyEvent = async (e: EventDetail, approve: boolean) => {
    setBusy(`e${e.id}`);
    const r = await api.verifyEvent(e.id, approve);
    setBusy(null);
    if (r.success) { toast(approve ? `“${e.title}” is live. Followers notified` : `“${e.title}” sent back to draft`); load(); } else toast(r.message || 'Action failed', true);
  };

  const pendingEvents = events.filter((e) => e.status === 'PENDING_VERIFICATION');

  return (
    <StudioLayout kind="admin" title="Verification queues" subtitle="Approve host KYC and venue bookings before ticket sales open."
                  actions={<button type="button" className="btn light sm tap" onClick={load}><RefreshCw size={16} />Refresh</button>}>
      {loading ? <Spinner /> : (
        <div className="grid gap-6 xl:grid-cols-2 pb-10">
          <section className="card p-5 min-w-0">
            <div className="flex items-center justify-between"><span className="t-h flex items-center gap-2"><ShieldCheck size={18} />Host KYC</span><span className="badge pending">{kyc.length} pending</span></div>
            {kyc.length === 0 ? <Empty icon={<ShieldCheck size={24} />} title="All caught up" body="No KYC submissions are waiting." /> : kyc.map((p) => (
              <div key={p.id} className="py-4" style={{ borderBottom: '1px solid var(--line)' }}>
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <span className="block" style={{ fontWeight: 600 }}>{p.businessName}</span>
                    <span className="t-sm muted">{p.businessEntityType.replace(/_/g, ' ').toLowerCase()}</span>
                  </div>
                  <div className="flex gap-2">
                    <button type="button" className="btn light sm tap" disabled={busy === `k${p.id}`} onClick={() => verifyKyc(p, false)}>Reject</button>
                    <button type="button" className="btn dark sm tap" disabled={busy === `k${p.id}`} onClick={() => verifyKyc(p, true)}>Approve</button>
                  </div>
                </div>
                <dl className="mt-2">
                  <div className="kv"><dt>PAN</dt><dd className="t-mono">{p.panNumber}</dd></div>
                  <div className="kv"><dt>Bank</dt><dd className="t-mono">{p.bankAccountNumber} · {p.bankIfsc}</dd></div>
                  {p.razorpayAccountId && <div className="kv"><dt>Linked account</dt><dd className="t-mono">{p.razorpayAccountId}</dd></div>}
                  {p.kycDocumentUrl && <div className="kv"><dt>Document</dt><dd><a className="tlink" href={p.kycDocumentUrl} target="_blank" rel="noopener noreferrer">Open</a></dd></div>}
                </dl>
              </div>
            ))}
          </section>

          <section className="card p-5 min-w-0">
            <div className="flex items-center justify-between"><span className="t-h flex items-center gap-2"><CalendarCheck size={18} />Events</span><span className="badge pending">{pendingEvents.length} pending</span></div>
            {pendingEvents.length === 0 ? <Empty icon={<CalendarCheck size={24} />} title="No events to review" /> : pendingEvents.map((e) => (
              <div key={e.id} className="py-4 flex gap-3" style={{ borderBottom: '1px solid var(--line)' }}>
                <Poster title={e.title} coverIndex={e.coverIndex} template={e.coverTemplate} showText={false} style={{ width: 64, height: 64, borderRadius: 12, flex: 'none' }} />
                <div className="min-w-0 flex-1">
                  <Link to={`/events/${e.id}`} className="block ell tap" style={{ fontWeight: 600 }}>{e.title}</Link>
                  <span className="t-sm muted block">{e.hostBusinessName || e.hostName} · {dateTime(e.startTime)}</span>
                  <span className="t-sm muted block ell">{e.venueName} · {e.venueLatitude}, {e.venueLongitude}</span>
                  <span className="t-sm muted block">{eventPriceLabel(e)}{e.requiresApproval ? ' · approval RSVP' : ''}</span>
                  <div className="flex gap-2 mt-3 flex-wrap">
                    {e.venueBookingProofUrl && <a className="btn outline sm tap" href={e.venueBookingProofUrl} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} />Booking proof</a>}
                    <button type="button" className="btn light sm tap" disabled={busy === `e${e.id}`} onClick={() => verifyEvent(e, false)}>Send back</button>
                    <button type="button" className="btn dark sm tap" disabled={busy === `e${e.id}`} onClick={() => verifyEvent(e, true)}>Verify & go live</button>
                  </div>
                </div>
              </div>
            ))}
          </section>
        </div>
      )}
    </StudioLayout>
  );
};
