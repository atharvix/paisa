import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BadgeCheck, CalendarX, Megaphone, Share2, Users } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { HostPage } from '../types';
import { Avatar, Empty, PageBar, SecTitle, Spinner, useToast } from '../components/ui';
import { EventCard, EventRow } from '../components/EventCard';
import { COVERS, relTime } from '../lib/kaigi';

/** /hosts/:hostId — Kaigi openHost(): avatar, bio, Follow / Following, upcoming + past events, announcements. */
export const HostPublicPage: React.FC = () => {
  const { hostId } = useParams<{ hostId: string }>();
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [page, setPage] = useState<HostPage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!hostId) return;
    setError(null);
    setPage(null);
    window.scrollTo(0, 0);
    api.host(hostId).then((r) => (r.success && r.data ? setPage(r.data) : setError(r.message || 'Host not found')));
  }, [hostId, isAuthenticated]);

  if (error) return <><PageBar /><Empty icon={<Users size={26} />} title="Host not found" body={error} /></>;
  if (!page) return <><PageBar /><Spinner /></>;

  const toggle = async () => {
    if (!isAuthenticated) { navigate('/login', { state: { from: `/hosts/${page.hostId}` } }); return; }
    setBusy(true);
    const r = page.following ? await api.unfollow(page.hostId) : await api.follow(page.hostId);
    setBusy(false);
    if (r.success && r.data) {
      setPage({ ...page, following: r.data.following, followerCount: r.data.followerCount });
      toast(r.data.following ? `Following ${page.name}. We’ll tell you about new events` : `Unfollowed ${page.name}`);
    } else toast(r.message || 'Could not update follow', true);
  };

  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: page.name, url: window.location.href }); } catch { /* dismissed */ } }
    else {
      try { await navigator.clipboard.writeText(window.location.href); toast('Link copied'); }
      catch { toast('Copy the URL from the address bar', true); }
    }
  };

  const c = COVERS[((page.colorIndex % 8) + 8) % 8];

  return (
    <div className="push pb-10">
      <PageBar title={page.name} right={<button type="button" className="rbtn tap" onClick={share} aria-label="Share"><Share2 size={18} /></button>} />
      <div className="md:px-8 md:pt-4">
        <div className="md:rounded-2xl" style={{ height: 112, background: c.bg, position: 'relative', overflow: 'hidden' }} aria-hidden="true">
          <div className="poster" style={{ position: 'absolute', inset: 0, background: 'transparent' }}>
            <div className={`ps s-${c.shape}`} style={{ color: c.ac }}><span /><span /><span /></div>
          </div>
        </div>
      </div>

      <div className="px-4 md:px-8 grid grid-cols-1 lg:grid-cols-[340px_1fr] gap-8 items-start">
        <section className="lg:sticky lg:top-24" style={{ marginTop: -40 }}>
          <div className="md:ml-4" style={{ borderRadius: 22, boxShadow: '0 0 0 4px #fff', width: 'fit-content' }}>
            <Avatar initials={page.initials} colorIndex={page.colorIndex} size={84} square src={page.avatarUrl} />
          </div>
          <div className="card p-5 mt-4 border-0 md:border">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="t-title flex items-center gap-2">{page.name}{page.verified && <BadgeCheck size={20} color="#2B7FFF" aria-label="KYC verified host" />}</h1>
                {page.tagline && <p className="t-body muted">{page.tagline}</p>}
              </div>
            </div>
            <div className="flex items-center gap-3 mt-2 t-sm muted flex-wrap">
              <span><b style={{ color: '#131517' }}>{page.followerCount}</b> followers</span>
              <span>·</span>
              <span><b style={{ color: '#131517' }}>{page.upcoming.length}</b> upcoming</span>
              {page.verified && <><span>·</span><span>KYC verified</span></>}
            </div>
            {page.bio && <p className="t-body mt-3" style={{ whiteSpace: 'pre-line' }}>{page.bio}</p>}
            <div className="mt-4">
              {page.isMe ? (
                <Link to="/host/events?tab=page" className="btn light tap">Edit host page</Link>
              ) : (
                <button type="button" className={`btn tap ${page.following ? 'light' : 'dark'}`} onClick={toggle} disabled={busy} aria-pressed={page.following}>
                  {page.following ? 'Following' : 'Follow'}
                </button>
              )}
              {!page.isMe && !page.following && <p className="t-xs muted text-center mt-2">Get notified when {page.name} publishes an event or posts an update.</p>}
            </div>
          </div>

          {page.announcements.length > 0 && (
            <div className="mt-6">
              <SecTitle>Updates</SecTitle>
              <div className="mt-2">
                {page.announcements.slice(0, 4).map((a) => (
                  <div key={a.id} className="row" style={{ alignItems: 'flex-start' }}>
                    <span className="set-i" style={{ width: 36, height: 36, borderRadius: 10, background: '#ECE7FF', color: '#4B2FC2' }}><Megaphone size={17} /></span>
                    <span className="flex-1 min-w-0">
                      <span className="block" style={{ fontWeight: 600 }}>{a.title}</span>
                      <span className="t-sm" style={{ whiteSpace: 'pre-line' }}>{a.body}</span>
                      <span className="t-xs muted block mt-1">{relTime(a.createdAt)}{a.eventTitle ? <> · <Link className="tlink" to={`/events/${a.eventId}`}>{a.eventTitle}</Link></> : null}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        <div className="min-w-0 flex flex-col gap-8 lg:pt-6">
          <section>
            <SecTitle right={<span className="t-xs">{page.upcoming.length}</span>}>Upcoming</SecTitle>
            {page.upcoming.length === 0 ? (
              <Empty icon={<CalendarX size={24} />} title="No upcoming events" body={page.following ? 'You’ll be notified when a new one is published.' : 'Follow to hear about the next one.'} />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4">{page.upcoming.map((e) => <EventCard key={e.id} event={e} />)}</div>
            )}
          </section>

          {page.past.length > 0 && (
            <section>
              <SecTitle right={<span className="t-xs">{page.past.length}</span>}>Past events</SecTitle>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6">{page.past.map((e) => <EventRow key={e.id} event={e} />)}</div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
