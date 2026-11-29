import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Search } from 'lucide-react';
import { StatusBadge } from '../../components/ui/Badge';
import WorkState from '../../components/work/WorkState';
import WorkAvatar from '../../components/work/WorkAvatar';
import { useAuth } from '../../context/AuthContext';
import { getOrders } from '../../lib/db';
import { normalizeOrder, formatCurrency } from '../../lib/normalize';
import { filterWorkOrders, workHref } from '../../lib/work';
const statuses=[['all','All orders'],['active','Active'],['in_review','In review'],['delivered','Delivered'],['revision_requested','Revision requested'],['completed','Completed'],['cancelled','Cancelled']];
export default function CreatorOrders(){
 const {user}=useAuth();const [status,setStatus]=useState('all');const [search,setSearch]=useState('');const [orders,setOrders]=useState([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [reload,setReload]=useState(0);
 useEffect(()=>{if(!user?.id)return;let alive=true;getOrders(user.id,'creator').then(rows=>{if(alive)setOrders(rows.map(normalizeOrder));}).catch(()=>{if(alive)setError('We could not load your orders. Please try again.');}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[user?.id,reload]);
 const filtered=filterWorkOrders(orders,status,search);
 const retry=()=>{setLoading(true);setError('');setReload(value=>value+1);};
 return <div className="work-panel-content"><div className="work-panel-heading"><div><h2>Keep every collaboration on track</h2><p>Manage deliverables, review progress and see what is due next.</p></div><Link to={workHref('campaigns')} className="btn btn-outline btn-md">Find a campaign <ArrowUpRight size={16}/></Link></div>
 <div className="work-toolbar"><label className="work-search"><Search size={17}/><input aria-label="Search orders" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search orders or brands"/></label><label className="work-select"><span>Status</span><select value={status} onChange={event=>setStatus(event.target.value)} aria-label="Order status">{statuses.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><span className="work-result-count">{loading || error ? '—' : filtered.length} orders</span></div>
 {loading || error ? <WorkState loading={loading} error={error} onRetry={retry}/> : !filtered.length ? <WorkState title={orders.length?'No matching orders':'Your collaborations will live here'} description={orders.length?'Try another search or order status.':'Discover a campaign or pitch a brand to start your next project.'} action={orders.length?<button className="btn btn-outline btn-md" onClick={()=>{setSearch('');setStatus('all');}}>Clear filters</button>:<Link to={workHref('pitch')} className="btn btn-creator btn-md">Pitch a brand</Link>}/> : <div className="work-orders">{filtered.map(order=><Link key={order.id} to={'/creator/orders/'+order.id} className="card work-order-row"><WorkAvatar src={order.brandLogo} name={order.brandName}/><div className="work-order-identity"><h3>{order.title}</h3><p>{order.brandName} <span>·</span> Due {order.due_date ? new Date(order.due_date).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'to be agreed'}</p><div className="work-deliverables">{(order.deliverables||[]).slice(0,2).map((item,index)=><span key={index}>{item}</span>)}</div></div><div className="work-order-value"><span>Estimated earnings</span><strong>{formatCurrency(order.amount*0.8)}</strong><StatusBadge status={order.status}/></div><ArrowUpRight className="work-order-arrow" size={18}/></Link>)}</div>}
 </div>;
}
