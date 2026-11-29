import { useState, useEffect, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft, Star, MapPin, CheckCircle, MessageCircle, Zap,
  Clock, Users, TrendingUp, Heart, Eye, Grid3x3,
  Camera, PlayCircle, Video, BarChart3, Quote,
} from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import Modal from '../../components/ui/Modal';
import { mediaFromPost } from '../../lib/posts';
import './discover.css';
import SEO from '../../components/SEO';
import { useAuth } from '../../context/AuthContext';
import {
  getCreatorByUsername, getCreatorPosts,
  getOrCreateConversation, getCreatorReviews,
} from '../../lib/db';
import { fetchTikTokFollowers } from '../../lib/socialApi';
import { fundHire } from '../../lib/payments';
import { normalizeCreator, formatNumber, formatCurrency } from '../../lib/normalize';
import { timeAgo } from '../../lib/normalize';

/* ─── sub-components ─────────────────────────────────────── */

function StarRow({ rating, size = 13 }) {
  return (
    <div className="flex gap-0.5">
      {[1,2,3,4,5].map(i => (
        <Star key={i} size={size}
          className={i <= Math.round(rating) ? 'text-amber-400 fill-amber-400' : 'text-gray-200 dark:text-gray-700 fill-gray-200 dark:fill-gray-700'} />
      ))}
    </div>
  );
}

function PortfolioPost({post}) {
  const dialog = useRef(null);
  const [slide,setSlide] = useState(0);
  const media = mediaFromPost(post);
  const item = media[slide];
  const cover = post.thumbnail_url || (media[0]?.type === 'image' && media[0].url);
  const title = post.caption || 'Portfolio post';
  return <><button className="portfolio-tile" onClick={() => { setSlide(0); dialog.current.showModal(); }}>
    {cover ? <img src={cover} alt="" loading="lazy"/> : media[0]?.type === 'video' ? <video muted playsInline preload="metadata" src={media[0].url}/> : <span>{title}</span>}
    <strong>{title}</strong></button>
    <dialog className="portfolio-dialog" ref={dialog} aria-label="Portfolio post" onClose={() => dialog.current.querySelector('video')?.pause()}>
      <header><h2>Portfolio post</h2><button aria-label="Close post" onClick={()=>dialog.current.close()}>×</button></header>
      {item && <div className="portfolio-stage">{item.type==='video'?<video key={item.url} controls playsInline preload="none" src={item.url}/>:<img src={item.url} alt={title} loading="lazy"/>}</div>}
      <div className="portfolio-body">{media.length>1 && <nav aria-label="Post media"><button disabled={!slide} onClick={()=>setSlide(slide-1)}>Previous</button><span>{slide+1} / {media.length}</span><button disabled={slide===media.length-1} onClick={()=>setSlide(slide+1)}>Next</button></nav>}
      {post.caption && <p>{post.caption}</p>}</div>
    </dialog></>;
}
/* ─── main component ──────────────────────────────────────── */

export default function BrandCreatorView() {
  const { username } = useParams();
  const location = useLocation();
  const search = location.state?.discoverSearch;
  const { user } = useAuth();
  const navigate = useNavigate();

  const [creator,   setCreator]   = useState(null);
  const [posts,     setPosts]     = useState([]);
  const [reviews,   setReviews]   = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [tab,       setTab]       = useState('content');

  const [hireModal, setHireModal] = useState(location.state?.openHire === true);
  const [budget,    setBudget]    = useState('');
  const [brief,     setBrief]     = useState('');
  const [hiring,    setHiring]    = useState(false);

  const [ttFollowers,  setTtFollowers]  = useState([]);
  const [ttTotal,      setTtTotal]      = useState(0);
  const [ttHasMore,    setTtHasMore]    = useState(false);
  const [ttMinTime,    setTtMinTime]    = useState(null);
  const [ttLoading,    setTtLoading]    = useState(false);
  const [ttLoaded,     setTtLoaded]     = useState(false);

  const regionDisplay = new Intl.DisplayNames(['en'], { type: 'region' });
  const toCountry = (code) => { try { return regionDisplay.of(code) || code; } catch { return code; } };

  const loadTTFollowers = (handle, minTime = null) => {
    if (!handle || ttLoading) return;
    setTtLoading(true);
    fetchTikTokFollowers({ handle, minTime })
      .then(r => {
        const newFollowers = r?.followers ?? [];
        setTtFollowers(prev => minTime ? [...prev, ...newFollowers] : newFollowers);
        setTtTotal(r?.total ?? 0);
        setTtHasMore(r?.has_more ?? false);
        setTtMinTime(r?.min_time ?? null);
        setTtLoaded(true);
      })
      .catch(() => { setTtLoaded(true); })
      .finally(() => setTtLoading(false));
  };

  useEffect(() => {
    if (!username) return;
    setLoading(true);
    getCreatorByUsername(username)
      .then(async data => {
        const norm = normalizeCreator(data);
        setCreator(norm);
        const [p, r] = await Promise.all([
          getCreatorPosts(data.id).catch(() => []),
          getCreatorReviews(data.id).catch(() => []),
        ]);
        setPosts(p.filter(post => post.status === 'published'));
        setReviews(r);
      })
      .catch(() => setCreator(null))
      .finally(() => setLoading(false));
  }, [username]);

  const hireRequest = useRef(null);
  const [hireError,setHireError] = useState('');
  const handleHire = async () => {
    const amount = parseFloat(budget);
    if (!Number.isFinite(amount) || amount <= 0 || !/^\d+(\.\d{1,2})?$/.test(budget)) { setHireError('Enter a positive budget with up to two decimal places.'); return; }
    setHireError('');
    setHiring(true);
    try {
      const signature = JSON.stringify([user.id,creator.id,amount,brief]);
      if (hireRequest.current?.signature !== signature) hireRequest.current = {signature,id:crypto.randomUUID()};
      await fundHire({requestId:hireRequest.current.id,creatorId:creator.id,amount,brief});
      hireRequest.current = null;
      toast.success('Proposal sent! Funds held in escrow.');
      setHireModal(false); setBudget(''); setBrief('');
      navigate('/brand/orders');
    } catch (err) { setHireError(err.message); }
    finally { setHiring(false); }
  };

  const handleMessage = async () => {
    if (!user?.id || !creator?.id) return;
    try {
      const conv = await getOrCreateConversation(creator.id, user.id);
      navigate(`/brand/messages/${conv.id}`);
    } catch { navigate('/brand/messages'); }
  };

  /* ── skeleton ── */
  if (loading) return (
    <DashboardLayout>
      <div className="max-w-5xl mx-auto animate-pulse space-y-4">
        <div className="h-4 w-32 bg-gray-100 dark:bg-gray-800 rounded-full" />
        <div className="h-56 rounded-3xl bg-gray-100 dark:bg-gray-800" />
        <div className="h-24 rounded-2xl bg-gray-100 dark:bg-gray-800" />
        <div className="grid lg:grid-cols-3 gap-6 mt-4">
          <div className="space-y-4">
            <div className="h-48 rounded-2xl bg-gray-100 dark:bg-gray-800" />
            <div className="h-32 rounded-2xl bg-gray-100 dark:bg-gray-800" />
          </div>
          <div className="order-1 lg:order-2 lg:col-span-2 h-80 rounded-2xl bg-gray-100 dark:bg-gray-800" />
        </div>
      </div>
    </DashboardLayout>
  );

  if (!creator) return (
    <DashboardLayout>
      <div className="text-center py-24">
        <p className="font-heading font-bold text-xl mb-4">Creator not found</p>
        <Link to={search ? "/brand/discover?" + search : "/brand/discover"} className="btn btn-brand btn-md">Back to Discover</Link>
      </div>
    </DashboardLayout>
  );

  const totalFollowers = (creator.followers?.instagram || 0) + (creator.followers?.tiktok || 0) + (creator.followers?.youtube || 0);
  const platforms = [
    { icon: Camera,     label: 'Instagram', value: creator.followers?.instagram, color: 'bg-pink-500',  text: 'text-pink-500'  },
    { icon: Video,      label: 'TikTok',    value: creator.followers?.tiktok,    color: 'bg-gray-800 dark:bg-white',  text: 'text-gray-700 dark:text-gray-300' },
    { icon: PlayCircle, label: 'YouTube',   value: creator.followers?.youtube,   color: 'bg-red-500',   text: 'text-red-500'   },
  ].filter(p => p.value);

  const avgRating = reviews.length
    ? (reviews.reduce((s, r) => s + (r.rating || 0), 0) / reviews.length).toFixed(1)
    : creator.rating;

  const heroStats = [
    { label: 'Total Reach',  value: formatNumber(totalFollowers), icon: Users,       color: 'text-brand' },
    { label: 'Engagement',   value: creator.engagement_rate ? `${creator.engagement_rate}%` : '—', icon: TrendingUp, color: 'text-green-500' },
    { label: 'Rating',       value: avgRating ? `${avgRating} ★` : '—', icon: Star, color: 'text-amber-400' },
    { label: 'Campaigns',    value: creator.completed_orders ?? '—', icon: Zap,       color: 'text-primary' },
  ];

  function openHire() {
    setBudget('');
    setHireModal(true);
  }
  const hasRates = creator.rate_post || creator.rate_reel || creator.rate_story || creator.rate_video;

  return (
    <DashboardLayout>
      <SEO title={`${creator.name} — Creator Profile`} noindex />

      <div className="max-w-5xl mx-auto">
        {/* Back link */}
        <Link to={search ? "/brand/discover?" + search : "/brand/discover"}
          className="inline-flex items-center gap-2 text-sm text-gray-500 hover:text-brand transition-colors mb-5">
          <ArrowLeft size={15} /> Back to creators
        </Link>

        <header className="profile-intro card">
          {creator.avatar_url ? <img src={creator.avatar_url} alt=""/> : <span className="profile-initial">{creator.name?.[0]}</span>}
          <div className="profile-identity"><small>@{creator.username}</small><h1>{creator.name} {creator.isVerified && <CheckCircle size={18} aria-label="Verified"/>}</h1>
          <p>{[...(creator.niche || []),creator.location].filter(Boolean).join(' · ')}</p></div>
          <div className="profile-actions"><button className="btn btn-outline btn-md" onClick={handleMessage}><MessageCircle size={16}/>Message</button><button className="btn btn-primary btn-md" onClick={openHire}>Hire creator</button></div>
        </header>
        {/* ── Hero stats strip ── */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-7">
          {heroStats.map(s => (
            <div key={s.label} className="card p-4 flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center bg-gray-100 dark:bg-gray-800 flex-shrink-0 ${s.color}`}>
                <s.icon size={16} />
              </div>
              <div className="min-w-0">
                <p className="font-heading font-bold text-gray-900 dark:text-white text-base leading-tight">{s.value}</p>
                <p className="text-[11px] text-gray-400 truncate">{s.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* ── Body: sidebar + main ── */}
        <div className="grid lg:grid-cols-3 gap-6">

          {/* ── Left sidebar ── */}
          <div className="space-y-4 order-2 lg:order-1">

            {/* About */}
            <div className="card p-5">
              <h3 className="font-heading font-semibold text-sm text-gray-900 dark:text-white mb-3 uppercase tracking-wide">About</h3>
              {creator.bio ? (
                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed whitespace-pre-line">
                  {creator.bio}
                </p>
              ) : (
                <p className="text-sm text-gray-400 italic">No bio added yet.</p>
              )}
            </div>

            {/* Platform reach */}
            {platforms.length > 0 && (
              <div className="card p-5">
                <h3 className="font-heading font-semibold text-sm text-gray-900 dark:text-white mb-4 uppercase tracking-wide">Platform Reach</h3>
                <div className="space-y-3.5">
                  {platforms.map(p => {
                    const pct = totalFollowers > 0 ? Math.round((p.value / totalFollowers) * 100) : 0;
                    return (
                      <div key={p.label}>
                        <div className="flex justify-between items-center mb-1.5">
                          <span className={`flex items-center gap-1.5 text-xs font-semibold ${p.text}`}>
                            <p.icon size={12} /> {p.label}
                          </span>
                          <span className="text-xs font-bold text-gray-900 dark:text-white">{formatNumber(p.value)}</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 0.8, ease: 'easeOut' }}
                            className={`h-full rounded-full ${p.color}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Audience Cities */}
            {creator.audience_locations?.length > 0 && (
              <div className="card p-5">
                <h3 className="font-heading font-semibold text-sm text-gray-900 dark:text-white mb-4 uppercase tracking-wide">Top Cities</h3>
                <div className="space-y-2.5">
                  {creator.audience_locations.slice(0, 5).map((loc, i) => {
                    const label = loc.city || loc.country;
                    const colors = ['bg-pink-500', 'bg-violet-500', 'bg-teal-500', 'bg-amber-500', 'bg-blue-500'];
                    return (
                      <div key={label || i}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-gray-600 dark:text-gray-400 truncate pr-2">{label}</span>
                          <span className="font-semibold text-gray-900 dark:text-white flex-shrink-0">{loc.percent}%</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${loc.percent}%` }}
                            transition={{ duration: 0.8, ease: 'easeOut', delay: i * 0.05 }}
                            className={`h-full rounded-full ${colors[i % colors.length]}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Rates */}
            {hasRates && (
              <div className="card p-5">
                <h3 className="font-heading font-semibold text-sm text-gray-900 dark:text-white mb-3 uppercase tracking-wide">Rates (USD)</h3>
                <div className="space-y-0">
                  {[['Post', creator.rate_post], ['Reel', creator.rate_reel], ['Story', creator.rate_story], ['Video', creator.rate_video]]
                    .filter(([, v]) => v)
                    .map(([t, v]) => (
                      <div key={t} className="flex justify-between py-2.5 border-b border-gray-50 dark:border-gray-800/80 last:border-0 text-sm">
                        <span className="text-gray-500">{t}</span>
                        <span className="font-bold text-gray-900 dark:text-white">${Number(v).toLocaleString()}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Hire CTA */}
            <button onClick={openHire}
              className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-brand to-primary text-white font-semibold text-sm shadow-lg hover:shadow-brand/30 hover:opacity-95 transition-all flex items-center justify-center gap-2">
              <Zap size={15} /> Hire {creator.name.split(' ')[0]}
            </button>
          </div>

          {/* ── Main content ── */}
          <div className="lg:col-span-2">

            {/* Tab bar */}
            <div className="flex gap-1 border-b border-gray-100 dark:border-gray-800 mb-5">
              {[
                { id: 'content',   label: 'Portfolio',   count: posts.length },
                { id: 'reviews',   label: 'Reviews',   count: reviews.length },
                ...(creator?.tiktok ? [{ id: 'followers', label: 'TikTok Followers', count: null }] : []),
              ].map(t => (
                <button
                  key={t.id}
                  onClick={() => {
                    setTab(t.id);
                    if (t.id === 'followers' && !ttLoaded && creator?.tiktok) {
                      loadTTFollowers(creator.tiktok);
                    }
                  }}
                  className={`relative flex items-center gap-2 px-5 py-3 text-sm font-semibold transition-all ${
                    tab === t.id ? 'text-brand' : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
                  }`}
                >
                  {t.label}
                  {t.count > 0 && (
                    <span className={`text-[11px] px-1.5 py-0.5 rounded-full font-medium ${
                      tab === t.id ? 'bg-brand/10 text-brand' : 'bg-gray-100 dark:bg-gray-800 text-gray-400'
                    }`}>
                      {t.id === 'followers' ? formatNumber(t.count) : t.count}
                    </span>
                  )}
                  {tab === t.id && (
                    <motion.div layoutId="tab-indicator"
                      className="absolute bottom-0 left-0 right-0 h-0.5 rounded-full bg-brand" />
                  )}
                </button>
              ))}
            </div>

            <AnimatePresence mode="wait">

              {/* Content tab */}
              {tab === 'content' && (
                <motion.div key="content"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  {posts.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {posts.map(p => <PortfolioPost key={p.id} post={p} />)}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                        <BarChart3 size={24} className="text-gray-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-700 dark:text-gray-300">No content posted yet</p>
                        <p className="text-sm text-gray-400 mt-1">This creator hasn't published any content yet.</p>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Reviews tab */}
              {tab === 'reviews' && (
                <motion.div key="reviews"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  {reviews.length > 0 ? (
                    <div className="space-y-3">
                      {reviews.map(r => (
                        <div key={r.id} className="card p-5 relative overflow-hidden">
                          {/* Background quote decoration */}
                          <Quote size={48} className="absolute top-3 right-4 text-gray-100 dark:text-gray-800 rotate-180" />

                          <div className="flex items-start gap-3 relative">
                            <div className="w-10 h-10 rounded-xl overflow-hidden bg-gray-100 dark:bg-gray-800 flex-shrink-0 shadow-sm">
                              {r.brand_profiles?.logo_url
                                ? <img src={r.brand_profiles.logo_url} alt="" className="w-full h-full object-cover" />
                                : <div className="w-full h-full flex items-center justify-center text-sm font-bold text-gray-400">
                                    {(r.brand_profiles?.name?.[0] || 'B').toUpperCase()}
                                  </div>
                              }
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <p className="font-semibold text-sm text-gray-900 dark:text-white truncate">
                                  {r.brand_profiles?.name || 'Brand'}
                                </p>
                                <div className="flex items-center gap-2 flex-shrink-0">
                                  <div className="flex items-center gap-1 bg-amber-50 dark:bg-amber-900/20 px-2 py-0.5 rounded-full">
                                    <Star size={10} className="text-amber-400 fill-amber-400" />
                                    <span className="text-xs font-bold text-amber-600 dark:text-amber-400">{r.rating}</span>
                                  </div>
                                  <span className="text-xs text-gray-400">{timeAgo(r.created_at)}</span>
                                </div>
                              </div>
                              {r.review && (
                                <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{r.review}</p>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                        <Star size={24} className="text-gray-400" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-700 dark:text-gray-300">No reviews yet</p>
                        <p className="text-sm text-gray-400 mt-1">Be the first to work with {creator.name.split(' ')[0]}!</p>
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* Followers tab */}
              {tab === 'followers' && (
                <motion.div key="followers"
                  initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
                  {ttLoading && ttFollowers.length === 0 ? (
                    <div className="flex items-center justify-center py-20">
                      <div className="w-7 h-7 border-2 border-gray-200 dark:border-gray-700 border-t-brand rounded-full animate-spin" />
                    </div>
                  ) : ttFollowers.length > 0 ? (
                    <div className="space-y-4">
                      <p className="text-xs text-gray-400">
                        Showing {ttFollowers.length.toLocaleString()} of {formatNumber(ttTotal)} followers
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {ttFollowers.map(f => (
                          <div key={f.uid}
                            className="flex items-center gap-3 p-3 rounded-2xl border border-gray-100 dark:border-gray-800 bg-white dark:bg-white/[0.02] hover:border-brand/30 transition-colors">
                            {/* Avatar */}
                            <div className="w-10 h-10 rounded-xl overflow-hidden flex-shrink-0 bg-gray-100 dark:bg-gray-800">
                              {f.avatar ? (
                                <img src={f.avatar} alt="" className="w-full h-full object-cover"
                                  onError={e => { e.currentTarget.style.display = 'none'; }} />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-sm font-bold text-gray-400">
                                  {(f.nickname || f.handle || '?')[0].toUpperCase()}
                                </div>
                              )}
                            </div>
                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-semibold text-gray-900 dark:text-white truncate leading-tight">
                                {f.nickname || f.handle}
                              </p>
                              <p className="text-[11px] text-gray-400 truncate">@{f.handle}</p>
                            </div>
                            {/* Meta */}
                            <div className="flex flex-col items-end gap-1 flex-shrink-0">
                              {f.region && (
                                <span className="text-[10px] text-gray-500 bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full">
                                  {toCountry(f.region)}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                      {ttHasMore && (
                        <button
                          onClick={() => loadTTFollowers(creator.tiktok, ttMinTime)}
                          disabled={ttLoading}
                          className="w-full py-3 rounded-xl border border-gray-200 dark:border-gray-700 text-sm font-semibold text-gray-600 dark:text-gray-400 hover:border-brand hover:text-brand transition-colors disabled:opacity-50"
                        >
                          {ttLoading ? 'Loading…' : 'Load more followers'}
                        </button>
                      )}
                    </div>
                  ) : ttLoaded ? (
                    <div className="flex flex-col items-center justify-center py-20 text-center gap-3">
                      <div className="w-14 h-14 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                        <Users size={24} className="text-gray-400" />
                      </div>
                      <p className="text-sm font-semibold text-gray-600 dark:text-gray-300">No followers data available</p>
                    </div>
                  ) : null}
                </motion.div>
              )}

            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ── Hire modal ── */}
      <Modal isOpen={hireModal} onClose={() => setHireModal(false)} title={`Hire ${creator.name}`}>
        <div className="space-y-4">
          <div className="p-3 bg-brand/5 border border-brand/20 rounded-xl text-xs text-gray-600 dark:text-gray-400">
            Your payment is held in secure escrow until you approve the delivered content.
          </div>
          <div className="form-group">
            <label className="label" htmlFor="hire-price">Your offer (USD)</label>
            <input type="number" min="0.01" step="0.01" id="hire-price" value={budget} onChange={e=>setBudget(e.target.value)} className="input" />
          </div>
          <div className="form-group">
            <label className="label">Campaign Brief</label>
            <textarea value={brief} onChange={e => setBrief(e.target.value)}
              placeholder="Describe deliverables, tone, and brand guidelines…"
              rows={4} className="input resize-none" />
          </div>
          {hireError && <p role="alert" className="notice-inline">{hireError} <Link to="/brand/add-funds">Open wallet</Link></p>}
          <div className="flex gap-3">
            <button onClick={() => setHireModal(false)} className="btn btn-outline btn-md flex-1">Cancel</button>
            <button onClick={handleHire} disabled={hiring} className="btn btn-brand btn-md flex-1">
              {hiring ? 'Sending…' : 'Send Proposal'}
            </button>
          </div>
        </div>
      </Modal>
    </DashboardLayout>
  );
}
