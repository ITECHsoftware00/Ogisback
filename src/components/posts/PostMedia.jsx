import { useState } from 'react';
import { FileText, ChevronLeft, ChevronRight } from 'lucide-react';

export default function PostMedia({ items, caption = '', thumbnail, compact = false }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState(false);
  const active = items[Math.min(index, items.length - 1)];
  const move = next => { setIndex(next); setFailed(false); };
  return <div className={'post-media' + (compact ? ' post-media-compact' : '')}>
    {!active || failed ? <div className="post-text-preview"><FileText size={compact ? 20 : 28} aria-hidden="true" />{!compact && <p>{failed ? 'Preview unavailable' : caption || 'Your caption will appear here.'}</p>}</div>
      : active.type.startsWith('video')
        ? <video src={active.url} poster={thumbnail || undefined} controls={!compact} muted={compact} playsInline preload="metadata" onError={() => setFailed(true)} aria-label={caption || 'Post video'} />
        : <img src={compact && thumbnail ? thumbnail : active.url} alt={caption || 'Post media'} onError={() => setFailed(true)} />}
    {!compact && items.length > 1 && <div className="post-media-navigation"><button type="button" aria-label="Previous media" disabled={index === 0} onClick={() => move(index - 1)}><ChevronLeft size={18}/></button><span>{index + 1} / {items.length}</span><button type="button" aria-label="Next media" disabled={index >= items.length - 1} onClick={() => move(index + 1)}><ChevronRight size={18}/></button></div>}
  </div>;
}
