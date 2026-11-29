import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { getConversations } from '../lib/db';
import { supabase } from '../supabaseClient';
import { inboxUrl, unreadFor } from '../lib/inbox';

const Ctx = createContext({ unreadCount:0, openInbox:()=>{}, closeInbox:()=>{} });
export function MessageNotificationProvider({children}) {
 const {user,activeRole}=useAuth();
 return <InboxSession key={(user?.id||'guest')+':'+activeRole} userId={user?.id} role={activeRole}>{children}</InboxSession>;
}
function InboxSession({children,userId,role}) {
 const location=useLocation();const navigate=useNavigate();
 const enabled=Boolean(userId && ['creator','brand'].includes(role));
 const inbox=new URLSearchParams(location.search).get('inbox');
 const isOpen=enabled&&Boolean(inbox);const selectedId=isOpen&&inbox!=='all'?inbox:null;
 const [conversations,setConversations]=useState([]);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [notice,setNotice]=useState(null);const [revision,setRevision]=useState(0);const [drafts,setDrafts]=useState({});
 const sendLocks=useRef(new Set());const [pendingSends,setPendingSends]=useState({});
 const current=useRef({isOpen,selectedId});const alive=useRef(true);const request=useRef(0);
 useEffect(()=>{current.current={isOpen,selectedId};},[isOpen,selectedId]);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 const refresh=useCallback(async()=>{
  if(!enabled)return [];const seq=++request.current;
  try {const rows=await getConversations(userId,role);if(alive.current&&seq===request.current){setConversations(rows);setError('');}return rows;}
  catch(err){if(alive.current&&seq===request.current)setError('We could not load your inbox. Please try again.');throw err;}
  finally{if(alive.current&&seq===request.current)setLoading(false);}
 },[enabled,userId,role]);
 useEffect(()=>{if(!enabled)return;refresh().catch(()=>{});const onFocus=()=>refresh().then(()=>{if(alive.current)setRevision(n=>n+1);}).catch(()=>{});window.addEventListener('focus',onFocus);const timer=setInterval(onFocus,30000);return()=>{clearInterval(timer);window.removeEventListener('focus',onFocus);};},[enabled,refresh]);
 useEffect(()=>{
  if(!enabled)return;
  const channel=supabase.channel('dashboard-inbox:'+userId+':'+role)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},async payload=>{
    const msg=payload.new;if(!msg)return;
    try {const rows=await refresh();if(!alive.current||!rows.some(c=>c.id===msg.conversation_id))return;
     setRevision(n=>n+1);
     if(msg.sender_id!==userId&&!(current.current.isOpen&&current.current.selectedId===msg.conversation_id))setNotice(msg);
    }catch{/* Keep current state; polling/focus retries the fetch. */}
   })
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'conversations',filter:(role==='creator'?'creator_id':'brand_id')+'=eq.'+userId},()=>{refresh().catch(()=>{});})
   .subscribe();
  return()=>{supabase.removeChannel(channel);};
 },[enabled,userId,role,refresh]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(null),8000);return()=>clearTimeout(timer);},[notice]);
 const openInbox=useCallback((id='all')=>{setNotice(null);navigate(inboxUrl(location.pathname,location.search,id),{replace:isOpen,preventScrollReset:true});},[navigate,location.pathname,location.search,isOpen]);
 const closeInbox=useCallback(()=>navigate(inboxUrl(location.pathname,location.search,null),{replace:true,preventScrollReset:true}),[navigate,location.pathname,location.search]);
 const markRead=useCallback(async(id,through)=>{
  const {error:readError}=await supabase.rpc('mark_inbox_read',{p_conversation_id:id,p_role:role,p_through:through});
  if(readError)throw readError;
  await refresh();
 },[role,refresh]);
 const setDraft=useCallback((id,value)=>setDrafts(prev=>({...prev,[id]:value})),[]);
 const beginSend=useCallback(id=>{if(sendLocks.current.has(id))return false;sendLocks.current.add(id);setPendingSends(p=>({...p,[id]:true}));return true;},[]);
 const finishSend=useCallback((id,submitted)=>{sendLocks.current.delete(id);setPendingSends(p=>({...p,[id]:false}));if(submitted!==undefined){setDrafts(p=>p[id]?.trim()===submitted?{...p,[id]:''}:p);setRevision(n=>n+1);}},[]);
 const unreadCount=conversations.reduce((sum,c)=>sum+unreadFor(c,role),0);
 return <Ctx.Provider value={{unreadCount,conversations,loading,error,refresh,revision,isOpen,selectedId,openInbox,closeInbox,notice,dismissNotice:()=>setNotice(null),drafts,setDraft,markRead,enabled,pendingSends,beginSend,finishSend}}>{children}</Ctx.Provider>;
}
// Context and its hook intentionally share a module.
// eslint-disable-next-line react-refresh/only-export-components
export const useMessageNotifications=()=>useContext(Ctx);
