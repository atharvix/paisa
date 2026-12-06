import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Lock, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { EventDetail, RegistrationQuestion, Ticket, TicketTier } from '../types';
import { Sheet, Poster, Alert, Avatar } from './ui';
import { priceLabel, inr, shortDate, timeShort } from '../lib/kaigi';

declare global {
  interface Window { Razorpay: any }
}

type Answer = string | string[] | boolean;
const PREFIX: Partial<Record<RegistrationQuestion['type'], string>> = {
  linkedin: 'linkedin.com/in/', github: 'github.com/', x: 'x.com/', instagram: 'instagram.com/'
};

const QuestionField: React.FC<{ q: RegistrationQuestion; value: Answer | undefined; onChange: (v: Answer) => void }> = ({ q, value, onChange }) => {
  const id = `rq-${q.id}`;
  const label = <label className="lbl" htmlFor={id}>{q.label}{q.required && <span style={{ color: '#B42318' }}> *</span>}</label>;
  if (q.type === 'checkbox' || q.type === 'terms') {
    return (
      <label className="check" htmlFor={id} style={{ paddingBottom: 4 }}>
        <input id={id} type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} required={q.required} />
        <span className="t-sm">{q.label}{q.required && <span style={{ color: '#B42318' }}> *</span>}</span>
      </label>
    );
  }
  if (q.type === 'one' || q.type === 'multi') {
    const multi = q.type === 'multi';
    const arr = Array.isArray(value) ? value : [];
    return (
      <fieldset>
        <legend className="lbl">{q.label}{q.required && <span style={{ color: '#B42318' }}> *</span>}</legend>
        <div className="ropts">
          {(q.options || []).map((o) => (
            <label key={o} className="ropt">
              <input type={multi ? 'checkbox' : 'radio'} name={id} checked={multi ? arr.includes(o) : value === o}
                     onChange={(e) => onChange(multi ? (e.target.checked ? [...arr, o] : arr.filter((x) => x !== o)) : o)} />
              <span>{o}</span>
            </label>
          ))}
        </div>
      </fieldset>
    );
  }
  if (q.type === 'long') {
    return <>{label}<textarea id={id} className="input" rows={3} maxLength={1000} value={(value as string) || ''} onChange={(e) => onChange(e.target.value)} required={q.required} /></>;
  }
  const prefix = PREFIX[q.type];
  if (prefix) {
    return (
      <>{label}
        <div className="pre-in"><span>{prefix}</span>
          <input id={id} value={(value as string) || ''} onChange={(e) => onChange(e.target.value)} required={q.required} maxLength={200} />
        </div>
      </>
    );
  }
  const inputType = q.type === 'phone' ? 'tel' : q.type === 'website' ? 'url' : 'text';
  return <>{label}<input id={id} type={inputType} className="input" value={(value as string) || ''} onChange={(e) => onChange(e.target.value)} required={q.required} maxLength={1000} placeholder={q.type === 'website' ? 'https://' : undefined} /></>;
};

interface Props {
  event: EventDetail;
  open: boolean;
  onClose: () => void;
  onDone: (t: Ticket) => void;
}

/**
 * Kaigi registration sheet: ticket radio, profile box, name + email, host questions,
 * "Show my profile to other guests", total, then RSVP / Request to Join / Pay (Razorpay escrow).
 */
export const RegistrationSheet: React.FC<Props> = ({ event, open, onClose, onDone }) => {
  const { user } = useAuth();
  const tiers = event.ticketTiers || [];
  const firstOpen = tiers.find((t) => t.availableSeats > 0) || tiers[0];
  const [tierId, setTierId] = useState<number | undefined>(firstOpen?.id);
  const [name, setName] = useState(user?.fullName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [showProfile, setShowProfile] = useState(true);
  const [step, setStep] = useState<'form' | 'paying' | 'requested'>('form');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      const nextTier = (event.ticketTiers || []).find((t) => t.availableSeats > 0) || (event.ticketTiers || [])[0];
      setTierId(nextTier?.id);
      setStep('form');
      setError(null);
      setBusy(false);
      setName(user?.fullName || '');
      setEmail(user?.email || '');
    }
  }, [open, event.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const tier: TicketTier | undefined = useMemo(() => tiers.find((t) => t.id === tierId), [tiers, tierId]);
  const paid = Number(tier?.price || 0) > 0;
  const approval = !paid && !!event.requiresApproval;
  const questions = event.registrationQuestions || [];
  const cta = approval ? 'Request to Join' : paid ? `Pay ${inr(tier?.price)}` : 'Register';

  const missing = questions.filter((q) => {
    if (!q.required) return false;
    const v = answers[q.id];
    if (q.type === 'checkbox' || q.type === 'terms') return v !== true;
    if (q.type === 'multi') return !Array.isArray(v) || v.length === 0;
    return !v || String(v).trim() === '';
  });

  const payload = () => ({
    attendeeName: name.trim(),
    attendeeEmail: email.trim(),
    answers,
    showProfile
  });

  const finish = (t: Ticket) => {
    if (t.status === 'PENDING_APPROVAL') { setStep('requested'); onDone(t); return; }
    onDone(t);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tier) return;
    if (!name.trim() || !email.trim()) { setError('Please enter your name and email.'); return; }
    if (tier.availableSeats <= 0) { setError(`${tier.name} is full.`); return; }
    if (missing.length) { setError(`Please answer: ${missing[0].label}`); return; }
    setBusy(true);
    setError(null);

    if (!paid) {
      const res = await api.register_(event.id, { ticketTierId: tier.id, ...payload(), idempotencyKey: crypto.randomUUID() });
      setBusy(false);
      if (res.success && res.data) finish(res.data);
      else setError(res.message || 'Registration failed');
      return;
    }

    // Paid tier: lock the seat, collect payment, money goes to the escrow pool.
    const key = crypto.randomUUID();
    const init = await api.initiateCheckout(event.id, tier.id, key, payload());
    if (!init.success || !init.data) { setBusy(false); setError(init.message || 'Could not reserve a seat. The tier may be sold out.'); return; }
    const order = init.data;
    const verify = async (orderId: string, paymentId: string, signature: string) => {
      const res = await api.verifyPayment(orderId, paymentId, signature, key, { ticketTierId: tier.id, eventId: event.id, ...payload() });
      setBusy(false);
      if (res.success && res.data) finish(res.data);
      else { setStep('form'); setError(res.message || 'Payment verification failed'); }
    };

    const simulated = String(order.razorpayOrderId || '').startsWith('order_sim_') || typeof window.Razorpay === 'undefined';
    if (simulated) {
      setStep('paying');
      setTimeout(() => verify(order.razorpayOrderId, `pay_sim_${crypto.randomUUID().slice(0, 10)}`, `sig_sim_${crypto.randomUUID().slice(0, 10)}`), 1200);
      return;
    }
    const rzp = new window.Razorpay({
      key: order.keyId,
      amount: Math.round(Number(order.amount) * 100),
      currency: order.currency || 'INR',
      name: 'Veritix escrow',
      description: `${tier.name} · ${event.title}`,
      order_id: order.razorpayOrderId,
      handler: (r: any) => { setStep('paying'); verify(r.razorpay_order_id, r.razorpay_payment_id, r.razorpay_signature); },
      prefill: { name, email, contact: user?.phone || '' },
      theme: { color: '#131517' },
      modal: { ondismiss: () => setBusy(false) }
    });
    rzp.on('payment.failed', (r: any) => { setError(r.error?.description || 'Payment failed'); setBusy(false); });
    rzp.open();
  };

  const title = approval ? 'Request to Join' : 'Register';

  if (step === 'paying') {
    return (
      <Sheet open={open} onClose={() => {}} title={title}>
        <div className="enter-f flex flex-col items-center justify-center gap-3 text-center" style={{ minHeight: 320 }} role="status">
          <div className="spin" aria-hidden="true" />
          <span className="t-h">Confirming payment</span>
          <span className="t-sm muted">{inr(tier?.price)} is being locked in escrow</span>
        </div>
      </Sheet>
    );
  }

  if (step === 'requested') {
    return (
      <Sheet open={open} onClose={onClose} title={title}>
        <div className="enter-f flex flex-col items-center gap-2 text-center" style={{ padding: '24px 12px 12px' }}>
          <span className="av" style={{ width: 64, height: 64, background: '#FFF3E0', color: '#9A5B00' }}><Clock size={28} /></span>
          <span className="t-title mt-2">Request sent</span>
          <span className="t-body muted">You’ll hear back from the host. We’ll notify you in the app and by email.</span>
          <button type="button" className="btn light tap mt-5" onClick={onClose}>Done</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open={open} onClose={onClose} title={title} tall
           footer={
             <>
               <div className="flex justify-between items-baseline mb-3">
                 <span className="t-sm muted">Total · all fees included</span>
                 <span className="t-h">{priceLabel(tier?.price)}</span>
               </div>
               <button type="submit" form="reg-form" className="btn dark tap" disabled={busy || !tier || tier.availableSeats <= 0}>
                 {busy ? <span className="mini-spin" /> : paid ? <Lock size={17} /> : null}{cta}
               </button>
               {paid && <p className="t-xs muted text-center mt-2 flex items-center justify-center gap-1"><ShieldCheck size={13} /> Paid tickets are held in escrow until 12h after the event</p>}
             </>
           }>
      <form id="reg-form" onSubmit={submit} className="enter-f">
        <div className="flex items-center gap-3">
          <Poster title={event.title} coverIndex={event.coverIndex} template={event.coverTemplate} showText={false} style={{ width: 56, height: 56, borderRadius: 10 }} />
          <div className="min-w-0">
            <span className="t-h ell">{event.title}</span>
            <span className="t-sm muted ell">{shortDate(event.startTime)} · {timeShort(event.startTime)} · {event.venueName}</span>
          </div>
        </div>

        <p className="lbl">Ticket</p>
        <div className="flex flex-col gap-2" role="radiogroup" aria-label="Ticket">
          {tiers.map((t) => {
            const sel = t.id === tierId;
            const full = t.availableSeats <= 0;
            const sub = Number(t.price) > 0 ? 'Escrow protected' : event.requiresApproval ? 'Host approves guests' : 'Free';
            return (
              <button key={t.id} type="button" role="radio" aria-checked={sel} disabled={full}
                      className={`box tap ${sel ? 'sel' : ''}`} onClick={() => setTierId(t.id)} style={full ? { opacity: .5 } : undefined}>
                <div className="box-r">
                  <span aria-hidden="true" style={{ width: 20, height: 20, borderRadius: '50%', border: sel ? '6px solid #131517' : '1.6px solid #B8BABD', flex: 'none' }} />
                  <div className="flex-1 min-w-0">
                    <span className="t-h" style={{ fontSize: 15.5 }}>{t.name}</span>
                    <span className="t-sm muted">{full ? 'Sold out' : `${sub} · ${t.availableSeats} left`}</span>
                  </div>
                  <span className="t-h" style={{ fontSize: 15.5 }}>{priceLabel(t.price)}</span>
                </div>
              </button>
            );
          })}
        </div>

        <p className="lbl">Your profile</p>
        <div className="box">
          <div className="box-r">
            <Avatar name={name || user?.fullName} colorIndex={user?.id || 0} size={40} />
            <div className="flex-1 min-w-0">
              <span className="t-h ell" style={{ fontSize: 15.5 }}>{name || 'Your name'}</span>
              <span className="t-sm muted ell">{email || 'Email for your ticket'}</span>
            </div>
          </div>
        </div>
        <label className="lbl" htmlFor="reg-name">Name</label>
        <input id="reg-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} autoComplete="name" />
        <label className="lbl" htmlFor="reg-email">Email</label>
        <input id="reg-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={255} autoComplete="email" />
        <p className="t-xs muted mt-2">Your confirmation and reminders go here.</p>

        {questions.length > 0 && (
          <>
            <p className="ce-sec" style={{ marginTop: 26 }}>Questions from the host</p>
            {questions.map((q) => (
              <QuestionField key={q.id} q={q} value={answers[q.id]} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
            ))}
          </>
        )}

        <label className="check" style={{ marginTop: 8 }}>
          <input type="checkbox" checked={showProfile} onChange={(e) => setShowProfile(e.target.checked)} />
          <span className="t-sm">Show my profile to other guests</span>
        </label>

        {error && <Alert className="mt-2">{error}</Alert>}
      </form>
    </Sheet>
  );
};
