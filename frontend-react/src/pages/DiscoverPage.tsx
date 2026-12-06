import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, CalendarSearch, BadgeCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { EventDetail, HostSummary } from '../types';
import { TabHeader } from '../components/TabBar';
import { EventCard, minPrice } from '../components/EventCard';
import { Avatar, Empty, Spinner, useToast } from '../components/ui';
import { CATEGORIES, shortDate, weekday, dayKey } from '../lib/kaigi';

type Filter = 'all' | 'free' | 'week' | string;

export const DiscoverPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [events, setEvents] = useState<EventDetail[]>([]);
  const [hosts, setHosts] = useState<HostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  useEffect(() => {
    Promise.all([api.getLiveEvents(), api.hosts()]).then(([e, h]) => {
      if (e.success && e.data) setEvents(e.data);
      if (h.success && h.data) setHosts(h.data);
    }).finally(() => setLoading(false));
  }, [isAuthenticated]);

  const list = useMemo(() => {
    const now = Date.now();
    const needle = q.trim().toLowerCase();
    return events
      .filter((e) => new Date(e.endTime).getTime() > now)
      .filter((e) => !needle || [e.title, e.venueName, e.venueAddress, e.hostBusinessName, e.hostName, e.category].some((x) => (x || '').toLowerCase().includes(needle)))
      .filter((e) => {
        if (filter === 'all') return true;
        if (filter === 'free') return minPrice(e) === 0;
        if (filter === 'week') return new Date(e.startTime).getTime() - now < 7 * 86400_000;
        return (e.category || '').toLowerCase() === filter.toLowerCase();
      })
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
  }, [events, q, filter]);

  const groups = useMemo(() => {
    const out: { key: string; iso: string; items: EventDetail[] }[] = [];
    list.forEach((e) => {
      const k = dayKey(e.startTime);
      const g = out.find((x) => x.key === k);
      if (g) g.items.push(e); else out.push({ key: k, iso: e.startTime, items: [e] });
    });
    return out;
  }, [list]);

  const toggleFollow = async (h: HostSummary) => {
    if (!isAuthenticated) { navigate('/login'); return; }
    const res = h.following ? await api.unfollow(h.hostId) : await api.follow(h.hostId);
    if (res.success && res.data) {
      setHosts((xs) => xs.map((x) => x.hostId === h.hostId ? { ...x, following: res.data.following, followerCount: res.data.followerCount } : x));
      toast(res.data.following ? `Following ${h.name}` : `Unfollowed ${h.name}`);
    } else toast(res.message || 'Could not update follow', true);
  };

  const chips: { id: Filter; label: string }[] = [
    { id: 'all', label: 'All' }, { id: 'week', label: 'This week' }, { id: 'free', label: 'Free' },
    ...CATEGORIES.map((c) => ({ id: c, label: c }))
  ];

  return (
    <>
      <TabHeader title={<span className="t-title">Discover</span>} />
      <div className="px-4 md:px-8 md:pt-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <label className="search md:w-[380px] flex-none">
          <Search size={18} />
          <span className="sr">Search events</span>
          <input type="search" placeholder="Events, venues, hosts" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        <div className="flex overflow-x-auto gap-2 noscroll -mx-4 px-4 md:mx-0 md:px-0 md:flex-wrap md:overflow-visible" role="toolbar" aria-label="Filters">
          {chips.map((c) => (
            <button key={c.id} type="button" className={`chip tap ${filter === c.id ? 'on' : ''}`} aria-pressed={filter === c.id} onClick={() => setFilter(c.id)}>{c.label}</button>
          ))}
        </div>
      </div>

      {hosts.length > 0 && !q && (
        <section className="sec">
          <div className="sec-t"><span>Calendars</span><span className="t-xs">{hosts.length} verified hosts</span></div>
          <div className="flex overflow-x-auto gap-3 noscroll -mx-4 px-4 pt-3 pb-1 md:mx-0 md:px-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-3 md:overflow-visible">
            {hosts.map((h) => (
              <div key={h.hostId} className="card flex-none w-[200px] md:w-auto flex flex-col justify-between items-start gap-3 p-3.5">
                <Link to={`/hosts/${h.hostId}`} className="flex items-center gap-2.5 min-w-0 w-full tap">
                  <Avatar initials={h.initials} colorIndex={h.colorIndex} size={44} square />
                  <span className="min-w-0">
                    <span className="flex items-center gap-1" style={{ fontWeight: 600, fontSize: 14.5 }}><span className="ell">{h.name}</span>{h.verified && <BadgeCheck size={15} color="#2B7FFF" className="flex-none" />}</span>
                    <span className="t-xs muted ell">{h.upcomingCount} upcoming · {h.followerCount} followers</span>
                  </span>
                </Link>
                {h.tagline && <span className="t-xs muted" style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{h.tagline}</span>}
                <button type="button" className={`btn sm tap w-full ${h.following ? 'light' : 'dark'}`} style={{ width: '100%' }} onClick={() => toggleFollow(h)} aria-pressed={h.following}>
                  {h.following ? 'Following' : 'Follow'}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="sec">
        <div className="sec-t"><span>{q ? `Results for “${q}”` : 'Upcoming'}</span><span className="t-xs">{list.length} events</span></div>
        {loading ? <Spinner /> : groups.length === 0 ? (
          <Empty icon={<CalendarSearch size={26} />} title="No events match" body="Try another filter or search term." />
        ) : (
          <div className="tl">
            {groups.map((g) => (
              <div key={g.key} className="tl-item">
                <div className="tl-date">
                  <span className="tl-dot" aria-hidden="true" />
                  <span className="t-h" style={{ fontSize: 15.5 }}>{shortDate(g.iso)}</span>
                  <span className="t-sm muted">{weekday(g.iso)}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{g.items.map((e) => <EventCard key={e.id} event={e} />)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
};
