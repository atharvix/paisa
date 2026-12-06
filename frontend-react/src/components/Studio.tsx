import React from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const HOST_LINKS = [
  { to: '/host/events', label: 'Events' },
  { to: '/host/create-event', label: 'New event' },
  { to: '/host/kyc', label: 'KYC & payouts' }
];
const ADMIN_LINKS = [
  { to: '/admin', label: 'Queues' },
  { to: '/admin/disputes', label: 'Disputes' },
  { to: '/admin/ledger', label: 'Ledger' },
  { to: '/admin/settings', label: 'Settings' }
];

/** Wide Kaigi layout for host studio and admin consoles. */
export const StudioLayout: React.FC<{ kind: 'host' | 'admin'; title: string; subtitle?: string; actions?: React.ReactNode; children: React.ReactNode }> =
  ({ kind, title, subtitle, actions, children }) => {
    const navigate = useNavigate();
    const { user } = useAuth();
    const links = kind === 'host' ? HOST_LINKS : ADMIN_LINKS;
    return (
      <div className="shell wide" style={{ paddingBottom: 48 }}>
        <header className="hdr on">
          <div className="flex items-center gap-3 min-w-0">
            <button type="button" className="rbtn tap" onClick={() => navigate('/profile')} aria-label="Back to app"><ArrowLeft size={20} /></button>
            <Link to="/" className="wm">veritix</Link>
            <span className="badge past">{kind === 'host' ? 'Host studio' : 'Admin'}</span>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/discover" className="dnav hidden md:inline-flex">Discover</Link>
            {kind === 'host' && user?.role === 'ROLE_HOST' && <Link to={`/hosts/${user.id}`} className="btn light sm tap">View my page</Link>}
            {user?.role === 'ROLE_ADMIN' && kind === 'host' && <Link to="/admin" className="btn light sm tap">Admin</Link>}
            {user?.role === 'ROLE_ADMIN' && kind === 'admin' && <Link to="/host/events" className="btn light sm tap">Host studio</Link>}
          </div>
        </header>
        <div className="px-4 pt-6 md:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="t-display">{title}</h1>
              {subtitle && <p className="t-body muted mt-1 max-w-[640px]">{subtitle}</p>}
            </div>
            {actions && <div className="flex gap-2 flex-wrap">{actions}</div>}
          </div>
          <nav className="studio-nav" style={{ padding: '18px 0 4px' }} aria-label={`${kind} sections`}>
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} end className={({ isActive }) => `chip tap ${isActive ? 'on' : ''}`}>{l.label}</NavLink>
            ))}
          </nav>
        </div>
        <div className="px-4 md:px-8 pt-4">{children}</div>
      </div>
    );
  };
