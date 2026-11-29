import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';
import {
  Search, Megaphone, ShoppingBag, DollarSign, Users,
  ArrowRight, Plus, Zap, CheckCircle, Clock, AlertCircle,
  CreditCard, BookMarked, ChevronRight, Sparkles, MessageSquare,
} from 'lucide-react';
import './../dashboard-theme.css';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { StatusBadge } from '../../components/ui/Badge';
import { useAuth } from '../../context/AuthContext';
import SEO from '../../components/SEO';
import { supabase } from '../../supabaseClient';
import { formatCurrency, formatNumber, normalizeOrder } from '../../lib/normalize';

/* ── Helpers ── */
function monthLabel(d) {
  return new Date(d).toLocaleString('default', { month: 'short' });
}

function buildSpendChart(orders) {
  const map = {};
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    map[key] = { month: monthLabel(d), spend: 0 };
  }
  orders.forEach(o => {
    if (!['completed', 'paid'].includes(o.status)) return;
    const d = new Date(o.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    if (map[key]) map[key].spend += Number(o.amount || 0);
  });
  return Object.values(map);
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white/90 dark:bg-[color:var(--market-sand)]/90 backdrop-blur-xl border border-white/60 dark:border-white/10 rounded-xl px-4 py-2.5 shadow-xl text-xs">
      <p className="text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] font-medium mb-0.5">{label}</p>
      <p className="font-bold text-[color:var(--market-action)] text-sm tracking-tight">{formatCurrency(payload[0].value)}</p>
    </div>
  );
};

export default function BrandDashboard() {
  const { user } = useAuth();

  const [orders,     setOrders]     = useState([]);
  const [campaigns,  setCampaigns]  = useState([]);
  const [creators,   setCreators]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [orderFilter, setOrderFilter] = useState('active');

  /* ── Initial Load ── */
  useEffect(() => {
    if (!user?.id) return;

    async function load() {
      setLoading(true);
      try {
        const [ordRes, camRes, crRes] = await Promise.all([
          supabase
            .from('orders')
            .select('*, creator_profiles(name, username, avatar_url), brand_profiles(name, logo_url)')
            .eq('brand_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('campaigns')
            .select('id, title, status, budget_min, budget_max, created_at')
            .eq('brand_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('creator_profiles')
            .select('id, name, username, avatar_url, rating, instagram_followers, tiktok_followers, niche')
            .order('rating', { ascending: false })
            .limit(4),
        ]);

        setOrders(ordRes.data || []);
        setCampaigns(camRes.data || []);
        setCreators(crRes.data || []);
      } catch (err) {
        console.error('Error loading brand dashboard:', err);
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [user?.id]);

  /* ── Realtime ── */
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`brand-dash-${user.id}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'orders', filter: `brand_id=eq.${user.id}`,
      }, payload => {
        if (payload.eventType === 'INSERT') setOrders(prev => [payload.new, ...prev]);
        else if (payload.eventType === 'UPDATE') setOrders(prev => prev.map(o => o.id === payload.new.id ? { ...o, ...payload.new } : o));
        else if (payload.eventType === 'DELETE') setOrders(prev => prev.filter(o => o.id !== payload.old.id));
      })
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'campaigns', filter: `brand_id=eq.${user.id}`,
      }, payload => {
        if (payload.eventType === 'INSERT') setCampaigns(prev => [payload.new, ...prev]);
        else if (payload.eventType === 'UPDATE') setCampaigns(prev => prev.map(c => c.id === payload.new.id ? { ...c, ...payload.new } : c));
        else if (payload.eventType === 'DELETE') setCampaigns(prev => prev.filter(c => c.id !== payload.old.id));
      })
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, [user?.id]);

  /* ── Computed Stats ── */
  const totalSpent      = orders.filter(o => ['completed', 'paid'].includes(o.status)).reduce((s, o) => s + Number(o.amount || 0), 0);
  const activeCampaigns = campaigns.filter(c => c.status === 'active').length;
  const activeOrders    = orders.filter(o => ['active', 'in_review', 'delivered', 'pending', 'revision'].includes(o.status));
  const reviewCount     = orders.filter(o => ['in_review', 'delivered'].includes(o.status)).length;
  const creatorsHired   = new Set(orders.map(o => o.creator_id).filter(Boolean)).size;
  const spendChart      = buildSpendChart(orders);
  const displayedOrders = (orderFilter === 'active' ? activeOrders : orders).slice(0, 5).map(normalizeOrder);

  /* ── 4 Hero Metric Cards ── */
  const statCards = [
    {
      title: 'Total Capital Spent',
      value: formatCurrency(totalSpent),
      subtext: 'Paid across verified orders',
      icon: DollarSign,
      action: { label: 'Payments', to: '/brand/payments' },
      accent: 'text-[color:var(--market-action)] dark:text-[color:var(--market-action)]',
      glow: 'from-[color:var(--market-action)]/10 to-[color:var(--market-action)]/0',
    },
    {
      title: 'Active Campaigns',
      value: activeCampaigns,
      subtext: activeCampaigns === 1 ? '1 campaign live' : `${activeCampaigns} campaigns live`,
      icon: Megaphone,
      action: { label: 'Manage', to: '/brand/campaigns' },
      accent: 'text-[color:var(--market-action)] dark:text-[color:var(--market-action)]',
      glow: 'from-[color:var(--market-action)]/10 to-[color:var(--market-action)]/0',
    },
    {
      title: 'Orders In Flight',
      value: activeOrders.length,
      subtext: reviewCount > 0 ? `${reviewCount} awaiting your review` : 'All on track',
      icon: ShoppingBag,
      action: { label: 'View Orders', to: '/brand/orders' },
      accent: 'text-[color:var(--market-action)] dark:text-[color:var(--market-action)]',
      glow: 'from-[color:var(--market-action)]/10 to-[color:var(--market-action)]/0',
    },
    {
      title: 'Creators Hired',
      value: creatorsHired,
      subtext: 'Across your brand deals',
      icon: Users,
      action: { label: 'Find More', to: '/brand/discover' },
      accent: 'text-[color:var(--market-action)] dark:text-[color:var(--market-action)]',
      glow: 'from-[color:var(--market-action)]/10 to-[color:var(--market-action)]/0',
    },
  ];

  /* ── Quick Action Shortcuts ── */
  const quickActions = [
    {
      to: '/brand/discover',
      label: 'Discover Creators',
      desc: 'Browse verified creators by niche',
      icon: Search,
      color: 'from-[color:var(--market-action)]/20 to-[color:var(--market-action)]/20 text-[color:var(--market-action)]',
    },
    {
      to: '/brand/campaigns/new',
      label: 'Create Campaign',
      desc: 'Launch a new brief for creators',
      icon: Plus,
      color: 'from-[color:var(--market-action)]/20 to-[color:var(--market-action)]/20 text-[color:var(--market-action)]',
    },
    {
      to: '/brand/messages',
      label: 'Direct Messages',
      desc: 'Chat with partnering creators',
      icon: MessageSquare,
      color: 'from-[color:var(--market-action)]/20 to-[color:var(--market-action)]/20 text-[color:var(--market-action)]',
    },
    {
      to: '/brand/saved',
      label: 'Saved Creators',
      desc: 'Your bookmarked talent list',
      icon: BookMarked,
      color: 'from-[color:var(--market-action)]/20 to-[color:var(--market-action)]/20 text-[color:var(--market-action)]',
    },
  ];

  if (loading) {
    return (
      <DashboardLayout>
        <div className="flex flex-col items-center justify-center min-h-[60vh] workspace-theme gap-3">
          <span className="w-10 h-10 border-4 border-[color:var(--market-action)]/20 border-t-brand rounded-full animate-spin" />
          <p className="text-sm text-[color:var(--desk-muted)] font-medium">Opening brand console...</p>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <SEO title="Brand Workspace" noindex={true} />

      <div className="workspace-theme space-y-6">
        {/* ── 1. Classic Frosted Header ── */}
        <div className="relative p-6 sm:p-7 rounded-3xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_8px_32px_0_rgba(31,38,135,0.05)] overflow-hidden">
          <div className="absolute top-0 right-0 w-80 h-40 bg-gradient-to-bl from-[color:var(--market-action)]/15 via-[color:var(--market-action)]/10 to-transparent blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="relative">
                {user?.logo || user?.avatar ? (
                  <img
                    src={user?.logo || user?.avatar}
                    alt={user?.name}
                    className="w-14 h-14 rounded-2xl object-cover ring-2 ring-white/80 dark:ring-white/20 shadow-md"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-2xl bg-gradient-brand flex items-center justify-center text-white font-bold text-xl ring-2 ring-white/80 dark:ring-white/20 shadow-md">
                    {user?.name?.charAt(0)?.toUpperCase() || 'B'}
                  </div>
                )}
                <span className="absolute -bottom-1 -right-1 w-4 h-4 bg-emerald-400 border-2 border-white dark:border-[#09090F] rounded-full" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-heading font-bold text-[color:var(--market-text)] dark:text-white tracking-tight">
                  Welcome back, {user?.name || 'Brand Partner'}
                </h1>
                <p className="text-xs sm:text-sm text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] mt-0.5">
                  Manage campaigns and track creator deliverables. {reviewCount > 0 ? (
                    <strong className="text-[color:var(--market-action)] dark:text-[color:var(--market-action)] font-semibold">{reviewCount} deliverable{reviewCount === 1 ? '' : 's'} ready for your review</strong>
                  ) : (
                    <span>All orders are on schedule.</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to="/brand/discover"
                className="btn btn-outline btn-md bg-white/60 dark:bg-white/[0.04] backdrop-blur-md border border-white/60 dark:border-white/[0.08] hover:bg-white/80 dark:hover:bg-white/[0.08] text-[color:var(--market-text)] dark:text-[color:var(--market-text)] shadow-sm"
              >
                <Search size={15} className="text-[color:var(--market-action)]" />
                <span>Find Creators</span>
              </Link>
              <Link
                to="/brand/campaigns/new"
                className="btn btn-brand btn-md shadow-glow-brand hover:scale-[1.02] transition-transform"
              >
                <Plus size={16} />
                <span>New Campaign</span>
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

        {/* ── 3. Quick Action Hub ── */}
        <div className="p-5 sm:p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                Brand Quick Actions
              </h2>
              <p className="text-xs text-[color:var(--desk-muted)]">Launch campaigns, find creators, and manage payouts</p>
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

          {/* ── Left Column: Orders & Spend (2 Cols) ── */}
          <div className="lg:col-span-2 space-y-6">

            {/* Orders & Deliverables */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
                <div>
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Deliverables & Orders
                  </h2>
                  <p className="text-xs text-[color:var(--desk-muted)]">Review creator content submissions and approve releases</p>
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
                  <Link to="/brand/orders" className="btn btn-ghost btn-sm text-[color:var(--market-action)] gap-1 hover:bg-white/50 dark:hover:bg-white/10">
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
                    {orderFilter === 'active' ? 'No active orders in progress' : 'No brand orders yet'}
                  </h3>
                  <p className="text-xs text-[color:var(--desk-muted)] mt-1 max-w-sm mx-auto">
                    Browse verified creators, send booking proposals, or launch a public campaign to start receiving pitches.
                  </p>
                  <Link to="/brand/discover" className="btn btn-brand btn-sm mt-4">
                    <Search size={14} /> Discover Creators
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {displayedOrders.map(order => (
                    <Link key={order.id} to={`/brand/orders/${order.id}`}>
                      <motion.div
                        whileHover={{ scale: 1.005 }}
                        className="p-3.5 rounded-xl bg-white/50 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/[0.06] hover:border-white dark:hover:border-white/20 transition-all flex items-center justify-between gap-4 group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {order.creatorAvatar ? (
                            <img
                              src={order.creatorAvatar}
                              alt=""
                              className="w-10 h-10 rounded-xl object-cover ring-1 ring-black/5 dark:ring-white/10 flex-shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gradient-creator flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow-sm">
                              {order.creatorName?.charAt(0) || 'C'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[color:var(--market-text)] dark:text-white truncate">
                              {order.title}
                            </p>
                            <p className="text-xs text-[color:var(--desk-muted)] truncate mt-0.5">
                              {order.creatorName} · {order.dueDate ? `Due ${new Date(order.dueDate).toLocaleDateString()}` : 'Flexible'}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 flex-shrink-0">
                          <div className="text-right">
                            <p className="text-sm font-bold text-[color:var(--market-text)] dark:text-white">
                              {formatCurrency(order.amount)}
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

            {/* Spend Chart */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Campaign Spend Over Time
                  </h2>
                  <p className="text-xs text-[color:var(--desk-muted)]">Monthly budget and order expenditure</p>
                </div>
                <Link to="/brand/payments" className="btn btn-ghost btn-sm text-[color:var(--market-action)] gap-1 hover:bg-white/50 dark:hover:bg-white/10">
                  Full billing <ArrowRight size={13} />
                </Link>
              </div>

              {spendChart.every(d => d.spend === 0) ? (
                <div className="h-52 flex flex-col items-center justify-center text-center">
                  <Zap size={28} className="text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)] mb-2" />
                  <p className="text-sm font-medium text-[color:var(--desk-muted)]">No spend recorded yet</p>
                  <p className="text-xs text-[color:var(--desk-muted)] mt-0.5">Spend analytics appear as you fund orders and pay creators</p>
                </div>
              ) : (
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={spendChart} margin={{ top: 10, right: 10, bottom: 0, left: 0 }}>
                      <defs>
                        <linearGradient id="brandSpendGrad" x1="0" y1="0" x2="0" y2="1">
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
                        dataKey="spend"
                        stroke="var(--market-action)"
                        strokeWidth={2.5}
                        fill="url(#brandSpendGrad)"
                        dot={{ r: 3, fill: 'var(--market-action)', strokeWidth: 0 }}
                        activeDot={{ r: 5 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

          </div>

          {/* ── Right Column: Top Creators & Live Campaigns (1 Col) ── */}
          <div className="space-y-6">

            {/* Top Recommended Creators */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Top Creators
                  </h2>
                  <p className="text-xs text-[color:var(--desk-muted)]">High-converting talent</p>
                </div>
                <Link to="/brand/discover" className="btn btn-ghost btn-sm text-[color:var(--market-action)] gap-1 hover:bg-white/50 dark:hover:bg-white/10">
                  See all <ArrowRight size={13} />
                </Link>
              </div>

              {creators.length === 0 ? (
                <p className="text-xs text-[color:var(--desk-muted)] text-center py-6">No creators currently listed</p>
              ) : (
                <div className="space-y-2.5">
                  {creators.map(c => (
                    <Link key={c.id} to={`/brand/discover/${c.username}`}>
                      <div className="p-3 rounded-xl bg-white/50 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/[0.06] hover:border-white dark:hover:border-white/20 transition-all flex items-center justify-between group">
                        <div className="flex items-center gap-3 min-w-0">
                          {c.avatar_url ? (
                            <img
                              src={c.avatar_url}
                              alt=""
                              className="w-10 h-10 rounded-xl object-cover ring-1 ring-black/5 dark:ring-white/10 flex-shrink-0 shadow-sm"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-xl bg-gradient-creator flex items-center justify-center text-white font-bold text-xs flex-shrink-0 shadow-sm">
                              {c.name?.charAt(0) || 'C'}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[color:var(--market-text)] dark:text-white truncate group-hover:text-[color:var(--market-action)] transition-colors">
                              {c.name}
                            </p>
                            <p className="text-xs text-[color:var(--desk-muted)] truncate">
                              {c.niche?.[0] || 'Creator'} · {formatNumber((c.instagram_followers || 0) + (c.tiktok_followers || 0))} reach
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[color:var(--market-action)] bg-[color:var(--market-action)]/10 px-2 py-1 rounded-lg flex-shrink-0">
                          ★ {c.rating ? c.rating.toFixed(1) : '5.0'}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Campaign Pipeline */}
            <div className="p-6 rounded-2xl bg-white/40 dark:bg-white/[0.03] backdrop-blur-2xl border border-white/60 dark:border-white/[0.08] shadow-[0_4px_24px_rgba(0,0,0,0.03)]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-heading font-semibold text-[color:var(--market-text)] dark:text-white">
                    Live Campaigns
                  </h2>
                  <p className="text-xs text-[color:var(--desk-muted)]">Open opportunities</p>
                </div>
                <Link to="/brand/campaigns" className="btn btn-ghost btn-sm text-[color:var(--market-action)] gap-1 hover:bg-white/50 dark:hover:bg-white/10">
                  Manage <ArrowRight size={13} />
                </Link>
              </div>

              {campaigns.length === 0 ? (
                <div className="text-center py-6 rounded-xl bg-white/20 dark:bg-white/[0.01] border border-dashed border-gray-200 dark:border-gray-800">
                  <p className="text-xs font-semibold text-[color:var(--desk-muted)] dark:text-[color:var(--desk-muted)]">No active campaigns</p>
                  <Link to="/brand/campaigns/new" className="btn btn-brand btn-sm mt-3">
                    <Plus size={12} /> Post New Campaign
                  </Link>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {campaigns.slice(0, 3).map(cam => (
                    <Link key={cam.id} to={`/brand/campaigns/${cam.id}`}>
                      <div className="p-3 rounded-xl bg-white/50 dark:bg-white/[0.02] hover:bg-white/80 dark:hover:bg-white/[0.06] border border-white/50 dark:border-white/[0.06] hover:border-white dark:hover:border-white/20 transition-all flex items-center justify-between">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[color:var(--market-text)] dark:text-white truncate">
                            {cam.title}
                          </p>
                          <p className="text-xs text-[color:var(--desk-muted)] mt-0.5">
                            Budget: {formatCurrency(cam.budget_min || 0)} - {formatCurrency(cam.budget_max || 0)}
                          </p>
                        </div>
                        <StatusBadge status={cam.status} />
                      </div>
                    </Link>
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
