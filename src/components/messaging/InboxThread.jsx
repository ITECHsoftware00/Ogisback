import { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Send, Reply, RefreshCw } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMessageNotifications } from '../../context/MessageNotificationContext';
import { getConversationById, getMessages, sendMessage, subscribeToMessages } from '../../lib/db';
import { contactFor, mergeMessages } from '../../lib/inbox';
import WorkAvatar from '../work/WorkAvatar';

export default function InboxThread({id}) {
 const {user,activeRole}=useAuth();const {drafts,setDraft,openInbox,markRead,refresh,revision,pendingSends,beginSend,finishSend}=useMessageNotifications();
 const [conversation,setConversation]=useState(null);const [messages,setMessages]=useState([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [sendError,setSendError]=useState('');const [retry,setRetry]=useState(0);const [limit,setLimit]=useState(100);const [readError,setReadError]=useState(false);
 const sending=Boolean(pendingSends[id]);const alive=useRef(true);const scroller=useRef(null);const nearBottom=useRef(true);const input=useRef(null);
 const draft=drafts[id]||'';const contact=contactFor(conversation,activeRole);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let valid=true;
  Promise.all([getConversationById(id),getMessages(id,limit)]).then(([conv,rows])=>{
   if(!valid)return;
   if(conv[activeRole==='creator'?'creator_id':'brand_id']!==user.id)throw new Error('Conversation unavailable');
   setConversation(conv);setMessages(prev=>mergeMessages(rows,prev));setError('');
  }).catch(()=>{if(valid)setError('This conversation could not be loaded. Please try again.');}).finally(()=>{if(valid)setLoading(false);});
  const channel=subscribeToMessages(id,msg=>{if(valid)setMessages(prev=>mergeMessages(prev,[msg]));});
  return()=>{valid=false;channel.unsubscribe();};
 },[id,user.id,activeRole,retry,limit,revision]);
 useEffect(()=>{if(nearBottom.current&&scroller.current)scroller.current.scrollTop=scroller.current.scrollHeight;},[messages,loading]);
 const latest=messages.at(-1)?.created_at;
 useEffect(()=>{
  if(!latest||loading||error)return;let valid=true;
  const read=()=>{if(document.visibilityState!=='visible')return;markRead(id,latest).then(()=>{if(valid)setReadError(false);}).catch(()=>{if(valid)setReadError(true);});};
  read();document.addEventListener('visibilitychange',read);return()=>{valid=false;document.removeEventListener('visibilitychange',read);};
 },[id,latest,loading,error,markRead]);
 async function send(event){
  event?.preventDefault();const text=draft.trim();if(!text||loading||error||!beginSend(id))return;
  setSendError('');let submitted;
  try{const saved=await sendMessage(id,user.id,activeRole,text);submitted=text;if(alive.current){nearBottom.current=true;setMessages(prev=>mergeMessages(prev,[saved]));input.current?.focus();}refresh().catch(()=>{});}
  catch{if(alive.current)setSendError('Your message was not sent. Your reply is still here—please try again.');}
  finally{finishSend(id,submitted);}
 }
 return <section className="inbox-thread" aria-label="Conversation">
  <header className="inbox-thread-header"><button className="inbox-icon inbox-back" onClick={()=>openInbox()} aria-label="Back to conversations"><ArrowLeft size={20}/></button><WorkAvatar name={contact.name} src={contact.avatar}/><div><h3>{loading?'Loading conversation…':contact.name}</h3><p>{activeRole==='creator'?'Brand conversation':'Creator conversation'}</p></div></header>
  {loading?<div className="inbox-state" role="status">Loading messages…</div>:error?<div className="inbox-state" role="alert"><p>{error}</p><button className="inbox-secondary" onClick={()=>{setLoading(true);setRetry(n=>n+1);}}>Try again</button></div>:<>
   <div ref={scroller} className="inbox-history" role="log" aria-label="Messages" aria-live="polite" onScroll={e=>{const el=e.currentTarget;nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<100;}}>
    {messages.length>=limit&&<button className="inbox-load" onClick={()=>{nearBottom.current=false;setLimit(n=>n+100);}}>Load earlier messages</button>}
    {!messages.length&&<div className="inbox-state"><h3>Start the conversation</h3><p>A good collaboration starts with a hello.</p></div>}
    {messages.map((msg,i)=>{const mine=msg.sender_id===user.id;const day=new Date(msg.created_at).toLocaleDateString(undefined,{month:'short',day:'numeric'});return <div key={msg.id}>
     {(!i||new Date(messages[i-1].created_at).toDateString()!==new Date(msg.created_at).toDateString())&&<p className="inbox-day">{day}</p>}
     <div className={'inbox-message'+(mine?' is-mine':'')}><div className="inbox-bubble">{msg.body}</div><div className="inbox-message-meta"><time dateTime={msg.created_at}>{new Date(msg.created_at).toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})}</time><button aria-label={'Reply to '+(mine?'your message':contact.name)} disabled={sending} onClick={()=>{setDraft(id,(draft?draft+'\n\n':'')+'> '+msg.body.slice(0,300).replaceAll('\n','\n> ')+'\n\n');input.current?.focus();}}><Reply size={12}/>Reply</button></div></div>
    </div>;})}
   </div>
   {readError&&<div className="inbox-read-error">Unread badge could not update.<button onClick={()=>markRead(id,latest).then(()=>setReadError(false)).catch(()=>{})}><RefreshCw size={12}/>Retry</button></div>}
   <form className="inbox-composer" onSubmit={send}>
    <label htmlFor="inbox-reply">Reply to {contact.name}</label><textarea ref={input} id="inbox-reply" rows={3} maxLength={5000} value={draft} disabled={sending} onChange={e=>setDraft(id,e.target.value)} placeholder="Write your message…" onKeyDown={e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.nativeEvent.isComposing){e.preventDefault();send();}}}/>
    {sendError&&<p role="alert" className="inbox-error">{sendError}</p>}
    <div className="inbox-composer-footer"><span>Your conversations, all in one place.</span><button type="submit" className="inbox-primary" disabled={sending||!draft.trim()}><Send size={16}/>{sending?'Sending…':'Send message'}</button></div>
   </form>
  </>}
 </section>;
}
