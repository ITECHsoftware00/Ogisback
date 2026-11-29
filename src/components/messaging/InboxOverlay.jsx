import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Inbox, X, Search, MessageSquare, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMessageNotifications } from '../../context/MessageNotificationContext';
import { contactFor, filterConversations, unreadFor } from '../../lib/inbox';
import WorkAvatar from '../work/WorkAvatar';
import InboxThread from './InboxThread';
import './inbox.css';

export default function InboxOverlay(){
 const {activeRole}=useAuth();const {pathname}=useLocation();
 const {enabled,isOpen,selectedId,openInbox,closeInbox,unreadCount,conversations,loading,error,refresh,notice,dismissNotice,drafts}=useMessageNotifications();
 const [query,setQuery]=useState('');const [unreadOnly,setUnreadOnly]=useState(false);const dialog=useRef(null);
 useEffect(()=>{
  if(!isOpen)return;const el=dialog.current;const previous=document.activeElement;const overflow=document.body.style.overflow;
  el.showModal();document.body.style.overflow='hidden';
  return()=>{el.close();document.body.style.overflow=overflow;if(previous?.isConnected)previous.focus();};
 },[isOpen]);
 if(!enabled)return null;
 const onDashboard=pathname.startsWith('/creator/')||pathname.startsWith('/brand/');
 const rows=filterConversations(conversations,activeRole,query,unreadOnly);
 const noticeContact=contactFor(conversations.find(c=>c.id===notice?.conversation_id),activeRole);
 return <>
  {onDashboard&&!isOpen&&<button className="inbox-launcher" onClick={()=>openInbox()} aria-label={'Open inbox, '+unreadCount+' unread messages'} aria-haspopup="dialog"><span className="inbox-launcher-icon"><Inbox size={22}/></span><span>Inbox</span>{unreadCount>0&&<span className="inbox-count">{unreadCount>99?'99+':unreadCount}</span>}</button>}
  {notice&&!isOpen&&<aside className="inbox-notice" aria-label="New message"><button className="inbox-notice-open" onClick={()=>openInbox(notice.conversation_id)}><WorkAvatar name={noticeContact.name} src={noticeContact.avatar}/><span><strong>{noticeContact.name}</strong><span>{notice.body}</span></span><ArrowUpRight size={17}/></button><button className="inbox-icon" aria-label="Dismiss new message" onClick={dismissNotice}><X size={16}/></button></aside>}
  <dialog ref={dialog} className="inbox-dialog" aria-labelledby="inbox-title" onCancel={e=>{e.preventDefault();closeInbox();}} onClick={e=>{if(e.target===dialog.current){const r=e.currentTarget.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeInbox();}}}>
   <header className="inbox-header"><div className="inbox-heading"><span className="inbox-heading-icon"><Inbox size={23}/></span><div><h2 id="inbox-title">Inbox</h2><p>A little conversation. Your next collaboration.</p></div></div><button autoFocus className="inbox-icon" aria-label="Close inbox" onClick={closeInbox}><X size={21}/></button></header>
   <div className={'inbox-body'+(selectedId?' has-thread':'')}>
    <aside className="inbox-list" aria-label="Conversations"><div className="inbox-list-tools"><label className="inbox-search"><Search size={17}/><input aria-label="Search conversations" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search your inbox"/></label><div className="inbox-filters"><button aria-pressed={!unreadOnly} onClick={()=>setUnreadOnly(false)}>All messages</button><button aria-pressed={unreadOnly} onClick={()=>setUnreadOnly(true)}>Unread{unreadCount>0&&<span>{unreadCount}</span>}</button></div></div>
     <div className="inbox-conversations">{loading?<div className="inbox-state" role="status">Loading your inbox…</div>:error?<div className="inbox-state" role="alert"><p>{error}</p><button className="inbox-secondary" onClick={()=>refresh().catch(()=>{})}>Try again</button></div>:rows.length?rows.map(c=>{const contact=contactFor(c,activeRole);const count=unreadFor(c,activeRole);return <button key={c.id} className={'inbox-conversation'+(selectedId===c.id?' is-selected':'')} aria-current={selectedId===c.id?'true':undefined} onClick={()=>openInbox(c.id)}><WorkAvatar name={contact.name} src={contact.avatar}/><span className="inbox-conversation-copy"><span><strong>{contact.name}</strong><time>{c.last_message_at?new Date(c.last_message_at).toLocaleDateString(undefined,{month:'short',day:'numeric'}):''}</time></span><span className="inbox-preview">{drafts[c.id]?<><em>Draft: </em>{drafts[c.id]}</>:c.last_message||'Say hello and start a conversation'}</span></span>{count>0&&<span className="inbox-count">{count>99?'99+':count}</span>}</button>;}):<div className="inbox-state"><MessageSquare size={28}/><h3>{query?'No matching conversations':unreadOnly?'You’re all caught up':'Your inbox starts here'}</h3><p>{query?'Try another name or message.':unreadOnly?'New unread messages will appear here.':'Messages from your collaborations will appear here.'}</p></div>}</div>
     <p className="inbox-list-footer">Made for better collaborations.</p>
    </aside>
    {isOpen&&selectedId?<InboxThread key={selectedId} id={selectedId}/>:<section className="inbox-welcome"><span><MessageSquare size={32} strokeWidth={1.5}/></span><h3>Good things start with a hello.</h3><p>Choose a conversation to share an idea,<br/>talk through the details, or keep work moving.</p></section>}
   </div>
  </dialog>
 </>;
}
