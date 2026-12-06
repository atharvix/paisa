import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Compass, Bell, User } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { useAuth } from '../context/AuthContext';
import { Avatar } from './ui';

const TABS = [
  { to: '/', label: 'Home', icon: Home, match: (p: string) => p === '/' },
  { to: '/discover', label: 'Discover', icon: Compass, match: (p: string) => p.startsWith('/discover') },
  { to: '/notifications', label: 'Notifications', icon: Bell, match: (p: string) => p.startsWith('/notifications') },
  { to: '/profile', label: 'Profile', icon: User, match: (p: string) => p.startsWith('/profile') }
];

/** Frosted floating bottom tab bar with a springy sliding indicator. */
export const TabBar: React.FC = () => {
  const { pathname } = useLocation();
  const { unread } = useNotifications();
  const idx = Math.max(0, TABS.findIndex((t) => t.match(pathname)));
  return (
    <nav className="tabbar fix" style={{ position: 'fixed' }} aria-label="Primary">
      <span className="tab-ind" style={{ transform: `translateX(${idx * 100}%)` }} aria-hidden="true" />
      {TABS.map((t, i) => {
        const Icon = t.icon;
        const on = i === idx;
        return (
          <Link key={t.to} to={t.to} className={`tab ${on ? 'on' : ''}`} aria-current={on ? 'page' : undefined}>
            <Icon size={22} strokeWidth={on ? 2.3 : 1.8} />
            {t.to === '/notifications' && unread > 0 && <span className="tdot" aria-label={`${unread} unread`}>{unread > 9 ? '9+' : unread}</span>}
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
};

/** Sticky tab header: mobile shows title + bell + avatar; laptop/desktop adds inline navigation links. */
export const TabHeader: React.FC<{ title?: React.ReactNode; right?: React.ReactNode }> = ({ title, right }) => {
  const { pathname } = useLocation();
  const { unread } = useNotifications();
  const { user } = useAuth();
  const [on, setOn] = React.useState(false);
  React.useEffect(() => {
    const f = () => setOn(window.scrollY > 4);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  const isHost = user?.role === 'ROLE_HOST' || user?.role === 'ROLE_ADMIN';
  return (
    <header className={`hdr ${on ? 'on' : ''}`}>
      <div className="min-w-0 flex items-center gap-6">
        <div className="min-w-0 flex items-center gap-2">
          <Link to="/" className="wm hidden md:inline-block" aria-label="Veritix home">veritix</Link>
          <span className="md:hidden">{title ?? <Link to="/" className="wm" aria-label="Veritix home">veritix</Link>}</span>
        </div>
        <nav className="hidden md:flex items-center gap-1" aria-label="Desktop navigation">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = t.match(pathname);
            return (
              <Link key={t.to} to={t.to} className={`dnav ${active ? 'on' : ''}`} aria-current={active ? 'page' : undefined}>
                <Icon size={17} strokeWidth={active ? 2.2 : 1.8} />
                <span>{t.label}</span>
                {t.to === '/notifications' && unread > 0 && <span className="dnav-dot">{unread > 9 ? '9+' : unread}</span>}
              </Link>
            );
          })}
          {isHost && <Link to="/host/events" className={`dnav ${pathname.startsWith('/host') ? 'on' : ''}`}>Host studio</Link>}
          {user?.role === 'ROLE_ADMIN' && <Link to="/admin" className={`dnav ${pathname.startsWith('/admin') ? 'on' : ''}`}>Admin</Link>}
        </nav>
      </div>
      <div className="flex items-center gap-2 flex-none">
        {right}
        <Link to="/notifications" className="ibtn tap relative md:hidden" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
          <Bell size={20} />
          {unread > 0 && <span className="bell-dot">{unread > 9 ? '9+' : unread}</span>}
        </Link>
        {user ? (
          <Link to="/profile" aria-label="Profile" className="tap flex items-center gap-2 md:pl-1">
            <Avatar name={user.fullName} colorIndex={user.id} size={40} />
            <span className="hidden lg:inline t-sm font-medium max-w-[140px] ell">{user.fullName}</span>
          </Link>
        ) : (
          <div className="flex items-center gap-2">
            <Link to="/login" className="btn light sm tap hidden md:inline-flex">Sign in</Link>
            <Link to="/register" className="btn dark sm tap hidden md:inline-flex">Get started</Link>
            <Link to="/login" className="btn dark sm tap md:hidden">Sign in</Link>
          </div>
        )}
      </div>
    </header>
  );
};
