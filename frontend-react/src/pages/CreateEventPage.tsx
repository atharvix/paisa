import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import rehypeSanitize from 'rehype-sanitize';
import {
  Plus, Trash2, MapPin, Eye, PenLine, Type, AlignLeft, CircleDot, ListChecks, CheckSquare, FileCheck2,
  Linkedin, Github, AtSign, Instagram, Globe, Phone, Building2, BadgeInfo, X
} from 'lucide-react';
import { api } from '../services/api';
import type { QuestionType, RegistrationQuestion } from '../types';
import { StudioLayout } from '../components/Studio';
import { Alert, Poster, Switch, useToast } from '../components/ui';
import { CATEGORIES, COVERS, TEMPLATES, dayNum, monthShort } from '../lib/kaigi';

interface TierInput { name: string; price: number; totalCapacity: number }

const VENUE_PRESETS = [
  { name: 'Nimhans Convention Centre, Bengaluru', lat: 12.9392231, lon: 77.5956742, address: 'Hosur Main Rd, Lakkasandra, Bengaluru, Karnataka 560029' },
  { name: 'Jio World Convention Centre, Mumbai', lat: 19.0645210, lon: 72.8682100, address: 'G Block BKC, Bandra Kurla Complex, Mumbai, Maharashtra 400051' },
  { name: 'Bharat Mandapam (Pragati Maidan), Delhi', lat: 28.6186100, lon: 77.2422300, address: 'Pragati Maidan, New Delhi, Delhi 110001' },
  { name: 'HICC Novotel, Hyderabad', lat: 17.4725100, lon: 78.3728200, address: 'Novotel & HICC Complex, Kondapur, Hyderabad, Telangana 500081' }
];

const Q_TYPES: { type: QuestionType; label: string; icon: React.ReactNode }[] = [
  { type: 'short', label: 'Short answer', icon: <Type size={16} /> },
  { type: 'long', label: 'Paragraph', icon: <AlignLeft size={16} /> },
  { type: 'one', label: 'Single choice', icon: <CircleDot size={16} /> },
  { type: 'multi', label: 'Multiple choice', icon: <ListChecks size={16} /> },
  { type: 'checkbox', label: 'Checkbox', icon: <CheckSquare size={16} /> },
  { type: 'terms', label: 'Terms', icon: <FileCheck2 size={16} /> },
  { type: 'company', label: 'Company', icon: <Building2 size={16} /> },
  { type: 'title', label: 'Job title', icon: <BadgeInfo size={16} /> },
  { type: 'linkedin', label: 'LinkedIn', icon: <Linkedin size={16} /> },
  { type: 'github', label: 'GitHub', icon: <Github size={16} /> },
  { type: 'x', label: 'X', icon: <AtSign size={16} /> },
  { type: 'instagram', label: 'Instagram', icon: <Instagram size={16} /> },
  { type: 'website', label: 'Website', icon: <Globe size={16} /> },
  { type: 'phone', label: 'Phone', icon: <Phone size={16} /> }
];
const DEFAULT_LABEL: Partial<Record<QuestionType, string>> = {
  company: 'Company', title: 'Job title', linkedin: 'LinkedIn profile', github: 'GitHub username', x: 'X handle',
  instagram: 'Instagram handle', website: 'Website', phone: 'Phone number', terms: 'I agree to the event’s terms'
};

const DEFAULT_DESC = `Tell guests what to expect.\n\n### Agenda\n- Doors open and introductions\n- Talks and demos\n- Networking\n\n> Paid tickets stay in Veritix escrow until 12 hours after the event ends.`;

export const CreateEventPage: React.FC = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState(DEFAULT_DESC);
  const [preview, setPreview] = useState(false);
  const [venueName, setVenueName] = useState('');
  const [venueAddress, setVenueAddress] = useState('');
  const [lat, setLat] = useState(12.9392231);
  const [lon, setLon] = useState(77.5956742);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [proofUrl, setProofUrl] = useState('');
  const [tiers, setTiers] = useState<TierInput[]>([{ name: 'General', price: 0, totalCapacity: 100 }]);
  const [requiresApproval, setRequiresApproval] = useState(false);
  const [coverIndex, setCoverIndex] = useState(0);
  const [template, setTemplate] = useState<string | null>(null);
  const [questions, setQuestions] = useState<RegistrationQuestion[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasFree = tiers.some((t) => Number(t.price) === 0);
  const parsedStart = startTime ? new Date(startTime) : null;
  const dateText = parsedStart && !Number.isNaN(parsedStart.getTime())
    ? `${dayNum(parsedStart.toISOString())} ${monthShort(parsedStart.toISOString())}`
    : undefined;
  const posterTitle = title || 'Your event';

  const preset = (p: typeof VENUE_PRESETS[0]) => { setVenueName(p.name); setVenueAddress(p.address); setLat(p.lat); setLon(p.lon); };
  const setTier = (i: number, patch: Partial<TierInput>) => setTiers((xs) => xs.map((t, j) => (j === i ? { ...t, ...patch } : t)));

  const addQuestion = (type: QuestionType) => {
    const q: RegistrationQuestion = {
      id: `new${Date.now()}`, type, label: DEFAULT_LABEL[type] || '', required: type === 'terms',
      options: type === 'one' || type === 'multi' ? ['Option 1', 'Option 2'] : undefined
    };
    setQuestions((qs) => [...qs, q]);
    setAddOpen(false);
  };
  const setQ = (i: number, patch: Partial<RegistrationQuestion>) => setQuestions((qs) => qs.map((q, j) => (j === i ? { ...q, ...patch } : q)));

  const typeMeta = useMemo(() => Object.fromEntries(Q_TYPES.map((t) => [t.type, t])), []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!tiers.length) { setError('Add at least one ticket tier.'); return; }
    if (requiresApproval && !hasFree) { setError('Host approval applies to free RSVP tiers. Add a free tier or turn approval off.'); return; }
    if (new Date(endTime) <= new Date(startTime)) { setError('The event must end after it starts.'); return; }
    const badQ = questions.find((q) => !q.label.trim() || ((q.type === 'one' || q.type === 'multi') && (q.options || []).filter((o) => o.trim()).length < 2));
    if (badQ) { setError('Every question needs a label, and choice questions need at least two options.'); return; }
    setLoading(true);
    const res = await api.createEvent({
      title, descriptionMarkdown: description, venueName, venueAddress, venueLatitude: lat, venueLongitude: lon,
      startTime: new Date(startTime).toISOString(), endTime: new Date(endTime).toISOString(), venueBookingProofUrl: proofUrl,
      ticketTiers: tiers.map((t) => ({ name: t.name, price: Number(t.price) || 0, totalCapacity: Number(t.totalCapacity) })),
      requiresApproval, coverIndex, coverTemplate: template, category: category || null,
      registrationQuestions: questions.map(({ id, ...q }) => ({ ...q, options: q.options?.map((o) => o.trim()).filter(Boolean) }))
    });
    setLoading(false);
    if (res.success) { toast('Event submitted for compliance review'); navigate(`/host/events${res.data ? `?event=${res.data.id}` : ''}`); }
    else setError(res.message || 'Could not create the event');
  };

  return (
    <StudioLayout kind="host" title="New event" subtitle="Events go live after a quick compliance check of the venue booking. Followers are notified the moment it’s verified.">
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-[1fr_340px] pb-10">
        <div className="min-w-0 flex flex-col gap-4">
          <div className="card p-5">
            <label className="lbl" htmlFor="ce-title" style={{ marginTop: 0 }}>Event name</label>
            <input id="ce-title" className="input" required maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Bengaluru AI Builders Night" style={{ fontSize: 18, fontWeight: 600 }} />
            <p className="lbl">Category</p>
            <div className="flex flex-wrap gap-2">
              {CATEGORIES.map((c) => <button key={c} type="button" className={`chip tap ${category === c ? 'on' : ''}`} aria-pressed={category === c} onClick={() => setCategory(category === c ? '' : c)}>{c}</button>)}
            </div>
            <div className="grid sm:grid-cols-2 gap-x-3">
              <div><label className="lbl" htmlFor="ce-start">Starts</label><input id="ce-start" type="datetime-local" className="input" required value={startTime} onChange={(e) => setStartTime(e.target.value)} /></div>
              <div><label className="lbl" htmlFor="ce-end">Ends</label><input id="ce-end" type="datetime-local" className="input" required value={endTime} onChange={(e) => setEndTime(e.target.value)} /></div>
            </div>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="t-h">About</span>
              <button type="button" className="btn light sm tap" onClick={() => setPreview((p) => !p)}>{preview ? <><PenLine size={15} />Edit</> : <><Eye size={15} />Preview</>}</button>
            </div>
            {preview ? <div className="md mt-3" style={{ minHeight: 200 }}><ReactMarkdown rehypePlugins={[rehypeSanitize]}>{description}</ReactMarkdown></div>
              : <textarea className="input mt-3 t-mono" style={{ fontSize: 14 }} rows={10} value={description} onChange={(e) => setDescription(e.target.value)} aria-label="Description (Markdown)" />}
            <p className="t-xs muted mt-2">Markdown supported.</p>
          </div>

          <div className="card p-5">
            <span className="t-h flex items-center gap-2"><MapPin size={18} />Venue</span>
            <p className="t-sm muted mt-1">The coordinates power GPS check-in and fraud reports, so be precise.</p>
            <div className="flex flex-wrap gap-2 mt-3">
              {VENUE_PRESETS.map((p) => <button key={p.name} type="button" className={`chip tap ${venueName === p.name ? 'on' : ''}`} onClick={() => preset(p)}>{p.name.split(',')[0]}</button>)}
            </div>
            <label className="lbl" htmlFor="ce-vn">Venue name</label>
            <input id="ce-vn" className="input" required value={venueName} onChange={(e) => setVenueName(e.target.value)} />
            <label className="lbl" htmlFor="ce-va">Address</label>
            <input id="ce-va" className="input" required value={venueAddress} onChange={(e) => setVenueAddress(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <div><label className="lbl" htmlFor="ce-lat">Latitude</label><input id="ce-lat" type="number" step="any" className="input" required value={lat} onChange={(e) => setLat(Number(e.target.value))} /></div>
              <div><label className="lbl" htmlFor="ce-lon">Longitude</label><input id="ce-lon" type="number" step="any" className="input" required value={lon} onChange={(e) => setLon(Number(e.target.value))} /></div>
            </div>
            <label className="lbl" htmlFor="ce-proof">Venue booking proof URL</label>
            <input id="ce-proof" type="url" className="input" required value={proofUrl} onChange={(e) => setProofUrl(e.target.value)} placeholder="https://drive.example.com/booking-confirmation.pdf" />
            <p className="t-xs muted mt-1">Only compliance reviewers see this.</p>
          </div>

          <div className="card p-5">
            <div className="flex items-center justify-between gap-2"><span className="t-h">Tickets</span>
              <button type="button" className="btn light sm tap" onClick={() => setTiers((xs) => [...xs, { name: 'VIP', price: 999, totalCapacity: 50 }])}><Plus size={15} />Add tier</button>
            </div>
            <p className="t-sm muted mt-1">Free tiers are instant RSVPs. Paid tiers go through Razorpay and are held in escrow.</p>
            {tiers.map((t, i) => (
              <div key={i} className="flex items-center gap-2 mt-3 flex-wrap sm:flex-nowrap">
                <input className="input flex-1 min-w-[140px]" aria-label={`Tier ${i + 1} name`} required value={t.name} onChange={(e) => setTier(i, { name: e.target.value })} />
                <label className="price-in"><span className="cur">₹</span><input type="number" min={0} step="1" aria-label={`Tier ${i + 1} price`} value={t.price} onChange={(e) => setTier(i, { price: Number(e.target.value) })} /></label>
                <input type="number" min={1} className="input" style={{ width: 96 }} aria-label={`Tier ${i + 1} capacity`} value={t.totalCapacity} onChange={(e) => setTier(i, { totalCapacity: Number(e.target.value) })} />
                <button type="button" className="mini-btn" onClick={() => setTiers((xs) => xs.filter((_, j) => j !== i))} disabled={tiers.length <= 1} aria-label={`Remove tier ${i + 1}`}><Trash2 size={17} /></button>
              </div>
            ))}
            <div className="set-r mt-3" style={{ borderTop: '1px solid var(--line)' }}>
              <span className="set-l"><span className="block">Require approval</span><span className="t-sm muted">{hasFree ? 'You approve each free RSVP before they get a ticket' : 'Add a free tier to use approvals'}</span></span>
              <Switch checked={requiresApproval} onChange={setRequiresApproval} label="Require host approval" disabled={!hasFree} />
            </div>
          </div>

          <div className="card p-5">
            <span className="t-h">Registration questions</span>
            <p className="t-sm muted mt-1">Asked when someone registers. Up to 12. Name and email are always collected.</p>
            {questions.map((q, i) => (
              <div key={q.id} className="qcard">
                <div className="flex items-center justify-between">
                  <span className="qtype">{typeMeta[q.type]?.icon}{typeMeta[q.type]?.label}</span>
                  <button type="button" className="mini-btn" onClick={() => setQuestions((qs) => qs.filter((_, j) => j !== i))} aria-label="Remove question"><Trash2 size={16} /></button>
                </div>
                <input className="qin" value={q.label} onChange={(e) => setQ(i, { label: e.target.value })} placeholder="Question" aria-label="Question label" maxLength={200} />
                {(q.type === 'one' || q.type === 'multi') && (
                  <div className="mt-1">
                    {(q.options || []).map((o, k) => (
                      <div key={k} className="flex items-center gap-2">
                        <span className="muted">{q.type === 'one' ? <CircleDot size={14} /> : <CheckSquare size={14} />}</span>
                        <input className="qin sm" value={o} aria-label={`Option ${k + 1}`} onChange={(e) => setQ(i, { options: q.options!.map((x, m) => (m === k ? e.target.value : x)) })} />
                        <button type="button" className="mini-btn" onClick={() => setQ(i, { options: q.options!.filter((_, m) => m !== k) })} aria-label="Remove option" disabled={(q.options || []).length <= 2}><X size={15} /></button>
                      </div>
                    ))}
                    <button type="button" className="t-sm tlink mt-2" onClick={() => setQ(i, { options: [...(q.options || []), `Option ${(q.options || []).length + 1}`] })}>Add option</button>
                  </div>
                )}
                <div className="qreq"><span className="t-sm">Required</span><Switch checked={q.required} onChange={(v) => setQ(i, { required: v })} label="Required" /></div>
              </div>
            ))}
            {questions.length < 12 && (addOpen ? (
              <div className="qgrid mt-3">
                {Q_TYPES.map((t) => <button key={t.type} type="button" className="qadd tap" onClick={() => addQuestion(t.type)}><span className="qadd-i">{t.icon}</span>{t.label}</button>)}
              </div>
            ) : <button type="button" className="btn light sm tap mt-3" onClick={() => setAddOpen(true)}><Plus size={15} />Add question</button>)}
          </div>
        </div>

        <aside className="flex flex-col gap-4 lg:sticky lg:top-20 self-start w-full">
          <div className="card p-4">
            <Poster title={posterTitle} coverIndex={coverIndex} template={template} dateText={dateText} free={hasFree} label={category || undefined}
                    style={{ width: '100%', aspectRatio: '1', borderRadius: 14 }} />
            <p className="ce-sec">Shapes</p>
            <div className="tpls">
              {COVERS.map((c, i) => (
                <button key={c.name} type="button" className={`tpl tap ${template === null && coverIndex === i ? 'on' : ''}`} onClick={() => { setCoverIndex(i); setTemplate(null); }} aria-label={`Cover ${c.name}`}>
                  <Poster title="" coverIndex={i} showText={false} style={{ width: 52, height: 52, borderRadius: 10 }} />
                </button>
              ))}
            </div>
            <p className="ce-sec">Designed posters</p>
            <div className="tpls">
              {TEMPLATES.map((t) => (
                <button key={t.id} type="button" className={`tpl tap ${template === t.id ? 'on' : ''}`} onClick={() => setTemplate(t.id)}>
                  <Poster title={posterTitle} template={t.id} dateText={dateText} free={hasFree} style={{ width: 64, height: 64, borderRadius: 10 }} />
                  {t.name}
                </button>
              ))}
            </div>
          </div>
          {error && <Alert>{error}</Alert>}
          <button type="submit" className="btn dark tap" disabled={loading}>{loading && <span className="mini-spin" />}Submit for review</button>
        </aside>
      </form>
    </StudioLayout>
  );
};
