import { useEffect, useState } from 'react';
import { getContentPosts } from '../../lib/db';
import { mediaFromPost } from '../../lib/posts';
import PostActions from './PostActions';
import PostMedia from './PostMedia';
import './posts.css';

export default function PublishedPortfolio({ creatorId, interactive = false, onMessage }) {
  const [posts, setPosts] = useState([]);
  const [status, setStatus] = useState('loading');
  const [limit, setLimit] = useState(12);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    getContentPosts({creatorId,limit:limit + 1}).then(rows => {
      if (current) { setPosts(rows); setStatus('ready'); }
    }).catch(() => { if (current) setStatus('error'); });
    return () => { current = false; };
  }, [creatorId,limit,attempt]);
  if (status === 'error') return <p role="alert">Portfolio couldn’t load. <button onClick={() => {setStatus('loading');setAttempt(n => n+1);}}>Try again</button></p>;
  if (status === 'loading') return <p role="status">Loading portfolio…</p>;
  if (!posts.length) return <p className="folio-empty">No published work yet.</p>;
  return <><div className="folio-posts">{posts.slice(0,limit).map(post => {
    const items = mediaFromPost(post);
    return <article key={post.id}>{items.length > 0 && <PostMedia items={items} caption={post.caption} thumbnail={post.thumbnail_url}/>}
      {post.caption && <p>{post.caption}</p>}{post.tags?.length > 0 && <small>{post.tags.map(tag => '#' + tag).join(' ')}</small>}{interactive && <PostActions post={post} onMessage={onMessage}/>}</article>;
  })}</div>{posts.length > limit && <button className="btn btn-outline btn-sm" onClick={() => setLimit(n => n+12)}>Show more work</button>}</>;
}
