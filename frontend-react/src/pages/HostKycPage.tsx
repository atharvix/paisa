import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Clock, XCircle, Building2, CreditCard } from 'lucide-react';
import { api } from '../services/api';
import type { HostProfile } from '../types';
import { StudioLayout } from '../components/Studio';
import { Alert, Spinner, useToast } from '../components/ui';

const ENTITY_TYPES = [
  { v: 'INDIVIDUAL', l: 'Individual' },
  { v: 'PROPRIETORSHIP', l: 'Proprietorship' },
  { v: 'PARTNERSHIP', l: 'Partnership' },
  { v: 'PRIVATE_LIMITED', l: 'Private limited' },
  { v: 'PUBLIC_LIMITED', l: 'Public limited' }
];

export const HostKycPage: React.FC = () => {
  const toast = useToast();
  const [profile, setProfile] = useState<HostProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [f, setF] = useState({ panNumber: '', bankAccountNumber: '', bankIfsc: '', businessName: '', businessEntityType: 'INDIVIDUAL', kycDocumentUrl: '' });

  useEffect(() => {
    api.getMyKyc().then((r) => {
      if (r.success && r.data) {
        const d = r.data;
        setProfile(d);
        setF({ panNumber: d.panNumber || '', bankAccountNumber: d.bankAccountNumber || '', bankIfsc: d.bankIfsc || '', businessName: d.businessName || '',
               businessEntityType: d.businessEntityType || 'INDIVIDUAL', kycDocumentUrl: d.kycDocumentUrl || '' });
      }
    }).finally(() => setLoading(false));
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const r = await api.submitKyc(f);
    setSubmitting(false);
    if (r.success && r.data) { setProfile(r.data as HostProfile); toast('KYC submitted. Your payout account is linked'); }
    else setError(r.message || 'KYC submission failed');
  };

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const status = profile?.kycStatus;

  return (
    <StudioLayout kind="host" title="KYC & payouts" subtitle="Hosts verify PAN and bank details before selling tickets. Escrowed payouts go to this linked account 12 hours after each event.">
      {loading ? <Spinner /> : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px] pb-10">
          <form onSubmit={submit} className="card p-5 min-w-0">
            <span className="t-h flex items-center gap-2"><Building2 size={18} />Business</span>
            <label className="lbl" htmlFor="kyc-bn">Business or display name</label>
            <input id="kyc-bn" className="input" required value={f.businessName} onChange={set('businessName')} />
            <label className="lbl" htmlFor="kyc-et">Entity type</label>
            <select id="kyc-et" className="input" value={f.businessEntityType} onChange={set('businessEntityType')}>
              {ENTITY_TYPES.map((t) => <option key={t.v} value={t.v}>{t.l}</option>)}
            </select>
            <label className="lbl" htmlFor="kyc-pan">PAN</label>
            <input id="kyc-pan" className="input t-mono" required maxLength={10} value={f.panNumber}
                   onChange={(e) => setF({ ...f, panNumber: e.target.value.toUpperCase() })} placeholder="ABCDE1234F" />

            <span className="t-h flex items-center gap-2 mt-6"><CreditCard size={18} />Payout account</span>
            <label className="lbl" htmlFor="kyc-acc">Bank account number</label>
            <input id="kyc-acc" className="input t-mono" required inputMode="numeric" value={f.bankAccountNumber} onChange={set('bankAccountNumber')} />
            <label className="lbl" htmlFor="kyc-ifsc">IFSC</label>
            <input id="kyc-ifsc" className="input t-mono" required maxLength={11} value={f.bankIfsc} onChange={(e) => setF({ ...f, bankIfsc: e.target.value.toUpperCase() })} placeholder="HDFC0001234" />
            <label className="lbl" htmlFor="kyc-doc">KYC document URL</label>
            <input id="kyc-doc" className="input" type="url" required value={f.kycDocumentUrl} onChange={set('kycDocumentUrl')} placeholder="https://…" />
            {error && <Alert className="mt-4">{error}</Alert>}
            <button type="submit" className="btn dark tap mt-6" disabled={submitting}>{submitting && <span className="mini-spin" />}{profile ? 'Update KYC' : 'Submit KYC'}</button>
          </form>

          <aside className="flex flex-col gap-4 self-start">
            <div className="card p-5">
              <span className="t-sm muted">Status</span>
              {!profile ? (
                <p className="t-h mt-1">Not submitted</p>
              ) : (
                <div className="flex items-center gap-2 mt-1">
                  {status === 'VERIFIED' ? <ShieldCheck size={20} color="#157A3B" /> : status === 'REJECTED' ? <XCircle size={20} color="#B42318" /> : <Clock size={20} color="#9A5B00" />}
                  <span className="t-h">{status === 'VERIFIED' ? 'Verified' : status === 'REJECTED' ? 'Rejected' : 'Under review'}</span>
                </div>
              )}
              {profile?.rejectionReason && status === 'REJECTED' && <Alert className="mt-3">{profile.rejectionReason}</Alert>}
              {profile?.razorpayAccountId && <div className="kv mt-3"><dt>Linked account</dt><dd className="t-mono" style={{ fontSize: 13 }}>{profile.razorpayAccountId}</dd></div>}
              {status === 'VERIFIED' && <Link to="/host/create-event" className="btn dark sm tap mt-4" style={{ width: '100%' }}>Create an event</Link>}
            </div>
            <p className="t-xs muted">Your details are only visible to compliance reviewers and are used to set up split payouts through Razorpay Route.</p>
          </aside>
        </div>
      )}
    </StudioLayout>
  );
};
