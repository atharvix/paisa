import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, X, Check, AlertCircle, Clock, ShieldCheck, Snowflake, BadgeCheck, RotateCcw, Lock } from 'lucide-react';
import { cover, designPosterInner, posterText, monthShort, dayNum, initials as toInitials, COVERS } from '../lib/kaigi';
import type { TicketStatus } from '../types';

/* ------------------------------------------------------------------ Poster */

interface PosterProps {
  title: string;
  coverIndex?: number | null;
  template?: string | null;
  className?: string;
  style?: React.CSSProperties;
  dateText?: string;
  free?: boolean;
  label?: string;
  showText?: boolean;
  children?: React.ReactNode;
}

/** Pastel geometric COVERS poster, or a designPoster template when one is set. */
export const Poster: React.FC<PosterProps> = ({ title, coverIndex, template, className = '', style, dateText, free, label, showText = true, children }) => {
  const designed = template ? designPosterInner(template, title, { dateText, free, label }) : null;
  if (designed) {
    return (
      <div className={`poster ${className}`} role="img" aria-label={`Event cover: ${title}`} style={{ background: designed.bg, ...style }}>
        <div style={{ position: 'absolute', inset: 0 }} dangerouslySetInnerHTML={{ __html: designed.html }} />
        {children}
      </div>
    );
  }
  const c = cover(coverIndex);
  return (
    <div className={`poster ${className}`} role="img" aria-label={`Event cover: ${title}`} style={{ background: c.bg, ...style }}>
      <div className={`ps s-${c.shape}`} style={{ color: c.ac }}><span /><span /><span /></div>
      {showText && <div className="pt">{posterText(title)}</div>}
      {children}
    </div>
  );
};

/* ------------------------------------------------------------------ small pieces */

export const Spinner: React.FC<{ label?: string }> = ({ label }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-20" role="status">
    <div className="spin" aria-hidden="true" />
    {label && <span className="t-sm muted">{label}</span>}
  </div>
);

export const DateTile: React.FC<{ iso: string }> = ({ iso }) => (
  <span className="tile" aria-hidden="true">
    <span className="tile-m">{monthShort(iso)}</span>
    <span className="tile-d">{dayNum(iso)}</span>
  </span>
);

export const IconTile: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="tile ic" aria-hidden="true">{children}</span>
);

export const Avatar: React.FC<{ name?: string | null; initials?: string; colorIndex?: number; size?: number; src?: string | null; square?: boolean }> =
  ({ name, initials, colorIndex = 0, size = 40, src, square }) => (
    <span className="av" style={{ width: size, height: size, background: COVERS[((colorIndex % 8) + 8) % 8].bg, fontSize: Math.round(size * 0.38), borderRadius: square ? Math.round(size * 0.28) : 999 }}>
      {src ? <img src={src} alt="" /> : (initials || toInitials(name))}
    </span>
  );

export const Switch: React.FC<{ checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }> = ({ checked, onChange, label, disabled }) => (
  <button type="button" className="switch-b" role="switch" aria-checked={checked} aria-label={label} disabled={disabled}
          onClick={() => onChange(!checked)} style={disabled ? { opacity: .5 } : undefined}>
    <span className="switch"><span className="knob" /></span>
  </button>
);

export const Alert: React.FC<{ kind?: 'err' | 'ok' | 'warn' | 'info' | 'neutral'; children: React.ReactNode; className?: string }> = ({ kind = 'err', children, className = '' }) => (
  <div className={`alert-box ${kind} ${className}`} role={kind === 'err' ? 'alert' : 'status'}>
    {kind === 'ok' ? <Check size={18} className="flex-none mt-px" /> : <AlertCircle size={18} className="flex-none mt-px" />}
    <div className="min-w-0">{children}</div>
  </div>
);

export const Empty: React.FC<{ icon: React.ReactNode; title: string; body?: string; action?: React.ReactNode }> = ({ icon, title, body, action }) => (
  <div className="empty enter-f">
    <span className="empty-i">{icon}</span>
    <span className="t-h mt-1">{title}</span>
    {body && <span className="t-sm muted max-w-[280px]">{body}</span>}
    {action && <div className="mt-3">{action}</div>}
  </div>
);

/** Sticky back bar for pushed pages. `float` overlays content (event pages) and solidifies on scroll. */
export const PageBar: React.FC<{ title?: string; back?: string | number; right?: React.ReactNode; float?: boolean }> = ({ title, back = -1, right, float }) => {
  const navigate = useNavigate();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!float) return;
    const f = () => setOn(window.scrollY > 220);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, [float]);
  const goBack = () => {
    if (typeof back === 'number') {
      if (window.history.length > 1) navigate(back); else navigate('/');
    } else navigate(back);
  };
  return (
    <div className={`dbar ${float ? 'float fix' : 'solid'} ${on ? 'on' : ''}`}>
      <button type="button" className="rbtn tap" onClick={goBack} aria-label="Back"><ArrowLeft size={20} /></button>
      <span className="dbar-t">{title}</span>
      <div className="flex items-center gap-2" style={{ minWidth: 40, justifyContent: 'flex-end' }}>{right}</div>
    </div>
  );
};

export const SecTitle: React.FC<{ children: React.ReactNode; right?: React.ReactNode }> = ({ children, right }) => (
  <div className="sec-t"><span>{children}</span>{right}</div>
);

/* ------------------------------------------------------------------ status badges */

const TICKET_BADGE: Record<TicketStatus, { cls: string; label: string; icon: React.ReactNode }> = {
  GOING: { cls: 'going', label: 'Going', icon: <Check size={13} /> },
  PAID_HELD_IN_ESCROW: { cls: 'going', label: 'Going', icon: <Check size={13} /> },
  CHECKED_IN: { cls: 'invited', label: 'Checked in', icon: <BadgeCheck size={13} /> },
  PENDING_APPROVAL: { cls: 'pending', label: 'Pending', icon: <Clock size={13} /> },
  DECLINED: { cls: 'past', label: 'Declined', icon: <X size={13} /> },
  DISPUTE_FROZEN: { cls: 'danger', label: 'Frozen', icon: <Snowflake size={13} /> },
  AUTO_REFUNDED: { cls: 'past', label: 'Refunded', icon: <RotateCcw size={13} /> },
  SETTLED_RELEASED: { cls: 'past', label: 'Attended', icon: <Check size={13} /> }
};

export const TicketBadge: React.FC<{ status: TicketStatus }> = ({ status }) => {
  const b = TICKET_BADGE[status] || { cls: 'past', label: status, icon: null };
  return <span className={`badge ${b.cls}`}>{b.icon}{b.label}</span>;
};

/**
 * Escrow badge: PAID_HELD_IN_ESCROW (held), FROZEN_DISPUTE (frozen), RELEASED (paid out), REFUNDED.
 * Accepts ticket statuses, escrow statuses or event statuses.
 */
export const EscrowBadge: React.FC<{ status?: string | null; compact?: boolean }> = ({ status, compact }) => {
  if (!status) return null;
  const s = status.toUpperCase();
  let cls = 'invited', label = 'Held in escrow', icon: React.ReactNode = <Lock size={13} />;
  if (['FROZEN_DISPUTE', 'DISPUTE_FROZEN'].includes(s)) { cls = 'danger'; label = 'Escrow frozen'; icon = <Snowflake size={13} />; }
  else if (['RELEASED', 'SETTLED_RELEASED', 'RELEASED_SETTLED'].includes(s)) { cls = 'going'; label = 'Escrow released'; icon = <ShieldCheck size={13} />; }
  else if (['REFUNDED', 'AUTO_REFUNDED', 'CANCELED'].includes(s)) { cls = 'past'; label = 'Refunded'; icon = <RotateCcw size={13} />; }
  else if (!['PAID_HELD_IN_ESCROW', 'ON_HOLD', 'CHECKED_IN', 'VERIFIED_LIVE', 'COMPLETED'].includes(s)) return null;
  return <span className={`badge ${cls}`} title={status}>{icon}{compact ? label.replace('Escrow ', '') : label}</span>;
};

/* ------------------------------------------------------------------ Sheet / Drawer */

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  tall?: boolean;
  drawer?: boolean;
  wide?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
  labelledBy?: string;
  bare?: boolean;
}

/** Bottom slide-over sheet (or right-hand drawer) with backdrop, Esc to close and exit animation. */
export const Sheet: React.FC<SheetProps> = ({ open, onClose, title, tall, drawer, wide, footer, children, bare }) => {
  const [mounted, setMounted] = useState(open);
  const [closing, setClosing] = useState(false);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) { setMounted(true); setClosing(false); }
    else if (mounted) {
      setClosing(true);
      const t = setTimeout(() => { setMounted(false); setClosing(false); }, 260);
      return () => clearTimeout(t);
    }
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!mounted) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setTimeout(() => panel.current?.focus(), 30);
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [mounted, onClose]);

  if (!mounted) return null;
  const kind = drawer ? 'drawer' : 'sheet';
  return (
    <>
      <div className={`bd ${closing ? 'out' : ''}`} onClick={onClose} aria-hidden="true" />
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title}
           className={`${kind} fix ${wide ? 'wide' : ''} ${tall ? 'tall' : ''} ${closing ? 'out' : ''}`} style={{ outline: 'none' }}>
        {!drawer && <div className="grab" aria-hidden="true" />}
        {!bare && (
          <div className="sh-h">
            <button type="button" className="mini-btn" onClick={onClose} aria-label="Close"><X size={20} /></button>
            <span className="t-h" style={{ fontSize: 16 }}>{title}</span>
            <span style={{ width: 36 }} />
          </div>
        )}
        <div className="sh-body">{children}</div>
        {footer && <div className="sh-f">{footer}</div>}
      </div>
    </>
  );
};

/* ------------------------------------------------------------------ Toasts */

interface ToastItem { id: number; text: string; err?: boolean }
const ToastCtx = createContext<(text: string, err?: boolean) => void>(() => {});

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((text: string, err?: boolean) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x.slice(-2), { id, text, err }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), err ? 4200 : 2600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toast-wrap fix" aria-live="polite" style={{ position: 'fixed', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        {items.map((t) => (
          <div key={t.id} className={`toast ${t.err ? 'err' : ''}`}>
            {t.err ? <AlertCircle size={17} /> : <Check size={17} />}<span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
};

export const useToast = () => useContext(ToastCtx);
