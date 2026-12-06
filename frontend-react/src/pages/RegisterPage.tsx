import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Ticket, Mic } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { Role } from '../types';
import { Alert, PageBar } from '../components/ui';

export const RegisterPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<Role>('ROLE_ATTENDEE');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await api.register({ email, password, fullName, phone, role });
    setLoading(false);
    if (res.success && res.data) {
      login(res.data.accessToken, res.data.refreshToken, res.data.user);
      navigate(role === 'ROLE_HOST' ? '/host/kyc' : from || '/discover', { replace: true });
    } else {
      setError(res.message || 'Registration failed');
    }
  };

  const RoleCard: React.FC<{ value: Role; icon: React.ReactNode; title: string; sub: string }> = ({ value, icon, title, sub }) => (
    <button type="button" role="radio" aria-checked={role === value} onClick={() => setRole(value)}
            className={`box tap text-left ${role === value ? 'sel' : ''}`} style={{ padding: 14 }}>
      <span className="set-i" style={{ width: 36, height: 36, borderRadius: 10 }}>{icon}</span>
      <span className="block mt-3" style={{ fontWeight: 600 }}>{title}</span>
      <span className="t-xs muted">{sub}</span>
    </button>
  );

  return (
    <div className="push">
      <PageBar back="/" />
      <div className="px-6 pt-2 pb-10 md:py-10 stg max-w-md mx-auto">
        <div className="md:card md:p-8">
          <h1 className="t-display">Join <span className="t-serif" style={{ fontSize: 36 }}>veritix</span></h1>
          <p className="t-body muted mt-1">Escrow-protected events. Takes 30 seconds.</p>

          <form onSubmit={submit} className="mt-6">
            <p className="lbl" style={{ marginTop: 0 }}>I want to</p>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Account type">
              <RoleCard value="ROLE_ATTENDEE" icon={<Ticket size={18} />} title="Go to events" sub="RSVP and buy tickets" />
              <RoleCard value="ROLE_HOST" icon={<Mic size={18} />} title="Host events" sub="KYC + escrow payouts" />
            </div>
            <label className="lbl" htmlFor="rg-name">Full name</label>
            <input id="rg-name" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" />
            <label className="lbl" htmlFor="rg-email">Email</label>
            <input id="rg-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            <label className="lbl" htmlFor="rg-phone">Phone <span className="muted" style={{ fontWeight: 500 }}>(optional)</span></label>
            <div className="pre-in"><span>+91</span><input id="rg-phone" type="tel" value={phone.replace(/^\+91/, '')} onChange={(e) => { const d = e.target.value.replace(/\D/g, '').slice(0, 10); setPhone(d ? '+91' + d : ''); }} autoComplete="tel-national" placeholder="98765 43210" /></div>
            <label className="lbl" htmlFor="rg-pass">Password</label>
            <input id="rg-pass" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
            <p className="t-xs muted mt-2">At least 8 characters.</p>
            {error && <Alert className="mt-4">{error}</Alert>}
            <button type="submit" className="btn dark tap mt-6" disabled={loading}>{loading && <span className="mini-spin" />}Create account</button>
          </form>
          <p className="t-sm muted text-center mt-5">Already have an account? <Link to="/login" className="tlink" state={{ from }}>Sign in</Link></p>
        </div>
      </div>
    </div>
  );
};
