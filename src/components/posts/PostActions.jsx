import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, MessageCircle, Send } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';
import { checkPostLiked, togglePostLike } from '../../lib/db';
import PostComments from '../PostComments';

export default function PostActions({ post, onMessage }) {
  const {user} = useAuth();
  const navigate = useNavigate();
  const [liked,setLiked] = useState(false);
  const [count,setCount] = useState(Number(post.likes) || 0);
  const [busy,setBusy] = useState(false);
  const [comments,setComments] = useState(false);
  useEffect(() => {
    let current = true;
    if (user?.id) checkPostLiked(post.id,user.id).then(value => { if (current) setLiked(value); });
    return () => { current = false; };
  },[post.id,user?.id]);
  async function like() {
    if (!user) { navigate('/login'); return; }
    if (busy) return;
    setBusy(true);
    try {
      const next = await togglePostLike(post.id,user.id);
      setLiked(next);
      setCount(n => Math.max(0,n + (next ? 1 : -1)));
    } catch { toast.error('Could not update your like.'); }
    finally { setBusy(false); }
  }
  return <div className="post-actions">
    <button aria-label="Like post" aria-pressed={liked} disabled={busy} onClick={like}><Heart size={17} fill={liked ? 'currentColor' : 'none'}/>{count}</button>
    <button onClick={()=>setComments(true)}><MessageCircle size={17}/>Comments</button>
    {onMessage && <button onClick={onMessage}><Send size={16}/>Message</button>}
    {comments && <PostComments post={post} onClose={()=>setComments(false)}/>}
  </div>;
}
