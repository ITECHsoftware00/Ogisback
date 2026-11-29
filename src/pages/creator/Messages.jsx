import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowUpRight, Plus } from 'lucide-react';
import WorkState from '../../components/work/WorkState';
import WorkAvatar from '../../components/work/WorkAvatar';
import { useAuth } from '../../context/AuthContext';
import { useMessageNotifications } from '../../context/MessageNotificationContext';
import { getConversations } from '../../lib/db';
import { timeAgo } from '../../lib/normalize';
import { workHref } from '../../lib/work';
export default function CreatorMessages({active=true}){
 const {user}=useAuth();const {unreadCount}=useMessageNotifications();const [conversations,setConversations]=useState([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [reload,setReload]=useState(0);const [search,setSearch]=useState('');const [filter,setFilter]=useState('all');
 useEffect(()=>{if(!user?.id||!active)return;let alive=true;getConversations(user.id,'creator').then(rows=>{if(alive){setConversations(rows);setError('');}}).catch(()=>{if(alive)setError('We could not load your conversations. Please try again.');}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[user?.id,active,reload,unreadCount]);
 const term=search.trim().toLowerCase();
 const filtered=conversations.filter(conversation=>(filter==='all'||conversation.unread_count>0)&&(!term||[conversation.brand_profiles?.name,conversation.last_message].some(value=>(value||'').toLowerCase().includes(term))));
 const unread=conversations.filter(conversation=>conversation.unread_count>0).length;
 return <div className="work-panel-content"><div className="work-panel-heading"><div><h2>Keep the conversation moving</h2><p>From first hello to final delivery, stay connected with your brands.</p></div><Link to={workHref('pitch')} className="btn btn-creator btn-md"><Plus size={16}/>Pitch a brand</Link></div><div className="work-toolbar"><div className="work-segmented" aria-label="Conversation filter"><button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}>All messages</button><button type="button" aria-pressed={filter==='unread'} onClick={()=>setFilter('unread')}>Unread <span>{loading||error?'—':unread}</span></button></div><label className="work-search"><Search size={17}/><input aria-label="Search conversations" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search brands or messages"/></label></div>
 {loading||error?<WorkState loading={loading} error={error} onRetry={()=>{setLoading(true);setError('');setReload(value=>value+1);}}/>:!filtered.length?<WorkState title={conversations.length?'No matching conversations':'Your next partnership starts with a conversation'} description={conversations.length?'Try another search or switch to all messages.':'Pitch a brand to introduce yourself. Their reply will appear here.'} action={conversations.length?<button className="btn btn-outline btn-md" onClick={()=>{setSearch('');setFilter('all');}}>Clear filters</button>:<Link className="btn btn-creator btn-md" to={workHref('pitch')}>Find a brand to pitch</Link>}/>:<ul className="work-conversations">{filtered.map(conversation=><li key={conversation.id}><Link to={'/creator/messages/'+conversation.id} className={'card work-conversation'+(conversation.unread_count>0?' is-unread':'')}><WorkAvatar src={conversation.brand_profiles?.logo_url} name={conversation.brand_profiles?.name}/><div className="work-conversation-copy"><div><h3>{conversation.brand_profiles?.name||'Brand'}</h3><time dateTime={conversation.last_message_at}>{timeAgo(conversation.last_message_at)}</time></div><p>{conversation.last_message||'Start the conversation'}</p></div>{conversation.unread_count>0?<span className="work-unread" aria-label={conversation.unread_count+' unread messages'}>{conversation.unread_count>99?'99+':conversation.unread_count}</span>:<ArrowUpRight size={18}/>}</Link></li>)}</ul>}
 </div>;
}
