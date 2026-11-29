import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, X, Trash2, ArrowUpRight, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import SEO from '../../components/SEO';
import { useAuth } from '../../context/AuthContext';
import { getCreatorPosts, deleteContentPost } from '../../lib/db';
import { countPostStatuses, filterPosts, postStatus, mediaFromPost } from '../../lib/posts';
import { formatNumber } from '../../lib/normalize';
import PostMedia from '../../components/posts/PostMedia';
import '../../components/posts/posts.css';

function PostPreview({ post, onClose }) {
  const dialog = useRef(null);
  useEffect(() => { const element = dialog.current; element.showModal(); return () => element.close(); }, []);
  return <dialog ref={dialog} className="posts-dialog" aria-labelledby="post-preview-title" onClose={() => { if (!dialog.current?.open) onClose(); }} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="posts-dialog-heading"><h2 id="post-preview-title">Post preview</h2><button type="button" className="post-icon-button" aria-label="Close preview" onClick={onClose}><X size={20}/></button></div>
    <PostMedia items={mediaFromPost(post)} caption={post.caption} thumbnail={post.thumbnail_url} />
    <div className="posts-dialog-copy"><span className={'post-status post-status-' + postStatus(post)}>{postStatus(post)}</span><p>{post.caption || 'No caption'}</p>{post.tags?.length > 0 && <p className="post-tags">{post.tags.map(tag => '#' + tag).join(' ')}</p>}{post.location && <p className="posts-muted">{post.location}</p>}</div>
  </dialog>;
}

export default function CreatorFeed() {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedStatus = searchParams.get('status');
  const status = ['published','draft'].includes(requestedStatus) ? requestedStatus : 'all';
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [type, setType] = useState('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const deleteLock = useRef(false);

  useEffect(() => {
    let active = true;
    if (!user?.id) return;
    getCreatorPosts(user.id).then(data => { if (active) setPosts(data); })
      .catch(() => { if (active) setError('We could not load your posts. Please try again.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.id, reload]);
  const retry = () => { setError(''); setLoading(true); setReload(value => value + 1); };
  const counts = countPostStatuses(posts);
  const filtered = filterPosts(posts, { status, type, query });
  const clearFilters = () => { setQuery(''); setType('all'); setSearchParams({}); };
  const handleDelete = async post => {
    if (deleteLock.current || !window.confirm('Delete this post? This cannot be undone.')) return;
    deleteLock.current = true; setDeleting(post.id);
    try { await deleteContentPost(post.id); setPosts(current => current.filter(item => item.id !== post.id)); toast.success('Post deleted'); }
    catch { toast.error('Could not delete this post. Please try again.'); }
    finally { deleteLock.current = false; setDeleting(null); }
  };

  return <DashboardLayout><SEO title="Posts" noindex />
    <div className="dashboard-page posts-workspace">
      <header className="dash-header posts-header"><div><h1>Posts</h1><p>Your content, from first idea to published post.</p></div><Link to="/creator/post/new" className="dash-button dash-primary"><Plus size={17}/> Create post</Link></header>
      <div className="posts-library">
        <div className="posts-tabs" aria-label="Filter posts by status">{[['all','All posts'],['published','Published'],['draft','Drafts']].map(([value,label]) => <button key={value} type="button" aria-pressed={status === value} onClick={() => setSearchParams(value === 'all' ? {} : {status:value})}>{label}<span>{loading || error ? '—' : counts[value]}</span></button>)}</div>
        <div className="posts-toolbar"><label className="posts-search"><Search size={17} aria-hidden="true"/><input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search your posts" aria-label="Search posts"/>{query && <button type="button" aria-label="Clear search" onClick={() => setQuery('')}><X size={16}/></button>}</label><label className="posts-type-filter"><span>Type</span><select value={type} onChange={event => setType(event.target.value)} aria-label="Post type">{[['all','All types'],['photo','Photos'],['reel','Reels'],['video','Videos'],['carousel','Carousels'],['text','Text']].map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
        {loading ? <div className="posts-state" role="status"><span className="posts-spinner"/>Loading your posts…</div>
          : error ? <div className="posts-state" role="alert"><h2>Posts could not load</h2><p>{error}</p><button type="button" className="dash-button" onClick={retry}>Try again</button></div>
          : filtered.length === 0 ? <div className="posts-state"><FileText size={32} strokeWidth={1.3}/><h2>{posts.length ? 'No posts found' : 'Your next idea starts here'}</h2><p>{posts.length ? 'Try a different search or filter to find your content.' : 'Share a photo, video or a few words. Your published posts and drafts will live here.'}</p>{posts.length ? <button type="button" className="dash-button" onClick={clearFilters}>Clear filters</button> : <Link to="/creator/post/new" className="dash-button"><Plus size={16}/> Create your first post</Link>}</div>
          : <><div className="posts-table-heading" aria-hidden="true"><span>Content</span><span>Status</span><span>Engagement</span><span>Actions</span></div><ul className="posts-list">{filtered.map(post => <li key={post.id} className="posts-row">
              <button type="button" className="posts-identity" onClick={() => setSelected(post)} aria-label={'Preview ' + (post.caption || post.type + ' post')}><PostMedia compact items={mediaFromPost(post)} thumbnail={post.thumbnail_url} caption={post.caption}/><span><strong>{post.caption || 'Untitled ' + post.type + ' post'}</strong><span className="posts-metadata"><span>{post.type}</span><span aria-hidden="true">·</span><time dateTime={post.created_at}>{post.created_at && !Number.isNaN(Date.parse(post.created_at)) ? new Date(post.created_at).toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}) : 'Date unavailable'}</time></span></span></button>
              <div className="posts-row-status"><span className={'post-status post-status-' + postStatus(post)}>{postStatus(post)}</span></div>
              <div className="posts-engagement"><span>{formatNumber(post.likes || 0)} <span>likes</span></span><span>{formatNumber(post.views || 0)} <span>views</span></span></div>
              <div className="posts-row-actions"><button type="button" className="post-icon-button" aria-label={'Preview ' + (post.caption || post.type + ' post')} onClick={() => setSelected(post)}><ArrowUpRight size={18}/></button><button type="button" className="post-icon-button post-delete" aria-label={'Delete ' + (post.caption || post.type + ' post')} disabled={deleting !== null} onClick={() => handleDelete(post)}>{deleting === post.id ? <span className="posts-spinner"/> : <Trash2 size={16}/>}</button></div>
            </li>)}</ul><div className="posts-list-footer" role="status">Showing {filtered.length} of {posts.length} {posts.length === 1 ? 'post' : 'posts'}</div></>}
      </div>
      {selected && <PostPreview post={selected} onClose={() => setSelected(null)}/>}
    </div>
  </DashboardLayout>;
}
