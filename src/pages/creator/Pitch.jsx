import { useState, useEffect, useRef } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import { Send, ArrowUpRight, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { useMessageNotifications } from '../../context/MessageNotificationContext';
import { useAuth } from '../../context/AuthContext';
import { getBrands, getOrCreateConversation, sendMessage, getConversations } from '../../lib/db';
import { validatePitch, workHref } from '../../lib/work';
import WorkState from '../../components/work/WorkState';
import WorkAvatar from '../../components/work/WorkAvatar';

export default function CreatorPitch(){
 const {user}=useAuth();const {openInbox,refresh}=useMessageNotifications();
 const [brands,setBrands]=useState([]);const [recent,setRecent]=useState([]);const [brand,setBrand]=useState('');const [subject,setSubject]=useState('');const [message,setMessage]=useState('');const [rate,setRate]=useState('');const [loading,setLoading]=useState(true);const [loadError,setLoadError]=useState('');const [error,setError]=useState('');const [reload,setReload]=useState(0);const [sending,setSending]=useState(false);
 const sendingRef=useRef(false);const sentRef=useRef(false);const approvedExitRef=useRef(false);
 const dirty=Boolean(brand||subject||message||rate);
 useEffect(()=>{if(!user?.id)return;let alive=true;Promise.all([getBrands({limit:50}),getConversations(user.id,'creator')]).then(([data,conversations])=>{if(alive){setBrands(data);setRecent(conversations.slice(0,4));}}).catch(()=>{if(alive)setLoadError('We could not load brands. Please try again.');}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[user?.id,reload]);
 const blocker=useBlocker(({currentLocation,nextLocation})=>!sentRef.current && !approvedExitRef.current && (dirty||sendingRef.current) && currentLocation.pathname!==nextLocation.pathname);
 useEffect(()=>{if(blocker.state!=='blocked')return;if(sendingRef.current || !window.confirm('Leave your pitch? Your unsent changes will be lost.'))blocker.reset();else blocker.proceed();},[blocker]);
 useEffect(()=>{
   const unload=event=>{if(dirty&&!sentRef.current&&!approvedExitRef.current){event.preventDefault();event.returnValue='';}};
   const accountAction=event=>{
     if(sentRef.current || approvedExitRef.current || (!dirty&&!sendingRef.current))return;
     if(sendingRef.current || !window.confirm('Leave your pitch? Your unsent changes will be lost.'))event.preventDefault();
     else approvedExitRef.current=true;
   };
   window.addEventListener('beforeunload',unload);window.addEventListener('ogisback:before-navigation',accountAction);
   return()=>{window.removeEventListener('beforeunload',unload);window.removeEventListener('ogisback:before-navigation',accountAction);};
 },[dirty]);
 const submit=async event=>{
  event.preventDefault();if(sendingRef.current)return;
  const validation=validatePitch({brand,subject,message,rate});if(validation){setError(validation);return;}
  sendingRef.current=true;setSending(true);setError('');
  try {const conversation=await getOrCreateConversation(user.id,brand);const body='**'+subject.trim()+'**\n\n'+message.trim()+(rate!==''?'\n\nProposed rate: $'+Number(rate):'');await sendMessage(conversation.id,user.id,'creator',body);setBrand('');setSubject('');setMessage('');setRate('');toast.success('Pitch sent');refresh().catch(()=>{});openInbox(conversation.id);}
  catch(err){setError(err.message || 'Your pitch could not be sent. Please try again.');}
  finally{sendingRef.current=false;setSending(false);}
 };
 const selected=brands.find(item=>item.id===brand);
 return <div className="work-panel-content"><div className="work-panel-heading"><div><h2>Make the first move</h2><p>Pitch an idea to a brand you would love to work with.</p></div></div>
 {loading||loadError?<WorkState loading={loading} error={loadError} onRetry={()=>{setLoading(true);setLoadError('');setReload(value=>value+1);}}/>:!brands.length?<WorkState title="No brands available yet" description="New brands will appear here as they join OgisBack." action={<Link to={workHref('campaigns')} className="btn btn-creator btn-md">Explore campaigns</Link>}/>:<div className="work-pitch-grid"><form className="card work-pitch-form" onSubmit={submit}><fieldset disabled={sending} className="space-y-5"><div><label className="label" htmlFor="work-pitch-brand">Choose a brand</label><select id="work-pitch-brand" className="input" required value={brand} onChange={event=>setBrand(event.target.value)}><option value="">Who would you like to work with?</option>{brands.map(item=><option key={item.id} value={item.id}>{item.name}{item.industry?' · '+item.industry:''}</option>)}</select></div>
 {selected && <div className="work-selected-brand"><WorkAvatar src={selected.logo_url} name={selected.name}/><div><strong>{selected.name}</strong><p>{selected.industry || 'Brand'}</p></div></div>}
 <div><label className="label" htmlFor="work-pitch-subject">Subject</label><input id="work-pitch-subject" className="input" required maxLength={200} value={subject} onChange={event=>setSubject(event.target.value)} placeholder="A collaboration idea for your next launch"/></div>
 <div><label className="label" htmlFor="work-pitch-body">Your pitch</label><textarea id="work-pitch-body" className="input" required rows={8} maxLength={5000} value={message} onChange={event=>setMessage(event.target.value)} placeholder="Introduce yourself, share your idea and tell the brand why your audience is a great fit."/><div className="work-field-note"><span>A personal, specific idea goes a long way.</span><span>{message.length.toLocaleString()} / 5,000</span></div></div>
 <div><label className="label" htmlFor="work-pitch-rate">Proposed rate (USD, optional)</label><input id="work-pitch-rate" type="number" min="0" step="0.01" className="input" value={rate} onChange={event=>setRate(event.target.value)} placeholder="Leave blank to discuss it together"/></div>
 {error && <p role="alert" className="work-error">{error}</p>}
 <div className="work-form-actions"><p>Your pitch starts a conversation in your inbox.</p><button type="submit" className="btn btn-creator btn-md"><Send size={16}/>{sending?'Sending…':'Send pitch'}</button></div></fieldset></form>
 <aside className="work-pitch-aside"><div className="work-pitch-tip"><Sparkles size={22}/><h3>A good pitch feels personal.</h3><p>Lead with their brand, connect it to your audience, then share one clear idea you can bring to life.</p></div><div className="card work-recent"><div><h3>Recent conversations</h3><button type="button" onClick={()=>openInbox()} aria-label="View inbox"><ArrowUpRight size={18}/></button></div>{recent.length?recent.map(conversation=><button type="button" key={conversation.id} onClick={()=>openInbox(conversation.id)} className="work-recent-conversation text-left w-full"><WorkAvatar src={conversation.brand_profiles?.logo_url} name={conversation.brand_profiles?.name}/><span><strong>{conversation.brand_profiles?.name||'Brand'}</strong><span>{conversation.last_message||'Start the conversation'}</span></span></button>):<p>Send your first pitch to start a conversation.</p>}</div></aside></div>}
 </div>;
}
