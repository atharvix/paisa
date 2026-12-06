/* Kaigi design tokens, poster engine (COVERS + designPoster) and formatting helpers. */

export type CoverShape = 'ring' | 'half' | 'circle' | 'bars' | 'square' | 'dots';
export interface Cover { name: string; bg: string; ac: string; shape: CoverShape }

export const COVERS: Cover[] = [
  { name: 'Lavender', bg: '#ECE7FF', ac: '#C3B4F7', shape: 'ring' },
  { name: 'Mint', bg: '#E1F5EC', ac: '#A9DEC6', shape: 'half' },
  { name: 'Peach', bg: '#FFEADB', ac: '#F8C7A3', shape: 'circle' },
  { name: 'Sky', bg: '#E3EEFF', ac: '#B3CDF6', shape: 'bars' },
  { name: 'Butter', bg: '#FFF5D1', ac: '#F2DC8A', shape: 'square' },
  { name: 'Blush', bg: '#FDE6EE', ac: '#F3B5CA', shape: 'circle' },
  { name: 'Sage', bg: '#EAF0E3', ac: '#C2D4AE', shape: 'dots' },
  { name: 'Stone', bg: '#F1EFEA', ac: '#D8D3C8', shape: 'bars' }
];

export const cover = (i?: number | null): Cover => COVERS[(((i ?? 0) % 8) + 8) % 8];

export interface Palette { name: string; bg: string; ink: string; acc: string; soft: string; dark?: boolean }
export const PAL: Palette[] = [
  { name: 'Lavender', bg: '#E6DEFF', ink: '#24145F', acc: '#6B4EE6', soft: '#B9A8FF' },
  { name: 'Sky', bg: '#DCEBFF', ink: '#12336B', acc: '#2F6FE0', soft: '#A9C8F5' },
  { name: 'Mint', bg: '#D9F2E4', ink: '#1F5A3D', acc: '#2FA36B', soft: '#A5DCBF' },
  { name: 'Lime', bg: '#EAF7C6', ink: '#2C4A08', acc: '#6BA00E', soft: '#C9E48C' },
  { name: 'Butter', bg: '#FFEFC2', ink: '#4A2E0A', acc: '#E8930C', soft: '#F5D98A' },
  { name: 'Peach', bg: '#FFE3D3', ink: '#6B2A0E', acc: '#F0703B', soft: '#F8BE9C' },
  { name: 'Blush', bg: '#FFE0EA', ink: '#6B1033', acc: '#E0487A', soft: '#F5AFC6' },
  { name: 'Sand', bg: '#F3EBDD', ink: '#3D2B16', acc: '#B5793A', soft: '#E0CDAE' },
  { name: 'Ink', bg: '#16161A', ink: '#F5F3EE', acc: '#B9A8FF', soft: '#34343E', dark: true },
  { name: 'Plum', bg: '#2A1338', ink: '#FFE9F7', acc: '#FF7AC6', soft: '#4A2560', dark: true },
  { name: 'Terminal', bg: '#0E1A13', ink: '#7CF2A7', acc: '#7CF2A7', soft: '#1F3A2A', dark: true },
  { name: 'Blueprint', bg: '#1D3BBF', ink: '#FFFFFF', acc: '#9FD3FF', soft: '#3E5BD8', dark: true }
];

interface PosterFont { id: string; fam: string; w: number; ls: string; f: number; base: number; italic?: boolean }
const FONTS: PosterFont[] = [
  { id: 'bold', fam: "'Inter',sans-serif", w: 900, ls: '-.045em', f: .6, base: 15 },
  { id: 'display', fam: "'Bricolage Grotesque','Inter',sans-serif", w: 800, ls: '-.04em', f: .56, base: 15.5 },
  { id: 'serif', fam: "'Instrument Serif',Georgia,serif", w: 400, ls: '-.02em', f: .43, base: 17, italic: true },
  { id: 'mono', fam: "'Space Mono',ui-monospace,monospace", w: 700, ls: '-.03em', f: .64, base: 11.5 }
];

export interface PosterTemplate {
  id: string; name: string; pal: number; font: string; size: 's' | 'm' | 'l'; upper: boolean;
  align: 'left' | 'center' | 'right'; pos: 'top' | 'middle' | 'bottom'; tilt: boolean;
  bg: 'plain' | 'gradient' | 'grid' | 'dots' | 'rays' | 'waves'; art: string; artSize: 's' | 'm' | 'l';
  label: string; sticker: 'off' | 'date' | 'free' | 'seats'; shape: 'circle' | 'burst'; frame: boolean;
}

export const TEMPLATES: PosterTemplate[] = [
  { id: 'sticker', name: 'Sticker', pal: 0, font: 'bold', size: 'm', upper: true, align: 'left', pos: 'top', tilt: true, bg: 'plain', art: 'robot', artSize: 'l', label: 'Meetup', sticker: 'date', shape: 'circle', frame: false },
  { id: 'billboard', name: 'Billboard', pal: 1, font: 'bold', size: 'l', upper: true, align: 'left', pos: 'bottom', tilt: false, bg: 'gradient', art: 'rocket', artSize: 'm', label: 'Demo day', sticker: 'date', shape: 'burst', frame: false },
  { id: 'editorial', name: 'Editorial', pal: 8, font: 'serif', size: 'm', upper: false, align: 'left', pos: 'top', tilt: false, bg: 'plain', art: 'mic', artSize: 'm', label: 'Talk', sticker: 'off', shape: 'circle', frame: true },
  { id: 'terminal', name: 'Terminal', pal: 10, font: 'mono', size: 'm', upper: true, align: 'left', pos: 'top', tilt: false, bg: 'grid', art: 'code', artSize: 'l', label: 'Hackathon', sticker: 'free', shape: 'burst', frame: false },
  { id: 'sunrise', name: 'Sunrise', pal: 5, font: 'display', size: 'm', upper: false, align: 'center', pos: 'bottom', tilt: false, bg: 'rays', art: 'chai', artSize: 'm', label: 'Social', sticker: 'date', shape: 'circle', frame: false },
  { id: 'blueprint', name: 'Blueprint', pal: 11, font: 'mono', size: 'l', upper: true, align: 'center', pos: 'middle', tilt: false, bg: 'grid', art: 'cloud', artSize: 'l', label: 'Workshop', sticker: 'off', shape: 'circle', frame: true },
  { id: 'pop', name: 'Pop', pal: 6, font: 'display', size: 'l', upper: false, align: 'right', pos: 'top', tilt: true, bg: 'dots', art: 'spark', artSize: 'm', label: 'Meetup', sticker: 'seats', shape: 'burst', frame: false },
  { id: 'fresh', name: 'Fresh', pal: 2, font: 'bold', size: 'm', upper: true, align: 'center', pos: 'top', tilt: false, bg: 'waves', art: 'laptop', artSize: 'm', label: 'Workshop', sticker: 'off', shape: 'circle', frame: false },
  { id: 'gold', name: 'Gold', pal: 4, font: 'serif', size: 'l', upper: false, align: 'center', pos: 'middle', tilt: false, bg: 'rays', art: 'trophy', artSize: 'l', label: 'Hackathon', sticker: 'date', shape: 'burst', frame: true },
  { id: 'night', name: 'Night', pal: 9, font: 'display', size: 'm', upper: false, align: 'left', pos: 'bottom', tilt: false, bg: 'gradient', art: 'spark', artSize: 'l', label: 'Conference', sticker: 'date', shape: 'circle', frame: false }
];

export const CATEGORIES = ['Tech', 'AI', 'Design', 'Startups', 'Music', 'Food', 'Wellness', 'Community'];

const BURST = 'polygon(' + Array.from({ length: 32 }, (_, i) => {
  const a = (i / 32) * Math.PI * 2, r = i % 2 ? 42 : 50;
  return (50 + r * Math.cos(a)).toFixed(1) + '% ' + (50 + r * Math.sin(a)).toFixed(1) + '%';
}).join(',') + ')';

export const esc = (s: unknown): string =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

/** Splits a title into two balanced lines, like the prototype. */
export const posterText = (name: string): string => {
  const w = String(name).trim().split(/\s+/).filter(Boolean);
  if (w.length <= 1) return w[0] || '';
  if (w.length > 8) return posterText(w.slice(0, 8).join(' ') + '…');
  const k = Math.ceil(w.length / 2);
  return w.slice(0, k).join(' ') + '\n' + w.slice(k).join(' ');
};

function artSVG(kind: string, P: Palette, w: number, pos: string): string {
  const st = 'position:absolute;' + pos + ';width:' + w + 'cqw;height:auto';
  const K = P.ink, W = P.dark ? P.soft : '#fff', F = P.dark ? '#0B0B0E' : K;
  const S = (vb: string, body: string) => '<svg style="' + st + '" viewBox="' + vb + '" aria-hidden="true">' + body + '</svg>';
  switch (kind) {
    case 'robot': return S('0 0 118 110', `<path d="M59 6v14" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/><circle cx="59" cy="7" r="6" fill="#FFD84D" stroke="${K}" stroke-width="3"/><rect x="14" y="22" width="90" height="66" rx="20" fill="${W}" stroke="${K}" stroke-width="3.5"/><rect x="26" y="36" width="66" height="34" rx="12" fill="${F}"/><circle cx="44" cy="53" r="6" fill="#8FF0C6"/><circle cx="74" cy="53" r="6" fill="#8FF0C6"/><rect x="2" y="44" width="12" height="22" rx="5" fill="${P.soft}" stroke="${K}" stroke-width="3"/><rect x="104" y="44" width="12" height="22" rx="5" fill="${P.soft}" stroke="${K}" stroke-width="3"/><path d="M34 88h50v22H34z" fill="${P.soft}" stroke="${K}" stroke-width="3"/>`);
    case 'rocket': return S('0 0 100 124', `<path d="M50 6c18 14 24 38 18 66H32C26 44 32 20 50 6z" fill="${W}" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/><circle cx="50" cy="40" r="9" fill="${P.acc}" stroke="${K}" stroke-width="3"/><path d="M32 58 16 80l17 2zM68 58l16 22-17 2z" fill="${P.soft}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M39 74h22l-4 20-7 12-7-12z" fill="#FFB21E" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`);
    case 'laptop': return S('0 0 150 112', `<rect x="30" y="14" width="96" height="64" rx="7" fill="#2A2A33" stroke="${K}" stroke-width="${P.dark ? 3 : 0}"/><rect x="40" y="26" width="34" height="6" rx="3" fill="#FF8A65"/><rect x="40" y="38" width="56" height="6" rx="3" fill="#7FD1AE"/><rect x="48" y="50" width="40" height="6" rx="3" fill="#FFD84D"/><rect x="40" y="62" width="24" height="6" rx="3" fill="#9DB8FF"/><path d="M16 84h124l-10 12H26z" fill="${P.soft}" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="m122 2-14 22h11l-7 18 18-26h-11z" fill="${P.acc}" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/>`);
    case 'code': return S('0 0 130 100', `<rect x="6" y="8" width="118" height="84" rx="12" fill="${W}" stroke="${K}" stroke-width="3.5"/><path d="M6 28h118" stroke="${K}" stroke-width="3"/><circle cx="20" cy="18" r="3.5" fill="#FF6B5B"/><circle cx="32" cy="18" r="3.5" fill="#FFD84D"/><circle cx="44" cy="18" r="3.5" fill="#7CE3A1"/><path d="m44 46-14 14 14 14M86 46l14 14-14 14M74 40 56 80" fill="none" stroke="${P.acc}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`);
    case 'spark': return S('0 0 120 120', `<path d="M58 10c4 28 20 44 48 48-28 4-44 20-48 48-4-28-20-44-48-48 28-4 44-20 48-48z" fill="${P.acc}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M100 6c1 8 5 12 13 13-8 1-12 5-13 13-1-8-5-12-13-13 8-1 12-5 13-13z" fill="#FFD84D" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 88c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z" fill="${P.soft}" stroke="${K}" stroke-width="2.5" stroke-linejoin="round"/>`);
    case 'cloud': return S('0 0 130 100', `<path d="M36 84a24 24 0 0 1-3-48 32 32 0 0 1 61-7 26 26 0 0 1 9 55z" fill="${W}" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/><path d="M65 70V44M54 54l11-11 11 11" fill="none" stroke="${P.acc}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
    case 'mic': return S('0 0 110 104', `<path d="M22 30a22 22 0 0 0 0 26M12 22a34 34 0 0 0 0 42M88 30a22 22 0 0 1 0 26M98 22a34 34 0 0 1 0 42" fill="none" stroke="${P.acc}" stroke-width="3.5" stroke-linecap="round"/><rect x="40" y="6" width="30" height="54" rx="15" fill="${W}" stroke="${K}" stroke-width="3.5"/><path d="M40 24h12M40 36h12M40 48h12" stroke="${K}" stroke-width="3" stroke-linecap="round"/><path d="M30 46a25 25 0 0 0 50 0" fill="none" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/><path d="M55 71v18M38 92h34" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/>`);
    case 'trophy': return S('0 0 110 120', `<path d="M30 12H16a16 16 0 0 0 18 26M80 12h14a16 16 0 0 1-18 26" fill="none" stroke="${K}" stroke-width="3.5" stroke-linecap="round"/><path d="M30 8h50v32a25 25 0 0 1-50 0z" fill="#FFD84D" stroke="${K}" stroke-width="3.5" stroke-linejoin="round"/><path d="M55 20l3.5 7 7.5 1-5.5 5 1.5 7.5-7-3.8-7 3.8 1.5-7.5-5.5-5 7.5-1z" fill="${P.acc}"/><path d="M48 65h14v20H48z" fill="${W}" stroke="${K}" stroke-width="3"/><path d="M30 85h50v16H30z" fill="${P.acc}" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`);
    case 'chai': return S('0 0 130 96', `<ellipse cx="62" cy="86" rx="54" ry="10" fill="${P.soft}"/><path d="M34 30h56l-7 54H41z" fill="#FFF9EE" stroke="${K}" stroke-width="3" stroke-linejoin="round"/><path d="M36 44h52l-5 40H41z" fill="#C98A4B"/><path d="M38 52h48" stroke="#E2A86D" stroke-width="3"/><g fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round"><path d="M50 22c-6-6 4-10-2-17"/><path d="M62 22c-6-6 4-10-2-17"/><path d="M74 22c-6-6 4-10-2-17"/></g>`);
    default: return '';
  }
}

function bgCSS(id: string, P: Palette): string {
  switch (id) {
    case 'gradient': return `background:radial-gradient(110% 80% at 92% 0%,${P.soft} 0%,transparent 62%),radial-gradient(90% 70% at 0% 100%,${P.acc}55 0%,transparent 66%)`;
    case 'grid': return `background-image:linear-gradient(to right,${P.ink}1c 1px,transparent 1px),linear-gradient(to bottom,${P.ink}1c 1px,transparent 1px);background-size:9cqw 9cqw`;
    case 'dots': return `background-image:radial-gradient(${P.ink}30 18%,transparent 22%);background-size:6cqw 6cqw`;
    case 'rays': return `background:repeating-conic-gradient(from 0deg at 50% 118%,${P.soft}b3 0deg 5deg,transparent 5deg 12deg)`;
    case 'waves': return `background:repeating-radial-gradient(circle at 100% 100%,transparent 0 7cqw,${P.soft}b3 7cqw 9cqw)`;
    default: return '';
  }
}

/** designPoster() from the prototype: returns the inner HTML of a template poster (all text escaped). */
export function designPosterInner(tplId: string, title: string, opts: { dateText?: string; free?: boolean; label?: string } = {}): { html: string; bg: string } | null {
  const d = TEMPLATES.find((t) => t.id === tplId);
  if (!d) return null;
  const P = PAL[d.pal] || PAL[0];
  const F = FONTS.find((f) => f.id === d.font) || FONTS[0];
  const headRaw = (title || '').trim() || 'Your event';
  const lines = posterText(headRaw).split('\n');
  const longest = Math.max(...lines.map((l) => l.length));
  const mult = { s: .8, m: 1, l: 1.18 }[d.size] || 1;
  const fs = Math.min(F.base * mult, 84 / (F.f * Math.max(longest, 3))).toFixed(2);
  const al = d.align;
  const tf: string[] = [];
  let vpos = 'top:8cqw';
  if (d.pos === 'bottom') vpos = 'bottom:8cqw';
  if (d.pos === 'middle') { vpos = 'top:50%'; tf.push('translateY(-50%)'); }
  if (d.tilt) tf.push('rotate(-4deg)');
  const labelText = opts.label ?? d.label;
  let label = '';
  if (labelText) {
    if (F.id === 'bold' || F.id === 'display') label = `<div style="display:inline-flex;align-items:center;height:7cqw;padding:0 2.8cqw;border-radius:99px;background:${P.ink};color:${P.bg};font-family:Inter,sans-serif;font-weight:700;font-size:3.9cqw;letter-spacing:.06em;text-transform:uppercase;margin-bottom:2.4cqw">${esc(labelText)}</div>`;
    else if (F.id === 'serif') label = `<div style="font-family:Inter,sans-serif;font-weight:600;font-size:4.2cqw;letter-spacing:.16em;text-transform:uppercase;color:${P.acc};margin-bottom:2cqw">${esc(labelText)}</div>`;
    else label = `<div style="font-family:'Space Mono',monospace;font-weight:700;font-size:4.4cqw;color:${P.acc};margin-bottom:2cqw">[ ${esc(labelText.toLowerCase())} ]</div>`;
  }
  const head = `<div style="font-family:${F.fam};font-weight:${F.w};font-size:${fs}cqw;line-height:${F.id === 'serif' ? .95 : .9};letter-spacing:${F.ls};${F.italic ? 'font-style:italic;' : ''}${d.upper ? 'text-transform:uppercase;' : ''}color:${P.ink};overflow-wrap:anywhere">${lines.map(esc).join('<br>')}</div>`;
  const textBlock = `<div style="position:absolute;left:8cqw;right:8cqw;${vpos};text-align:${al};${tf.length ? 'transform:' + tf.join(' ') + ';transform-origin:' + al + ' center;' : ''}z-index:2">${label}${head}</div>`;
  const AS = { s: 34, m: 46, l: 58 }[d.artSize] || 46;
  const artTop = d.pos === 'bottom';
  let art = '';
  if (d.art && d.art !== 'none') {
    if (d.pos === 'middle') art = artSVG(d.art, P, 84, 'left:8cqw;top:50%;transform:translateY(-50%);opacity:.16');
    else {
      const h = al === 'left' ? 'right:4cqw' : al === 'right' ? 'left:4cqw' : 'left:' + ((100 - AS) / 2) + 'cqw';
      art = artSVG(d.art, P, AS, h + ';' + (artTop ? 'top:6cqw' : 'bottom:-2cqw'));
    }
  }
  let stk = '';
  const sticker = opts.free && d.sticker === 'off' ? 'off' : d.sticker;
  if (sticker !== 'off') {
    const txt = { date: '*' + (opts.dateText || 'Soon'), free: 'Free entry', seats: 'Limited seats' }[sticker];
    let sp: string;
    if (d.pos === 'middle') sp = 'top:6cqw;right:6cqw';
    else {
      const side = al === 'right' ? 'right:6cqw' : al === 'left' && d.art !== 'none' ? 'left:7cqw' : 'right:5cqw';
      sp = side + ';' + (artTop ? 'top:7cqw' : 'bottom:9cqw');
    }
    const burst = d.shape === 'burst';
    stk = `<div style="position:absolute;${sp};width:${burst ? 30 : 27}cqw;height:${burst ? 30 : 27}cqw;${burst ? 'clip-path:' + BURST : 'border-radius:50%'};background:#FFD84D;display:grid;place-items:center;text-align:center;font-family:'Space Mono',monospace;font-weight:700;font-size:${sticker === 'date' ? 5.2 : 4}cqw;line-height:1.15;color:#24145F;transform:rotate(12deg);z-index:3;padding:3cqw">${esc(txt)}</div>`;
  }
  const frame = d.frame ? `<div style="position:absolute;inset:3.6cqw;border:.6cqw solid ${P.ink};border-radius:2.6cqw;opacity:.85;pointer-events:none;z-index:1"></div>` : '';
  return { html: `<div style="position:absolute;inset:0;${bgCSS(d.bg, P)}"></div>${art}${frame}${textBlock}${stk}`, bg: P.bg };
}

// ------------------------------------------------------------------ formatting

const TZ = 'Asia/Kolkata';
const fmt = (d: Date, o: Intl.DateTimeFormatOptions) =>
  Number.isNaN(d.getTime()) ? '' : new Intl.DateTimeFormat('en-IN', { timeZone: TZ, ...o }).format(d);

export const monthShort = (iso: string) => fmt(new Date(iso), { month: 'short' });
export const dayNum = (iso: string) => fmt(new Date(iso), { day: 'numeric' });
export const weekday = (iso: string) => fmt(new Date(iso), { weekday: 'long' });
export const timeShort = (iso: string) => fmt(new Date(iso), { hour: 'numeric', minute: '2-digit', hour12: true }).replace(' ', ' ').toUpperCase();
export const shortDate = (iso: string) => fmt(new Date(iso), { weekday: 'short', day: 'numeric', month: 'short' });
export const longDate = (iso: string) => fmt(new Date(iso), { weekday: 'long', day: 'numeric', month: 'long' });
export const dateTime = (iso: string) => `${shortDate(iso)} · ${timeShort(iso)}`;
export const timeRange = (a: string, b: string) => `${timeShort(a)} – ${timeShort(b)}`;
export const dayKey = (iso: string) => fmt(new Date(iso), { year: 'numeric', month: '2-digit', day: '2-digit' });

export const relTime = (iso: string): string => {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const s = Math.round((Date.now() - t) / 1000);
  if (s < 45) return 'now';
  if (s < 3600) return `${Math.round(s / 60)}m`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  if (s < 604800) return `${Math.round(s / 86400)}d`;
  return shortDate(iso);
};

export const inr = (n: number | string | null | undefined) => {
  const v = Number(n ?? 0);
  return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 });
};
export const priceLabel = (n: number | string | null | undefined) => (Number(n ?? 0) > 0 ? inr(n) : 'Free');

export const initials = (name?: string | null) => {
  const p = String(name || '?').trim().split(/\s+/);
  return ((p[0]?.[0] || '?') + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase();
};

/** Google Calendar TEMPLATE link built client-side (mirrors the server's CalendarService). */
export const googleCalendarUrl = (e: { title: string; startTime: string; endTime: string; venueName: string; venueAddress: string; descriptionMarkdown?: string }, link: string) => {
  const st = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  };
  const details = (e.descriptionMarkdown || '').replace(/[#*_`>]/g, '').slice(0, 600) + '\n\n' + link + '\nEscrow protected by Veritix.';
  const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${st(e.startTime)}/${st(e.endTime)}`, details, location: `${e.venueName}, ${e.venueAddress}`, ctz: TZ });
  return `https://calendar.google.com/calendar/render?${q.toString()}`;
};

export const mapsUrl = (lat: number | string, lon: number | string) => `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;

export const haversineMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  const R = 6371000, toR = (x: number) => (x * Math.PI) / 180;
  const dLat = toR(lat2 - lat1), dLon = toR(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toR(lat1)) * Math.cos(toR(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};
