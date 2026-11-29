import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import {
  DollarSign, ShoppingBag, Users, ArrowRight, Plus,
  Zap, BarChart3, MessageSquare, Clock, TrendingUp, Image,
  Sparkles, ExternalLink, ShieldCheck, CheckCircle2, ChevronRight,
} from 'lucide-react';
import './../dashboard-theme.css';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import SEO from '../../components/SEO';
import { supabase } from '../../supabaseClient';
import { getCreatorPosts, getRecentFollowerProfiles, getFollowerCount } from '../../lib/db';
import { formatCurrency, formatNumber, normalizeOrder } from '../../lib/normalize';

/* ── Friendly time-of-day greeting ── */
function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

/* ── Build 6-month earnings chart ── */
function buildEarningsChart(txs) {
  const map = {};
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    map[key] = { month: d.toLocaleString('default', { month: 'short' }), earnings: 0 };
  }
  txs.forEach(tx => {
    if (tx.amount <= 0) return;
    const d = new Date(tx.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (map[key]) map[key].earnings += Number(tx.amount);
  });
  return Object.values(map);
}

/* ── Classic frosted tooltip ── */
const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/90 dark:bg-[color:var(--market-sand)]/90 backdrop-blur-xl border border-white/60 dark:border-white/10 rounded-xl px-4 py-2.5 shadow-xl text-xs">
      <p className="text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] font-medium mb-0.5">{label}</p>
      <p className="font-bold text-[color:var(--market-action)] text-sm tracking-tight">{formatCurrency(payload[0].value)}</p>
    </div>
  );
};

export default function CreatorDashboard() {
  const { user } = useAuth();

  const [orders,        setOrders]        = useState([]);
  const [recentContent, setRecentContent] = useState([]);
  const [transactions,  setTransactions]  = useState([]);
  const [profile,       setProfile]       = useState(null);
  const [followers,     setFollowers]     = useState([]);
  const [followerCount, setFollowerCount] = useState(0);
  const [loading,       setLoading]       = useState(true);
  const [orderFilter,   setOrderFilter]   = useState('active');

  /* ── Initial Data Load ── */
  useEffect(() => {
    if (!user?.id) return;

    async function load() {
      setLoading(true);
      try {
        const [ordRes, txRes, profRes] = await Promise.all([
          supabase
            .from('orders')
            .select('*, brand_profiles(name, logo_url, slug)')
            .eq('creator_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('wallet_transactions')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false })
            .limit(200),
          supabase
            .from('creator_profiles')
            .select('wallet_balance, pending_balance, instagram_followers, tiktok_followers, youtube_followers, name, avatar_url, username, verified')
            .eq('id', user.id)
            .single(),
        ]);

        setOrders(ordRes.data || []);
        setTransactions(txRes.data || []);
        setProfile(profRes.data || null);

        // Fetch posts & followers
        getCreatorPosts(user.id)
          .then(posts => setRecentContent(posts.slice(0, 3)))
          .catch(() => {});

        getRecentFollowerProfiles(user.id, 8)
          .then(setFollowers)
          .catch(() => {});

        getFollowerCount(user.id)
          .then(setFollowerCount)
          .catch(() => {});
      } catch (err) {
        console.error('Error loading dashboard data:', err);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [user?.id]);

  /* ── Realtime updates ── */
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`creator-dash-${user.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'orders', filter: `creator_id=eq.${user.id}`,
      }, payload => {
        if (payload.eventType === 'INSERT') setOrders(p => [payload.new, ...p]);
        else if (payload.eventType === 'UPDATE') setOrders(p => p.map(o => o.id === payload.new.id ? { ...o, ...payload.new } : o));
        else if (payload.eventType === 'DELETE') setOrders(p => p.filter(o => o.id !== payload.old.id));
      })
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'wallet_transactions', filter: `user_id=eq.${user.id}`,
      }, payload => {
        setTransactions(p => [payload.new, ...p]);
        supabase.from('creator_profiles').select('wallet_balance, pending_balance').eq('id', user.id).single()
          .then(({ data }) => { if (data) setProfile(prev => ({ ...prev, ...data })); });
      })
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'follows', filter: `creator_id=eq.${user.id}`,
      }, () => {
        setFollowerCount(c => c + 1);
        getRecentFollowerProfiles(user.id, 8).then(setFollowers).catch(() => {});
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [user?.id]);

  /* ── Computed Metrics ── */
  const walletBalance  = profile?.wallet_balance ?? user?.walletBalance ?? 0;
  const pendingBalance = profile?.pending_balance ?? user?.pendingBalance ?? 0;
  const activeOrders   = orders.filter(o => ['active', 'in_review', 'delivered', 'pending', 'revision'].includes(o.status));
  const completedCount = orders.filter(o => o.status === 'completed').length;
  const totalFollowers = (profile?.instagram_followers || 0) + (profile?.tiktok_followers || 0) + (profile?.youtube_followers || 0) + (followerCount || 0);
  const earningsChart  = buildEarningsChart(transactions);

  const thisMonthKey   = `${new Date().getFullYear()}-${new Date().getMonth()}`;
  const thisMonthEarn  = transactions.filter(tx => {
    const d = new Date(tx.created_at);
    return tx.amount > 0 && `${d.getFullYear()}-${d.getMonth()}` === thisMonthKey;
  }).reduce((s, tx) => s + Number(tx.amount), 0);
  const totalEarnings  = transactions.filter(tx => tx.amount > 0).reduce((s, tx) => s + Number(tx.amount), 0);

  const displayedOrders = (orderFilter === 'active' ? activeOrders : orders).slice(0, 5).map(normalizeOrder);

  /* ── Fast Navigation Shortcuts ── */
  const quickActions = [
    {
      to: '/creator/post/new',
      label: 'Create Content',
      desc: 'Upload photo, reel or video',
      icon: Plus,
      color: 'from-[color:var(--market-action)]/20 to-[color:var(--market-action)]/20 text-[color:var(--market-action)]',
    },
    {
      to: '/creator/campaigns',
      label: 'Find Deals',
      desc: 'Browse brand collaborations',
      icon: Zap,
      color: 'from-[color:var(--market-action)]/20 to-[color:var(--market-action)]/20 text-[color:var(--market-action)]',
    },
    {
      to: '/creator/messages',
      label: 'Client Messages',
      desc: 'Chat with partnering brands',
      icon: MessageSquare,
      color: 'from-[color:var(--market-action)]/20 to-[color:var(--market-action)]/20 text-[color:var(--market-action)]',
    },
    {
      to: '/creator/withdraw',
      label: 'Withdraw Money',
      desc: `${formatCurrency(walletBalance)} ready for payout`,
      icon: DollarSign,
      color: 'from-[color:var(--market-action)]/20 to-[color:var(--market-action)]/20 text-[color:var(--market-action)]',
    },
  ];

  /* ── 4 Hero Metric Cards ── */
  const statCards = [
    {
      title: 'Available Balance',
      value: formatCurrency(walletBalance),
      subtext: 'Ready for payout',
      icon: DollarSign,
      action: { label: 'Withdraw', to: '/creator/withdraw' },
      accent: 'text-[color:var(--market-action)] dark:text-[color:var(--market-action)]',
      glow: 'from-[color:var(--market-action)]/10 to-[color:var(--market-action)]/0',
    },
    {
      title: 'Pending Earnings',
      value: formatCurrency(pendingBalance),
      subtext: 'Protected in escrow',
      icon: Clock,
      action: { label: 'View Escrow', to: '/creator/earnings' },
      accent: 'text-[color:var(--market-action)] dark:text-[color:var(--market-action)]',
      glow: 'from-[color:var(--market-action)]/10 to-[color:var(--market-action)]/0',
    },
    {
      title: 'Active Brand Deals',
      value: activeOrders.length,
      subtext: activeOrders.length === 1 ? '1 project in progress' : `${activeOrders.length} projects in progress`,
      icon: ShoppingBag,
      action: { label: 'View All', to: '/creator/orders' },
      accent: 'text-[color:var(--market-action)] dark:text-[color:var(--market-action)]',
      glow: 'from-[color:var(--market-action)]/10 to-[color:var(--market-action)]/0',
    },
    {
      title: 'Total Audience Reach',
      value: formatNumber(totalFollowers),
      subtext: 'Across all channels',
      icon: Users,
      action: { label: 'Analytics', to: '/creator/analytics' },
      accent: 'text-[color:var(--market-action)] dark:text-[color:var(--market-action)]',
      glow: 'from-[color:var(--market-action)]/10 to-[color:var(--market-action)]/0',
    },
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] workspace-theme gap-3">
          <span className="w-10 h-10 border-4 border-[color:var(--market-action)]/20 border-t-creator rounded-full animate-spin" />
          <p className="text-sm text-[color:var(--desk-muted)] font-medium">Opening your workspace...</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <SEO title="Creator Workspace" noindex={true} />

      <div className="workspace-theme space-y-6">
        {/* ── 1. Classic Frosted Header ── */}
        <div className="relative p-6 sm:p-7 rounded-3xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_8px_32px_0_rgba(31,38,135,0.05)] overflow-hidden">
          {/* Subtle background glow */}
          <div className="absolute top-0 right-0 w-80 h-40 bg-gradient-to-bl from-[color:var(--market-action)]/15 via-[color:var(--market-action)]/10 to-transparent blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="relative">
                {profile?.avatar_url || user?.avatar ? (
                  <img
                    src={profile?.avatar_url || user?.avatar}
                    alt={user?.name}
                    className="w-14 h-14 rounded-2xl object-cover ring-2 ring-white/80 dark:ring-white/20 shadow-md"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-gradient-creator flex items-center justify-center text-white font-bold text-xl ring-2 ring-white/80 dark:ring-white/20 shadow-md">
                    {user?.name?.charAt(0)?.toUpperCase() || 'C'}
                  </div>
                )}
                <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-400 border-2 border-white dark:border-[#09090F] rounded-full" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[color:var(--market-text)] dark:text-white tracking-tight">
                    {greeting()}, {user?.name?.split(' ')[0] || 'Creator'}
                  </h1>
                  {profile?.verified && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      <ShieldCheck size={12} /> Verified
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] mt-0.5">
                  Welcome to your creator suite. You have <strong className="text-[color:var(--market-text)] dark:text-[color:var(--market-text)]">{activeOrders.length} active collaboration{activeOrders.length === 1 ? '' : 's'}</strong> and <strong className="text-emerald-600 dark:text-emerald-400">{formatCurrency(walletBalance)}</strong> available to withdraw.
                </p>
              </div>
            </div>

            {/* Header Action Shortcuts */}
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/creator/campaigns"
                className="btn btn-outline btn-md bg-white/60 dark:bg-white/[0.04] backdrop-blur-md border border-white/60 dark:border-white/[0.08] hover:bg-white/80 dark:hover:bg-white/[0.08] text-[color:var(--market-text)] dark:text-[color:var(--market-text)] shadow-sm"
              >
                <Zap size={15} className="text-[color:var(--market-action)]" />
                <span>Explore Deals</span>
              </Link>
              <Link
                to="/creator/post/new"
                className="btn btn-creator btn-md shadow-glow-creator hover:scale-[1.02] transition-transform"
              >
                <Plus size={16} />
                <span>New Post</span>
              </Link>
            </div>
          </div>
        </div>

        {/* ── 2. Metric Grid (4 High-Clarity Classic Glass Cards) ── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card, idx) => (
            <motion.div
              key={card.title}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="relative p-5 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)] hover:shadow-card-hover hover:border-white dark:hover:border-white/20 transition-all duration-300 group overflow-hidden"
            >
              {/* Corner ambient glow */}
              <div className={`absolute top-0 right-0 w-28 h-28 bg-gradient-to-bl ${card.glow} rounded-bl-full pointer-events-none transition-opacity group-hover:opacity-100 opacity-60`} />

              <div className="flex items-center justify-between mb-3 relative z-10">
                <span className="text-xs font-semibold text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] uppercase tracking-wider font-heading">
                  {card.title}
                </span>
                <div className="w-9 h-9 rounded-xl bg-white/80 dark:bg-white/[0.06] backdrop-blur-md border border-white/70 dark:border-white/[0.08] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                  <card.icon size={17} className={card.accent} />
                </div>
              </div>

              <div className="relative z-10 flex items-baseline justify-between">
                <div>
                  <p className="text-2xl sm:text-3xl font-heading font-extrabold text-[color:var(--market-text)] dark:text-white tracking-tight leading-none">
                    {card.value}
                  </p>
                  <p className="text-xs text-[color:var(--desk-muted)] mt-1.5 font-medium">{card.subtext}</p>
                </div>
                <Link
                  to={card.action.to}
                  className="text-xs font-semibold text-[color:var(--market-action)] hover:text-[color:var(--market-action)]/80 flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity translate-x-1 group-hover:translate-x-0"
                >
                  <span>{card.action.label}</span>
                  <ChevronRight size={13} />
                </Link>
              </div>
            </motion.div>
          ))}
        </div>

        {/* ── 3. Quick Action Hub ("What would you like to do?") ── */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                Quick Actions
              </h2>
              <p className="text-xs text-[color:var(--desk-muted)]">Direct shortcuts to power your daily creator workflow</p>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {quickActions.map(action => (
              <Link key={action.to} to={action.to}>
                <motion.div
                  whileHover={{ y: -2 }}
                  className="p-3.5 rounded-xl bg-white/50 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/[0.06] hover:border-white dark:hover:border-white/20 transition-all flex items-center gap-3 group"
                >
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${action.color} backdrop-blur-md flex items-center justify-center flex-shrink-0 shadow-sm group-hover:scale-105 transition-transform`}>
                    <action.icon size={18} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[color:var(--market-text)] dark:text-white leading-tight truncate">
                      {action.label}
                    </p>
                    <p className="text-[11px] text-[color:var(--desk-muted)] truncate mt-0.5">
                      {action.desc}
                    </p>
                  </div>
                  <ArrowRight size={13} className="text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] group-hover:text-[color:var(--market-text)] dark:group-hover:text-[color:var(--desk-muted)] flex-shrink-0 transition-colors" />
                </motion.div>
              </Link>
            ))}
          </div>
        </div>

        {/* ── 4. Main Two-Column Layout ── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── Left Column: Orders & Earnings (2 Cols) ── */}
          <div className="lg:col-span-2 space-y-6">

            {/* Orders & Collaborations */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Collaborations & Orders
                  </h2>
                  <p className="text-xs text-[color:var(--desk-muted)]">Manage campaign deliverables and brand milestones</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="flex p-0.5 bg-gray-200/50 dark:bg-white/[0.05] rounded-xl text-xs">
                    <button
                      onClick={() => setOrderFilter('active')}
                      className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                        orderFilter === 'active'
                          ? 'bg-white dark:bg-white/10 text-[color:var(--market-text)] dark:text-white shadow-sm'
                          : 'text-[color:var(--desk-muted)] hover:text-[color:var(--market-text)] dark:hover:text-white'
                      }`}
                    >
                      Active ({activeOrders.length})
                    </button>
                    <button
                      onClick={() => setOrderFilter('all')}
                      className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                        orderFilter === 'all'
                          ? 'bg-white dark:bg-white/10 text-[color:var(--market-text)] dark:text-white shadow-sm'
                          : 'text-[color:var(--desk-muted)] hover:text-[color:var(--market-text)] dark:hover:text-white'
                      }`}
                    >
                      Recent All ({orders.length})
                    </button>
                  </div>
                  <Link to="/creator/orders" className="btn btn-ghost btn-sm text-[color:var(--market-action)] gap-1 hover:bg-white/50 dark:hover:bg-white/10">
                    View all <ArrowRight size={13} />
                  </Link>
                </div>
              </div>

              {displayedOrders.length === 0 ? (
                <div className="text-center py-12 rounded-2xl bg-white/20 dark:bg-white/[0.01] border border-dashed border-gray-200 dark:border-gray-800">
                  <div className="w-12 h-12 rounded-2xl bg-[color:var(--market-action)]/10 text-[color:var(--market-action)] flex items-center justify-center mx-auto mb-3">
                    <ShoppingBag size={22} />
                  </div>
                  <h3 className="text-sm font-semibold text-[color:var(--market-text)] dark:text-[color:var(--market-text)]">
                    {orderFilter === 'active' ? 'No active collaborations right now' : 'No collaborations yet'}
                  </h3>
                  <p className="text-xs text-[color:var(--desk-muted)] mt-1 max-w-sm mx-auto">
                    Apply to verified brand campaigns to receive deals, create deliverables, and earn escrow-protected payouts.
                  </p>
                  <Link to="/creator/campaigns" className="btn btn-creator btn-sm mt-4">
                    <Zap size={14} /> Browse Brand Deals
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {displayedOrders.map(order => (
                    <Link key={order.id} to={`/creator/orders/${order.id}`}>
                      <motion.div
                        whileHover={{ scale: 1.005 }}
                        className="p-3.5 rounded-xl bg-white/50 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/[0.06] hover:border-white dark:hover:border-white/20 transition-all flex items-center justify-between gap-4 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {order.brandLogo ? (
                            <img
                              src={order.brandLogo}
                              alt=""
                              className="w-10 h-10 rounded-xl object-cover ring-1 ring-black/5 dark:ring-white/10 flex-shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gradient-brand flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm">
                              {order.brandName?.charAt(0) || 'B'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[color:var(--market-text)] dark:text-white truncate">
                              {order.title}
                            </p>
                            <p className="text-xs text-[color:var(--desk-muted)] truncate mt-0.5">
                              {order.brandName} · Due {order.dueDate ? new Date(order.dueDate).toLocaleDateString() : 'Flexible'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 flex-shrink-0">
                          <div className="text-right">
                            <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                              {formatCurrency(order.creator_earnings || order.amount)}
                            </p>
                            <div className="mt-0.5">
                              <StatusBadge status={order.status} />
                            </div>
                          </div>
                          <ChevronRight size={16} className="text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] group-hover:text-[color:var(--market-text)] dark:group-hover:text-[color:var(--desk-muted)] transition-colors" />
                        </div>
                      </motion.div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Earnings Chart */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Earnings Performance
                  </h2>
                  <p className="text-xs text-[color:var(--desk-muted)]">6-month revenue history</p>
                </div>
                <Link to="/creator/earnings" className="btn btn-ghost btn-sm text-[color:var(--market-action)] gap-1 hover:bg-white/50 dark:hover:bg-white/10">
                  Full history <ArrowRight size={13} />
                </Link>
              </div>

              {earningsChart.every(d => d.earnings === 0) ? (
                <div className="h-52 flex flex-col items-center justify-center text-center">
                  <TrendingUp size={28} className="text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] mb-2" />
                  <p className="text-sm font-medium text-[color:var(--desk-muted)]">No earnings recorded yet</p>
                  <p className="text-xs text-[color:var(--desk-muted)] mt-0.5">Payouts will automatically chart here as orders complete</p>
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={earningsChart} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
                      <defs>
                        <linearGradient id="creatorRevenueGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="var(--market-action)" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="var(--market-action)" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(156, 163, 175, 0.15)" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11, fill: 'var(--desk-muted)' }} axisLine={false} tickLine={false} />
                      <YAxis
                        tick={{ fontSize: 11, fill: 'var(--desk-muted)' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={v => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
                      />
                      <Tooltip content={<CustomTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="earnings"
                        stroke="var(--market-action)"
                        strokeWidth={2.5}
                        fill="url(#creatorRevenueGrad)"
                        dot={{ r: 3, fill: 'var(--market-action)', strokeWidth: 0 }}
                        activeDot={{ r: 5 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Summary Stats Row */}
              <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-white/40 dark:border-white/[0.06]">
                <div className="text-center p-2 rounded-xl bg-white/30 dark:bg-white/[0.02]">
                  <p className="text-xs text-[color:var(--desk-muted)] font-medium">This Month</p>
                  <p className="text-base sm:text-lg font-heading font-bold text-[color:var(--market-text)] dark:text-white mt-0.5">
                    {formatCurrency(thisMonthEarn)}
                  </p>
                </div>
                <div className="text-center p-2 rounded-xl bg-white/30 dark:bg-white/[0.02]">
                  <p className="text-xs text-[color:var(--desk-muted)] font-medium">All Time</p>
                  <p className="text-base sm:text-lg font-heading font-bold text-[color:var(--market-text)] dark:text-white mt-0.5">
                    {formatCurrency(totalEarnings)}
                  </p>
                </div>
                <div className="text-center p-2 rounded-xl bg-white/30 dark:bg-white/[0.02]">
                  <p className="text-xs text-[color:var(--desk-muted)] font-medium">Deals Done</p>
                  <p className="text-base sm:text-lg font-heading font-bold text-[color:var(--market-text)] dark:text-white mt-0.5">
                    {completedCount}
                  </p>
                </div>
              </div>
            </div>

          </div>

          {/* ── Right Column: Socials, Content, & Community (1 Col) ── */}
          <div className="space-y-6">

            {/* Social Channels */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Connected Channels
                  </h2>
                  <p className="text-xs text-[color:var(--desk-muted)]">Verified platform stats</p>
                </div>
                <Link to="/creator/profile/edit" className="btn btn-ghost btn-sm text-[color:var(--market-action)] gap-1 hover:bg-white/50 dark:hover:bg-white/10">
                  Edit <ArrowRight size={13} />
                </Link>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    name: 'Instagram',
                    followers: profile?.instagram_followers || 0,
                    color: 'text-[color:var(--market-action)]',
                    bg: 'bg-[color:var(--market-action)]/10',
                    icon: (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
                        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
                        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
                      </svg>
                    ),
                  },
                  {
                    name: 'TikTok',
                    followers: profile?.tiktok_followers || 0,
                    color: 'text-[color:var(--market-text)] dark:text-white',
                    bg: 'bg-gray-500/10 dark:bg-white/10',
                    icon: (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 0 0-.79-.05 6.34 6.34 0 0 0-6.34 6.34 6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.33-6.34V8.69a8.18 8.18 0 0 0 4.78 1.52V6.76a4.85 4.85 0 0 1-1.01-.07z" />
                      </svg>
                    ),
                  },
                  {
                    name: 'YouTube',
                    followers: profile?.youtube_followers || 0,
                    color: 'text-red-500',
                    bg: 'bg-red-500/10',
                    icon: (
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.95-1.95C18.88 4 12 4 12 4s-6.88 0-8.59.47A2.78 2.78 0 0 0 1.46 6.42 29 29 0 0 0 1 12a29 29 0 0 0 .46 5.58a2.78 2.78 0 0 0 1.95 1.95C5.12 20 12 20 12 20s6.88 0 8.59-.47a2.78 2.78 0 0 0 1.95-1.95A29 29 0 0 0 23 12a29 29 0 0 0-.46-5.58z" />
                        <polygon points="9.75,15.02 15.5,12 9.75,8.98" fill="white" />
                      </svg>
                    ),
                  },
                ].map(platform => (
                  <div
                    key={platform.name}
                    className="p-3 rounded-xl bg-white/50 dark:bg-white/[0.02] border border-white/50 dark:border-white/[0.06] flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className={`w-8 h-8 rounded-lg ${platform.bg} ${platform.color} flex items-center justify-center`}>
                        {platform.icon}
                      </div>
                      <span className="text-sm font-semibold text-[color:var(--market-text)] dark:text-[color:var(--market-text)]">
                        {platform.name}
                      </span>
                    </div>
                    <span className="text-sm font-heading font-bold text-[color:var(--market-text)] dark:text-white">
                      {platform.followers > 0 ? formatNumber(platform.followers) : '—'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Posts / Showcase */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Recent Content
                  </h2>
                  <p className="text-xs text-[color:var(--desk-muted)]">Your latest uploads</p>
                </div>
                <Link to="/creator/feed" className="btn btn-ghost btn-sm text-[color:var(--market-action)] gap-1 hover:bg-white/50 dark:hover:bg-white/10">
                  View feed <ArrowRight size={13} />
                </Link>
              </div>

              {recentContent.length === 0 ? (
                <div className="text-center py-8 rounded-xl bg-white/20 dark:bg-white/[0.01] border border-dashed border-gray-200 dark:border-gray-800">
                  <Image size={24} className="text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] mx-auto mb-2" />
                  <p className="text-xs font-semibold text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)]">No posts published yet</p>
                  <Link to="/creator/post/new" className="btn btn-creator btn-sm mt-3">
                    <Plus size={12} /> Upload Content
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentContent.map(post => {
                    const thumb = post.thumbnail_url || post.media_url;
                    return (
                      <Link key={post.id} to="/creator/feed" className="block group">
                        <div className="p-2.5 rounded-xl bg-white/50 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/[0.06] hover:border-white dark:hover:border-white/20 transition-all flex items-center gap-3">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt=""
                              className="w-12 h-12 rounded-lg object-cover flex-shrink-0 bg-gray-100 dark:bg-gray-800"
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-lg bg-[color:var(--market-action)]/10 text-[color:var(--market-action)] flex items-center justify-center flex-shrink-0">
                              <Image size={18} />
                            </div>
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium text-[color:var(--market-text)] dark:text-[color:var(--market-text)] line-clamp-1 group-hover:text-[color:var(--market-action)] transition-colors">
                              {post.caption || post.title || 'Untitled post'}
                            </p>
                            <p className="text-[11px] text-[color:var(--desk-muted)] mt-1">
                              ❤️ {formatNumber(post.likes || post.like_count || 0)} · 💬 {formatNumber(post.comments || post.comment_count || 0)}
                            </p>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Community Follower Pulse */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Follower Pulse
                  </h2>
                  <span className="flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Live
                  </span>
                </div>
                <span className="text-xs text-[color:var(--desk-muted)] font-medium">{formatNumber(followerCount)} on OgisBack</span>
              </div>

              {followers.length === 0 ? (
                <p className="text-xs text-[color:var(--desk-muted)] text-center py-4">Share your profile link to grow followers</p>
              ) : (
                <div className="grid grid-cols-4 gap-2.5">
                  {followers.slice(0, 8).map(f => (
                    <div key={f.follower_id} className="flex flex-col items-center text-center group">
                      {f.avatar ? (
                        <img
                          src={f.avatar}
                          alt={f.name}
                          className="w-10 h-10 rounded-full object-cover ring-2 ring-white/60 dark:ring-white/10 group-hover:scale-105 transition-transform"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[color:var(--market-action)]/30 to-[color:var(--market-action)]/30 flex items-center justify-center text-white font-bold text-xs ring-2 ring-white/60 dark:ring-white/10 group-hover:scale-105 transition-transform">
                          {f.name?.charAt(0)?.toUpperCase() || '?'}
                        </div>
                      )}
                      <p className="text-[10px] font-medium text-[color:var(--market-text)] dark:text-[color:var(--desk-muted)] truncate w-full mt-1">
                        {f.name}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

        </div>
      </div>
    </DashboardLayout>
  );
}
