import DiscoveryBoard from './DiscoveryBoard';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, Search, SlidersHorizontal, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import DashboardLayout from '../../components/layout/DashboardLayout';
import SEO from '../../components/SEO';
import { supabase } from '../../supabaseClient';
import './discover.css';

function startingPrice(creator) {
  const rates = [creator.rate_post, creator.rate_reel, creator.rate_video, creator.rate_story].map(Number).filter(rate => rate > 0);
  return rates.length ? Math.min(...rates) : Infinity;
}

function CreatorResult({creator, search}) {
  const price = startingPrice(creator);
  const name = creator.name || creator.username;
  const image = creator.cover_url || creator.avatar_url;
  return <Link className="directory-result" to={'/discover/creator/' + encodeURIComponent(creator.username)} state={{discoverSearch:search}}>
    <div className="directory-cover">{image ? <img src={image} alt="" loading="lazy"/> : <span className="directory-placeholder">{creator.niche?.[0] || 'Portfolio'}</span>}</div>
    <div className="directory-info"><h2>{name}</h2><small>@{creator.username}</small><div className="creator-specialties">{creator.niche?.slice(0, 2).join(' · ') || 'Content creator'}</div>
    <p className="creator-description">{creator.bio?.trim() || 'View creator profile and portfolio.'}</p>
    <div className="directory-meta">{Number.isFinite(price) && <strong>From ${price}</strong>}{creator.review_count > 0 && <span><Star size={14}/>{creator.rating} ({creator.review_count})</span>}<ArrowUpRight size={18}/></div></div>
  </Link>;
}

function CreatorDirectory() {
  const [params, setParams] = useSearchParams();
  const query = params.get('q') || '';
  const niche = params.get('niche') || '';
  const [creators, setCreators] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [limit, setLimit] = useState(24);
  useEffect(() => {
    let active = true;
    async function load() {
      const rows = [];
      for (let offset = 0; active; offset += 100) {
        const {data,error} = await supabase.from('creator_profiles')
          .select('id,name,username,bio,niche,avatar_url,cover_url,rating,review_count,rate_post,rate_reel,rate_video,rate_story,profiles!inner(profile_complete)')
          .eq('profiles.profile_complete',true).order('name').order('id').range(offset,offset+99);
        if (!active) return;
        if (error) throw error;
        rows.push(...data.filter(c => c.username));
        if (data.length < 100) break;
      }
      if (active) { setCreators(rows); setStatus('ready'); }
    }
    load().catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [attempt]);
  function filter(key,value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key,value); else next.delete(key);
    setParams(next,{replace:true}); setLimit(24);
  }
  const terms = query.trim().toLowerCase().replace(/^@/,'').split(/\s+/);
  const niches = [...new Set(creators.flatMap(c => c.niche || []))].sort();
  const budget = params.get('budget') || '';
  const sort = params.get('sort') || '';
  const results = creators.filter(c => {
    const searchable = [c.name,c.username,...(c.niche || [])].join(' ').toLowerCase();
    return (!budget || startingPrice(c) <= Number(budget)) && (!niche || c.niche?.includes(niche)) && terms.every(term => searchable.includes(term));
  });
  if (sort === 'price') results.sort((a,b) => startingPrice(a) - startingPrice(b));
  if (sort === 'rating') results.sort((a,b) => Number(b.rating || 0) - Number(a.rating || 0));
  return (
    <div className="directory-workspace">
      <button className="filter-trigger" aria-expanded={filtersOpen} aria-controls="creator-filters" onClick={() => setFiltersOpen(!filtersOpen)}><SlidersHorizontal size={16}/> Filters</button>
      <aside id="creator-filters" className={'directory-filters' + (filtersOpen ? ' is-open' : '')}>
        <h2><SlidersHorizontal size={17}/> Filters</h2>
        <fieldset><legend>Category</legend>
          {[...new Set(['', ...niches, ...(niche ? [niche] : [])])].map(n => <label key={n}><input type="radio" name="directory-niche" checked={n === niche} onChange={() => filter('niche', n)} />{n || 'All categories'}</label>)}
        </fieldset>
        <label className="budget-label">Maximum budget (USD)<input type="number" min="0" step="any" placeholder="Any amount" value={budget} onChange={e => filter('budget',e.target.value)}/></label>
      </aside>
      <div className="directory-listings"><label className="directory-search"><Search size={18}/><input type="search" aria-label="Search creators" placeholder="Search by name, @username or niche" value={query} onChange={e => filter('q',e.target.value)} /></label>
    {status === 'loading' ? <p role="status">Loading creators…</p> : status === 'error' ? <p role="alert">Couldn’t load creators. <button onClick={() => {setStatus('loading');setAttempt(n=>n+1);}}>Try again</button></p> : <>
      <div className="directory-results-bar"><p className="directory-count" role="status">{results.length} {results.length===1?'creator':'creators'}</p><label>Sort by <select value={sort} onChange={e=>filter('sort',e.target.value)}><option value="">Name A–Z</option><option value="price">Lowest starting price</option><option value="rating">Highest rated</option></select></label></div>
      <div className="directory-shelf"><div className="directory-grid">{results.slice(0,limit).map(c => <CreatorResult key={c.id} creator={c} search={params.toString()}/>)}</div>
      {!results.length && <div className="directory-empty"><h2>{creators.length?'No matching creators':'No creator profiles yet'}</h2>{creators.length>0 && <button onClick={()=>setParams({},{replace:true})}>Clear search and filters</button>}</div>}
      {limit < results.length && <button className="btn btn-outline btn-md mt-5" onClick={()=>setLimit(limit+24)}>Show more creators</button>}</div>
    </>}
    </div></div>
  );
}

export default function BrandDiscover({publicAccess = false}) {
  const {user, activeRole} = useAuth();
  const [params] = useSearchParams();
  const views = {creators:'Creators', briefs:'Project briefs', content:'Content'};
  const available = activeRole === 'creator' ? ['briefs','content'] : Object.keys(views);
  const current = available.includes(params.get('view')) ? params.get('view') : available[0];
  const query = params.get('q') || '';
  return <DashboardLayout publicAccess={publicAccess}><SEO title={'Discover · ' + views[current]} noindex/>
    <section className="creator-directory">
      <header className="directory-mast"><div><h1>Discover <em>{views[current].toLowerCase()}.</em></h1>
        <p>{current === 'briefs' ? 'Find open projects by brand, niche or the work they need.' : current === 'content' ? 'Browse published work by creator, caption or tag.' : 'Find a collaborator by name, handle or niche.'}</p></div>
        {activeRole === 'brand' && user && (current === 'briefs' ? <Link className="btn btn-outline btn-sm" to="/brand/campaigns/new">Write a project brief</Link> : <Link className="btn btn-outline btn-sm" to="/brand/become-an-influencer">{user.canInfluence ? 'Influencer workspace' : 'Become an influencer'}</Link>)}
      </header>
      <nav className="discover-sections" aria-label="Discover sections">{available.map(key => {
        const next = new URLSearchParams();
        next.set('view',key);
        if(query) next.set('q',query);
        if(params.get('niche')) next.set('niche',params.get('niche'));
        return <Link key={key} to={'/discover?' + next} aria-current={current === key ? 'page' : undefined}>{views[key]}</Link>;
      })}</nav>
      {current === 'creators' ? <CreatorDirectory/> : <DiscoveryBoard key={current} view={current} role={activeRole}/>}
    </section></DashboardLayout>;
}
