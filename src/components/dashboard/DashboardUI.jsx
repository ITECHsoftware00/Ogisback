import { useState, createElement } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus, RefreshCw } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { formatCurrency, normalizeOrder } from '../../lib/normalize';

export function DashboardHeader({ title, subtitle, action, to }) {
  return <header className="dash-header"><div><h1>{title}</h1><p>{subtitle}</p></div>
    <Link className="dash-button dash-primary" to={to}><Plus size={16} />{action}</Link></header>;
}

export function Metrics({ items, loading }) {
  return <dl className="dash-metrics" aria-label="Account overview" aria-busy={loading}>
    {items.map(item => <div key={item.label}><dt>{item.label}</dt><dd>{loading ? <span className="dash-skeleton" /> : item.value}</dd><p>{item.note}</p></div>)}
  </dl>;
}

export function Panel({ title, description, to, action = 'View all', children, className = '' }) {
  return <section className={`dash-panel ${className}`}><div className="dash-panel-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div>
    {to && <Link className="dash-text-link" to={to}>{action}<ArrowRight size={14} /></Link>}</div>{children}</section>;
}

export function Feedback({ loading, error, onRetry, children }) {
  if (loading) return <div className="dash-loading" role="status"><span className="sr-only">Loading dashboard data</span>{[1, 2, 3].map(n => <span className="dash-skeleton" key={n} />)}</div>;
  if (error) return <div className="dash-error" role="alert"><p>{error}</p><button type="button" className="dash-button" onClick={onRetry}><RefreshCw size={14} />Retry</button></div>;
  return children;
}

export function EmptyState({ title, description, to, action }) {
  return <div className="dash-empty"><h3>{title}</h3><p>{description}</p>{to && <Link className="dash-text-link" to={to}>{action}<ArrowRight size={14} /></Link>}</div>;
}

export function Avatar({ src, name = '', square = false }) {
  const [failedSrc, setFailedSrc] = useState(null);
  return <span className={`dash-avatar${square ? ' dash-avatar-square' : ''}`}>
    {src && failedSrc !== src ? <img src={src} alt="" onError={() => setFailedSrc(src)} /> : name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '—'}
  </span>;
}

export function OrderList({ orders, role, loading, error, onRetry }) {
  const [filter, setFilter] = useState('active');
  const active = orders.filter(order => ['active', 'in_review', 'delivered', 'pending', 'revision'].includes(order.status));
  const shown = (filter === 'active' ? active : orders).slice(0, 4).map(normalizeOrder);
  return <Panel title="Your orders" description="Keep your collaborations moving." to={`/${role}/orders`}>
    <div className="dash-filters" role="group" aria-label="Filter orders">
      <button type="button" aria-pressed={filter === 'active'} onClick={() => setFilter('active')}>In progress {!loading && !error && <span>{active.length}</span>}</button>
      <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Recent orders</button>
    </div>
    <Feedback loading={loading} error={error} onRetry={onRetry}>
      {shown.length ? <div className="dash-order-list">{shown.map(order => {
        const name = role === 'creator' ? order.brandName : order.creatorName;
        return <Link className="dash-order" key={order.id} to={`/${role}/orders/${order.id}`}>
          <Avatar src={role === 'creator' ? order.brandLogo : order.creatorAvatar} name={name} square />
          <div className="dash-order-identity"><strong>{order.title || 'Untitled order'}</strong><span>{name}</span></div>
          <div className="dash-order-value"><strong>{formatCurrency(role === 'creator' ? (order.creator_earnings ?? order.amount) : order.amount)}</strong><span className={`dash-status dash-status-${order.status}`}>{(order.status || 'pending').replaceAll('_', ' ')}</span></div>
          <ArrowRight size={16} className="dash-row-arrow" />
        </Link>;
      })}</div> : <EmptyState title={orders.length ? 'No orders in progress' : 'Your next collaboration starts here'} description={orders.length ? 'Switch to recent orders to see your previous work.' : role === 'creator' ? 'Find a campaign that fits your content and send an application.' : 'Find a creator to bring your next campaign to life.'} to={`/${role}/${role === 'creator' ? 'campaigns' : 'discover'}`} action={role === 'creator' ? 'Browse campaigns' : 'Discover creators'} />}
    </Feedback>
  </Panel>;
}

export function QuickActions({ items }) {
  return <Panel title="Quick actions"><div className="dash-action-list">{items.map(({ to, label, description, icon }) => <Link key={to} to={to} className="dash-action">{createElement(icon, { size: 18 })}<div><strong>{label}</strong><span>{description}</span></div><ArrowRight size={15} /></Link>)}</div></Panel>;
}

export function MoneyChart({ data, dataKey, label, loading, error, onRetry }) {
  const total = data.reduce((sum, item) => sum + item[dataKey], 0);
  return <Feedback loading={loading} error={error} onRetry={onRetry}>
    <div className="dash-chart-summary"><strong>{formatCurrency(total)}</strong><span>over the last 6 months</span></div>
    <div className="dash-chart" role="img" aria-label={`${label}: ${data.map(d => `${d.month} ${formatCurrency(d[dataKey])}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--dash-border)" />
        <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--dash-muted)' }} minTickGap={16} />
        <YAxis width={48} tickCount={4} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: 'var(--dash-muted)' }} tickFormatter={v => `$${v >= 1000 ? `${v / 1000}k` : v}`} />
        <Tooltip formatter={value => [formatCurrency(value), label]} contentStyle={{ background: 'var(--dash-surface)', border: '1px solid var(--dash-border)', color: 'var(--dash-ink)', borderRadius: 8, fontSize: 13 }} />
        <Line type="linear" dataKey={dataKey} stroke="var(--dash-accent)" strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
      </LineChart></ResponsiveContainer>
    </div>
    {total === 0 && <p className="dash-note">{label === 'Earnings' ? 'Earnings will appear here as payments arrive.' : 'Completed and paid orders will appear here.'}</p>}
  </Feedback>;
}
