import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowUpRight, X, CalendarDays } from 'lucide-react';
import toast from 'react-hot-toast';
import WorkState from '../../components/work/WorkState';
import WorkAvatar from '../../components/work/WorkAvatar';
import { getCampaigns, getCreatorApplications, applyToCampaign } from '../../lib/db';
import { normalizeCampaign, formatCurrency } from '../../lib/normalize';
import { validateApplication } from '../../lib/work';
import { useAuth } from '../../context/AuthContext';

function ApplicationDialog({campaign, userId, onClose, onApplied}) {
  const dialog = useRef(null);
  const pending = useRef(false);
  const [note,setNote] = useState('');
  const [rate,setRate] = useState('');
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>{const element=dialog.current;element.showModal();return()=>element.close();},[]);
  const close = () => { if (!pending.current) onClose(); };
  const submit = async event => {
    event.preventDefault();
    if (pending.current) return;
    const validation = validateApplication(note,rate);
    if (validation) {setError(validation);return;}
    pending.current=true;setSaving(true);setError('');
    try {await applyToCampaign(campaign.id,userId,note.trim(),rate === '' ? null : Number(rate));onApplied(campaign);toast.success('Application submitted');onClose();}
    catch(err){setError(err.message || 'Could not submit your application. Your pitch is still here.');}
    finally {pending.current=false;setSaving(false);}
  };
  return <dialog ref={dialog} className="work-dialog" aria-labelledby="work-apply-title" onCancel={event=>{event.preventDefault();close();}} onClose={()=>{if(!dialog.current?.open)close();}}>
    <div className="work-dialog-heading"><div><p>Campaign application</p><h2 id="work-apply-title">{campaign.title}</h2></div><button type="button" aria-label="Close application" disabled={saving} onClick={close}><X size={20}/></button></div>
    <div className="work-brand-line"><WorkAvatar src={campaign.brand_profiles?.logo_url} name={campaign.brand}/><div><strong>{campaign.brand}</strong><p>{formatCurrency(campaign.budget.min)} – {formatCurrency(campaign.budget.max)}</p></div></div>
    <form onSubmit={submit}><fieldset disabled={saving} className="space-y-5"><div><label className="label" htmlFor="work-application-pitch">Your pitch</label><textarea id="work-application-pitch" className="input" rows={5} required value={note} onChange={event=>setNote(event.target.value)} placeholder="Why is this collaboration a good fit? Share your idea and the audience you can reach."/></div><div><label className="label" htmlFor="work-application-rate">Proposed rate (USD, optional)</label><input id="work-application-rate" type="number" min="0" step="0.01" className="input" value={rate} onChange={event=>setRate(event.target.value)}/></div>{error && <p className="work-error" role="alert">{error}</p>}<div className="work-form-actions"><button type="button" className="btn btn-outline btn-md" onClick={close}>Cancel</button><button type="submit" className="btn btn-creator btn-md">{saving?'Submitting…':'Submit application'}</button></div></fieldset></form>
  </dialog>;
}

export default function CreatorCampaigns() {
  const {user}=useAuth();
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),60000);return()=>clearInterval(timer);},[]);
  const [search,setSearch]=useState('');
  const [tab,setTab]=useState('browse');
  const [selected,setSelected]=useState(null);
  const [campaigns,setCampaigns]=useState([]);
  const [applications,setApplications]=useState([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState('');
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    if(!user?.id)return;
    let alive=true;
    Promise.all([getCampaigns({status:'active',limit:50}),getCreatorApplications(user.id)])
      .then(([rows,apps])=>{if(alive){setCampaigns(rows.map(normalizeCampaign));setApplications(apps);}})
      .catch(()=>{if(alive)setError('We could not load campaigns and applications. Please try again.');})
      .finally(()=>{if(alive)setLoading(false);});
    return()=>{alive=false;};
  },[user?.id,reload]);
  const retry=()=>{setLoading(true);setError('');setReload(value=>value+1);};
  const term=search.trim().toLowerCase();
  const filtered=campaigns.filter(c=>!term || [c.title,c.brand].some(value=>(value||'').toLowerCase().includes(term)));
  const applied=campaign=>setApplications(current=>[{campaign_id:campaign.id,status:'pending',campaigns:{title:campaign.title,budget_min:campaign.budget.min,budget_max:campaign.budget.max,brand_profiles:campaign.brand_profiles}},...current]);
  return <div className="work-panel-content">
    <div className="work-panel-heading"><div><h2>Discover your next collaboration</h2><p>Explore brand campaigns and keep track of your applications.</p></div></div>
    <div className="work-toolbar"><div className="work-segmented" aria-label="Campaign view"><button type="button" aria-pressed={tab==='browse'} onClick={()=>setTab('browse')}>Browse campaigns</button><button type="button" aria-pressed={tab==='applied'} onClick={()=>setTab('applied')}>My applications <span>{loading || error ? '—' : applications.length}</span></button></div>{tab==='browse' && <label className="work-search"><Search size={17}/><input aria-label="Search campaigns" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search campaigns or brands"/></label>}</div>
    {loading || error ? <WorkState loading={loading} error={error} onRetry={retry}/> : tab==='browse' ? filtered.length===0 ? <WorkState title="No campaigns found" description={search?'Try another campaign or brand name.':'New opportunities will appear here when brands publish campaigns.'} action={search && <button className="btn btn-outline btn-md" onClick={()=>setSearch('')}>Clear search</button>}/> : <div className="work-campaign-grid">{filtered.map(campaign=>{
      const application=applications.find(app=>app.campaign_id===campaign.id);
      const validDeadline=campaign.deadline && Number.isFinite(Date.parse(campaign.deadline));
      const expired=validDeadline && Date.parse(campaign.deadline)<now;
      return <article key={campaign.id} className="card work-campaign-card">{campaign.image && <img className="work-campaign-image" src={campaign.image} alt=""/>}<div className="work-campaign-body"><div className="work-brand-line"><WorkAvatar src={campaign.brand_profiles?.logo_url} name={campaign.brand}/><div><strong>{campaign.brand}</strong><p>{campaign.platforms.join(' · ') || 'Brand collaboration'}</p></div></div><h3><Link to={'/creator/campaigns/'+campaign.id}>{campaign.title}</Link></h3><p className="work-campaign-description">{campaign.description || 'View the campaign to explore the brief and deliverables.'}</p><div className="work-niches">{campaign.niche.slice(0,3).map(niche=><span className="badge-primary" key={niche}>{niche}</span>)}</div><div className="work-campaign-facts"><div><span>Campaign budget</span><strong>{formatCurrency(campaign.budget.min)} – {formatCurrency(campaign.budget.max)}</strong></div><span><CalendarDays size={14}/>{validDeadline ? new Date(campaign.deadline).toLocaleDateString(undefined,{day:'numeric',month:'short'}) : 'Open deadline'}</span></div><div className="work-card-actions"><Link to={'/creator/campaigns/'+campaign.id} className="work-text-link">View brief <ArrowUpRight size={15}/></Link><button type="button" className="btn btn-creator btn-sm" disabled={Boolean(application)||expired} onClick={()=>setSelected(campaign)}>{application?'Applied':expired?'Closed':'Apply now'}</button></div></div></article>;
    })}</div> : applications.length===0 ? <WorkState title="Your next collaboration starts with a hello" description="Find a campaign that fits your style and send the brand your idea." action={<button type="button" className="btn btn-creator btn-md" onClick={()=>setTab('browse')}>Browse campaigns</button>}/> : <div className="work-application-list">{applications.map(app=><Link key={app.id || app.campaign_id} to={'/creator/campaigns/'+app.campaign_id} className="card work-application-row"><WorkAvatar src={app.campaigns?.brand_profiles?.logo_url} name={app.campaigns?.brand_profiles?.name}/><div><h3>{app.campaigns?.title || 'Campaign'}</h3><p>{app.campaigns?.brand_profiles?.name || 'Brand'}</p></div><span className="badge-primary">{app.status==='pending'?'Applied':app.status}</span><ArrowUpRight size={17}/></Link>)}</div>}
    {selected && <ApplicationDialog campaign={selected} userId={user.id} onClose={()=>setSelected(null)} onApplied={applied}/>}
  </div>;
}
