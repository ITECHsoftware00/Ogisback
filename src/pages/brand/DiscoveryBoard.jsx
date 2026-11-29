import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { getCampaigns, getContentPosts } from '../../lib/db';
import PostMedia from '../../components/posts/PostMedia';
import { mediaFromPost } from '../../lib/posts';
import '../../components/posts/posts.css';

function categories(row, briefs) {
  return briefs ? row.niche || [] : [...(row.creator_profiles?.niche || []), ...(row.tags || [])];
}

export default function DiscoveryBoard({view, role}) {
  const briefs = view === 'briefs';
  const [params, setParams] = useSearchParams();
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState('loading');
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(24);
  const query = params.get('q') || '';
  const niche = params.get('niche') || '';

  useEffect(() => {
    let active = true;
    async function load() {
      const all = [];
      const fetchPage = briefs ? getCampaigns : getContentPosts;
      for (let offset = 0; active; offset += 100) {
        const page = await fetchPage({limit:100, offset});
        all.push(...page);
        if (page.length < 100) break;
      }
      if (active) { setRows(all); setStatus('ready'); }
    }
    load().catch(() => { if (active) setStatus('error'); });
    return () => { active = false; };
  }, [briefs,attempt]);

  function update(key,value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key,value); else next.delete(key);
    setParams(next,{replace:true});
    setLimit(24);
  }
  const options = [...new Set(rows.flatMap(row => categories(row, briefs)).concat(niche).filter(Boolean))].sort();
  const words = query.toLowerCase().trim().replace(/^[@#]/,'').split(/\s+/);
  const matches = rows.filter(row => {
    const tags = categories(row, briefs);
    const fields = briefs ? [row.title,row.description,row.brand_profiles?.name,row.brand_profiles?.slug,row.content_type] : [row.caption,row.creator_profiles?.name,row.creator_profiles?.username];
    const text = [...fields,...tags].join(' ').toLowerCase();
    return (!niche || tags.some(tag => tag.toLowerCase() === niche.toLowerCase())) && words.every(word => text.includes(word));
  });
  return <div className="discover-board">
    <div className="board-controls">
      <label className="directory-search"><Search size={18}/><input type="search" aria-label={briefs ? 'Search project briefs' : 'Search content'} placeholder={briefs ? 'Search project, brand or niche' : 'Search creator, caption or tag'} value={query} onChange={e=>update('q',e.target.value)}/></label>
      <select aria-label="Filter by niche" value={niche} onChange={e=>update('niche',e.target.value)}><option value="">All niches</option>{options.map(tag=><option key={tag}>{tag}</option>)}</select>
    </div>
    {status === 'loading' ? <p role="status">Loading…</p> : status === 'error' ? <p role="alert">Listings couldn’t load. <button onClick={()=>{setStatus('loading');setAttempt(a=>a+1);}}>Try again</button></p> : <>
      <p className="directory-count" role="status">{matches.length} {briefs ? (matches.length === 1 ? 'open brief' : 'open briefs') : (matches.length === 1 ? 'post' : 'posts')}</p>
      <div className="board-grid">{matches.slice(0,limit).map(row => briefs ?
        <Link className="board-item" key={row.id} to={(role === 'creator' ? '/creator/campaigns/' : '/campaign/') + row.id}>
          <small>{row.brand_profiles?.name || 'Brand project'}</small><h2>{row.title}</h2><p className="brief-description">{row.description}</p>
          <footer>{(row.niche || []).join(' · ')}<strong>View brief →</strong></footer>
        </Link> :
        <article className="board-item" key={row.id}>{mediaFromPost(row).length > 0 && <PostMedia items={mediaFromPost(row)} caption={row.caption} thumbnail={row.thumbnail_url}/>}
          <h2>{row.creator_profiles?.username ? <Link to={'/discover/creator/' + encodeURIComponent(row.creator_profiles.username)}>{row.creator_profiles.name || row.creator_profiles.username}</Link> : 'Creator post'}</h2>
          <p>{row.caption}</p><small>{(row.tags || []).map(tag=>'#'+tag).join(' ')}</small>
        </article>)}</div>
      {!matches.length && <div className="directory-empty"><h2>{rows.length ? 'No matches' : briefs ? 'No open project briefs yet' : 'No published content yet'}</h2>{(query || niche) && <button onClick={()=>setParams({view},{replace:true})}>Clear search and filters</button>}</div>}
      {matches.length > limit && <button className="btn btn-outline btn-sm" onClick={()=>setLimit(limit+24)}>Show more</button>}
    </>}
  </div>;
}
