import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Alert, PageBar, Poster } from '../components/ui';

const DEMO = [
  { label: 'Attendee', email: 'attendee1@gmail.com' },
  { label: 'Verified host', email: 'host.verified@techfest.in' },
  { label: 'Admin', email: 'admin@antiscam.io' }
];

export const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const res = await api.login({ email, password });
    setLoading(false);
    if (res.success && res.data) {
      login(res.data.accessToken, res.data.refreshToken, res.data.user);
      const role = res.data.user.role;
      navigate(from || (role === 'ROLE_ADMIN' ? '/admin' : role === 'ROLE_HOST' ? '/host/events' : '/'), { replace: true });
    } else {
      setError(res.message || 'Login failed. Please check your email and password.');
    }
  };

  return (
    <div className="push">
      <PageBar back="/" />
      <div className="px-6 pt-2 pb-10 md:py-10 stg max-w-md mx-auto">
        <div className="md:card md:p-8">
          <div className="flex gap-3 items-end">
            <Poster title="Hi again" coverIndex={0} showText={false} style={{ width: 64, height: 64, borderRadius: 16, transform: 'rotate(-6deg)' }} />
            <Poster title="Hi again" coverIndex={4} showText={false} style={{ width: 52, height: 52, borderRadius: 14, transform: 'rotate(8deg)' }} />
          </div>
          <h1 className="t-display mt-6">Welcome <span className="t-serif" style={{ fontSize: 36 }}>back</span></h1>
          <p className="t-body muted mt-1">Sign in to see your tickets and updates.</p>

          <form onSubmit={submit} className="mt-6">
            <label className="lbl" htmlFor="li-email" style={{ marginTop: 0 }}>Email</label>
            <input id="li-email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com" />
            <label className="lbl" htmlFor="li-pass">Password</label>
            <input id="li-pass" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            {error && <Alert className="mt-4">{error}</Alert>}
            <button type="submit" className="btn dark tap mt-6" disabled={loading}>{loading && <span className="mini-spin" />}Continue</button>
          </form>

          <p className="t-sm muted text-center mt-5">New here? <Link to="/register" className="tlink" state={{ from }}>Create an account</Link></p>

          <div className="mt-8">
            <div className="flex items-center gap-3 t-xs muted"><span className="flex-1" style={{ height: 1, background: 'var(--line)' }} />Demo accounts<span className="flex-1" style={{ height: 1, background: 'var(--line)' }} /></div>
            <div className="flex gap-2 flex-wrap justify-center mt-3">
              {DEMO.map((d) => (
                <button key={d.email} type="button" className="chip tap" onClick={() => { setEmail(d.email); setPassword('Password123!'); }}>{d.label}</button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
