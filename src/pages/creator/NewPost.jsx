import { useState, useRef, useEffect } from 'react';
import { useNavigate, useBlocker } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Upload, Plus, X, FileText, Camera, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';
import DashboardLayout from '../../components/layout/DashboardLayout';
import { Avatar } from '../../components/dashboard/DashboardUI';
import SEO from '../../components/SEO';
import { useAuth } from '../../context/AuthContext';
import { createContentPost } from '../../lib/db';
import { uploadContentFile } from '../../lib/storage';
import { detectPostType, validatePostFiles, validatePost, savePostSubmission } from '../../lib/posts';
import PostMedia from '../../components/posts/PostMedia';
import '../../components/posts/posts.css';

const steps = ['Media', 'Details', 'Review'];

export default function NewPost() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [media, setMedia] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [caption, setCaption] = useState('');
  const [tags, setTags] = useState([]);
  const [tagInput, setTagInput] = useState('');
  const [location, setLocation] = useState('');
  const [cover, setCover] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(null);
  const [progress, setProgress] = useState(0);
  const inputRef = useRef(null);
  const videoRef = useRef(null);
  const headingRef = useRef(null);
  const lastStep = useRef(0);
  const urlsRef = useRef(new Set());
  const savingRef = useRef(false);
  const savedRef = useRef(false);
  const mountedRef = useRef(true);
  const dirty = media.length > 0 || Boolean(caption || location || tags.length || tagInput);
  const files = media.map(item => item.file);
  const type = detectPostType(files);
  const active = media[activeIndex];
  const postError = validatePost({caption, files});

  useEffect(() => {
    mountedRef.current = true;
    const urls = urlsRef.current;
    return () => { mountedRef.current = false; urls.forEach(url => URL.revokeObjectURL(url)); urls.clear(); };
  }, []);

  useEffect(() => {
    if (step !== lastStep.current) headingRef.current?.focus();
    lastStep.current = step;
  }, [step]);

  useEffect(() => {
    const beforeAction = event => {
      if (savedRef.current || (!dirty && !savingRef.current)) return;
      if (savingRef.current || !window.confirm('Leave this post? Your unsaved changes will be lost.')) event.preventDefault();
    };
    const beforeUnload = event => {
      if ((dirty || savingRef.current) && !savedRef.current) { event.preventDefault(); event.returnValue = ''; }
    };
    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('ogisback:before-navigation', beforeAction);
    return () => { window.removeEventListener('beforeunload', beforeUnload); window.removeEventListener('ogisback:before-navigation', beforeAction); };
  }, [dirty]);

  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    !savedRef.current && (dirty || savingRef.current)
    && (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search));
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (savingRef.current || !window.confirm('Leave this post? Your unsaved changes will be lost.')) blocker.reset();
    else blocker.proceed();
  }, [blocker]);

  const createUrl = file => { const url = URL.createObjectURL(file); urlsRef.current.add(url); return url; };
  const releaseUrl = url => { URL.revokeObjectURL(url); urlsRef.current.delete(url); };
  const clearCover = () => { if (cover) releaseUrl(cover.url); setCover(null); };
  const addFiles = incoming => {
    if (savingRef.current) return;
    const next = Array.from(incoming || []);
    const message = validatePostFiles(next);
    if (message) { setError(message); return; }
    if (!next.length) return;
    const additions = next.map(file => ({file, url:createUrl(file), id:crypto.randomUUID()}));
    setMedia(current => [...current, ...additions]); setError('');
  };
  const removeMedia = index => {
    releaseUrl(media[index].url);
    if (index === 0) clearCover();
    setMedia(current => current.filter((_, i) => i !== index));
    setActiveIndex(current => Math.max(0, Math.min(current > index ? current - 1 : current, media.length - 2)));
  };
  const captureCover = async () => {
    const video = videoRef.current;
    const sourceId = active?.id;
    if (!video?.videoWidth || !sourceId) { setError('Wait for the video to load, then choose a cover.'); return; }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth; canvas.height = video.videoHeight;
      canvas.getContext('2d').drawImage(video, 0, 0);
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9));
      if (!blob) throw new Error('Could not capture this frame. Try again.');
      if (!mountedRef.current) return;
      const file = new File([blob], 'cover.jpg', {type:'image/jpeg'});
      clearCover(); setCover({file, url:createUrl(file), sourceId}); setError('');
    } catch (err) { setError(err.message || 'Could not capture this frame.'); }
  };
  const addTag = () => {
    const tag = tagInput.trim().replace(/^#/, '').replace(/[^a-zA-Z0-9_]/g, '');
    if (tag && !tags.includes(tag) && tags.length < 10) setTags(current => [...current, tag]);
    setTagInput('');
  };
  const changeStep = next => {
    if (savingRef.current) return;
    if (next === 2 && postError) { setError(postError); return; }
    setError(''); setStep(next);
  };
  const leave = () => {
    if (savingRef.current) return;
    navigate('/creator/feed');
  };
  const submit = async asDraft => {
    if (savingRef.current || savedRef.current) return;
    if (postError) { setError(postError); return; }
    savingRef.current = true; setSaving(asDraft ? 'draft' : 'publish'); setProgress(0); setError('');
    try {
      await savePostSubmission({creatorId:user?.id, files, caption, tags, location, asDraft,
        coverFile:cover?.sourceId === media[0]?.id ? cover?.file : null},
        {upload:uploadContentFile, create:createContentPost}, value => { if (mountedRef.current) setProgress(value); });
      savedRef.current = true;
      toast.success(asDraft ? 'Draft saved' : 'Post published');
      navigate('/creator/feed' + (asDraft ? '?status=draft' : ''), {replace:true});
    } catch (err) {
      if (mountedRef.current) setError(err.message || 'Your post could not be saved. Your work is still here—please try again.');
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setSaving(null);
    }
  };
  const previewItems = media.map(item => ({url:item.url, type:item.file.type}));

  return <DashboardLayout><SEO title="Create post" noindex/>
    <div className="dashboard-page posts-workspace post-composer">
      <button type="button" className="posts-back" onClick={leave} disabled={Boolean(saving)}><ArrowLeft size={16}/> Back to posts</button>
      <header className="dash-header posts-header"><div><h1>Create post</h1><p>Give your next idea a place in your portfolio.</p></div><span className="posts-destination">Publishing on OgisBack</span></header>
      <ol className="post-steps" aria-label="Post creation steps">{steps.map((label,index) => <li key={label}><button type="button" disabled={Boolean(saving)} aria-current={step === index ? 'step' : undefined} onClick={() => changeStep(index)}><span className="post-step-mark">{index < step ? <Check size={16}/> : <span/>}</span><span>{label}</span></button></li>)}</ol>
      {error && <div role="alert" className="posts-error"><p>{error}</p><button type="button" aria-label="Dismiss error" onClick={() => setError('')}><X size={18}/></button></div>}
      <fieldset disabled={Boolean(saving)} className="post-editor-fieldset">
      <div className="post-editor-grid">
        <section className="post-editor-panel" aria-labelledby="post-stage-heading">
          <div className="post-section-heading"><h2 id="post-stage-heading" ref={headingRef} tabIndex={-1}>{['Start with your content','Tell the story','Ready for your audience?'][step]}</h2><p>{['Add photos or videos, or continue with a text-only post.','Add a caption and the details that make your work easier to find.','Take one last look before publishing to your OgisBack portfolio.'][step]}</p></div>
          {step === 0 && <>
            {!media.length ? <div className={'post-dropzone' + (dragOver ? ' is-dragging' : '')} onDragOver={event => {event.preventDefault(); setDragOver(true);}} onDragLeave={() => setDragOver(false)} onDrop={event => {event.preventDefault(); setDragOver(false); addFiles(event.dataTransfer.files);}}>
              <Upload size={32} strokeWidth={1.4}/><h3>Drop your photos or videos here</h3><p>Images up to 20 MB · Videos up to 200 MB</p><button type="button" className="dash-button dash-primary" onClick={() => inputRef.current?.click()}>Choose files</button>
            </div> : <>
              <div className="post-upload-preview">{active?.file.type.startsWith('video/') ? <video key={active.id} ref={videoRef} src={active.url} controls playsInline preload="metadata"/> : <img src={active?.url} alt={active?.file.name || 'Selected media'}/>}</div>
              <div className="post-upload-tools"><span>{media.length} {media.length === 1 ? 'file' : 'files'} selected</span><button type="button" className="dash-button" onClick={() => inputRef.current?.click()}><Plus size={16}/> Add media</button></div>
              <ul className="post-file-list">{media.map((item,index) => <li key={item.id}><button type="button" className="post-file-select" aria-pressed={activeIndex === index} onClick={() => setActiveIndex(index)}><span>{index + 1}</span><span>{item.file.name}</span><small>{(item.file.size / 1024 / 1024).toFixed(1)} MB</small></button><button type="button" className="post-icon-button" aria-label={'Remove ' + item.file.name} onClick={() => removeMedia(index)}><X size={16}/></button></li>)}</ul>
              {activeIndex === 0 && active?.file.type.startsWith('video/') && <div className="post-cover-control"><div><h3>Video cover</h3><p>Pause on a frame, then use it as the cover.</p></div><button type="button" className="dash-button" onClick={captureCover}><Camera size={16}/> Use this frame</button>{cover && <div className="post-cover-chosen"><img src={cover.url} alt="Selected video cover"/><span>Cover selected</span><button type="button" className="post-icon-button" aria-label="Remove cover" onClick={clearCover}><X size={16}/></button></div>}</div>}
            </>}
            {!media.length && <button type="button" className="post-text-option" onClick={() => changeStep(1)}><FileText size={19}/><span><strong>Just the words?</strong><span>Write a text-only post</span></span><ArrowRight size={17}/></button>}
          </>}
          {step === 1 && <div className="post-details">
            <div className="post-field"><label htmlFor="post-caption">Caption</label><textarea id="post-caption" rows={6} value={caption} maxLength={2200} onChange={event => setCaption(event.target.value)} placeholder="What is the story behind this post?" aria-describedby="post-caption-hint"/><div id="post-caption-hint" className="post-field-note"><span>{media.length ? 'Optional for photos and videos.' : 'Required for a text-only post.'}</span><span>{caption.length.toLocaleString()} / 2,200</span></div></div>
            <div className="post-field"><label htmlFor="post-tags">Tags <span className="posts-muted">(optional)</span></label><div className="post-tag-input">{tags.map(tag => <span key={tag}>#{tag}<button type="button" aria-label={'Remove tag ' + tag} onClick={() => setTags(current => current.filter(value => value !== tag))}><X size={14}/></button></span>)}<input id="post-tags" value={tagInput} disabled={tags.length >= 10} onChange={event => setTagInput(event.target.value)} onBlur={addTag} onKeyDown={event => {if (event.key === 'Enter' || event.key === ',') {event.preventDefault(); addTag();}}} placeholder={tags.length >= 10 ? '10 tags added' : 'Add a tag'} aria-describedby="post-tags-hint"/></div><p id="post-tags-hint" className="post-field-note">Press Enter or comma to add a tag. Up to 10 tags.</p></div>
            <div className="post-field"><label htmlFor="post-location">Location <span className="posts-muted">(optional)</span></label><input id="post-location" value={location} onChange={event => setLocation(event.target.value)} placeholder="e.g. London, United Kingdom" maxLength={200}/></div>
          </div>}
          {step === 2 && <div className="post-review"><div className="post-review-author"><Avatar src={user?.avatar} name={user?.name}/><div><strong>{user?.name || 'Your profile'}</strong><span>Post preview</span></div><span className="post-kind">{type}</span></div><PostMedia items={previewItems} caption={caption} thumbnail={cover?.url}/>{media.length > 0 && caption && <p className="post-review-caption">{caption}</p>}{tags.length > 0 && <p className="post-tags">{tags.map(tag => '#' + tag).join(' ')}</p>}{location && <p className="post-review-location"><MapPin size={15}/>{location}</p>}</div>}
        </section>
        <aside className="post-editor-aside">
          <h2>{['Make it your own','A little context goes a long way','Your post, your choice'][step]}</h2><p>{['Show the work you want to be known for. A single image, a video or a collection all belong here.','Share what you created, what inspired it or what you learned along the way.','Publish when you are ready, or save this version as a draft to keep it in your Posts library.'][step]}</p>
          <dl><div><dt>Post type</dt><dd>{type === 'text' && !caption ? 'Not selected yet' : type}</dd></div><div><dt>Media</dt><dd>{media.length} {media.length === 1 ? 'file' : 'files'}</dd></div><div><dt>Destination</dt><dd>OgisBack portfolio</dd></div></dl>
          <p className="post-aside-note">{step === 2 ? 'Publishing makes this post visible on your portfolio. Drafts stay in your Posts library.' : 'Your changes stay here while you move between steps.'}</p>
        </aside>
      </div>
      <footer className="post-editor-footer"><button type="button" className="dash-button" onClick={() => step === 0 ? leave() : changeStep(step - 1)}>{step > 0 && <ArrowLeft size={16}/>} {step === 0 ? 'Cancel' : 'Back'}</button><div><button type="button" className="dash-button post-save-draft" disabled={Boolean(postError)} onClick={() => submit(true)}>{saving === 'draft' ? 'Saving draft…' : 'Save draft'}</button>{step < 2 ? <button type="button" className="dash-button dash-primary" onClick={() => changeStep(step + 1)}>{step === 0 ? 'Continue' : 'Review post'}<ArrowRight size={16}/></button> : <button type="button" className="dash-button dash-primary" disabled={Boolean(postError)} onClick={() => submit(false)}>{saving === 'publish' ? 'Publishing…' : 'Publish post'}{!saving && <ArrowRight size={16}/>}</button>}</div></footer>
      </fieldset>
      {saving && <div className="post-save-progress" role="status"><span>{progress < 100 ? 'Saving your post…' : 'Saved'}</span><progress max="100" value={progress} aria-label="Post save progress"/><span>{progress}%</span></div>}
      <input ref={inputRef} type="file" accept="image/*,video/*" multiple hidden onChange={event => {addFiles(event.target.files); event.target.value = '';}}/>
    </div>
  </DashboardLayout>;
}

