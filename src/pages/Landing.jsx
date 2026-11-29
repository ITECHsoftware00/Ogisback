import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Plus, Check, ChevronDown } from 'lucide-react';
import Logo from '../components/Logo';
import Navbar from '../components/layout/Navbar';
import SEO, { websiteSchema, orgSchema } from '../components/SEO';
import { animate } from 'animejs';
import { SlideLink, TiltLink } from '../components/landing/LandingMotion';
import { useLandingMotion } from '../components/landing/useLandingMotion';
import './landing.css';

const AudiencePreview = lazy(() => import('../components/landing/AudiencePreview'));
const categories = [
  { name: 'Fashion', image: '/landing-fashion.jpg', alt: 'Fashion styling with a burgundy coat and sunglasses', title: 'A style of their own.', description: 'Find a fresh perspective for your next collection, campaign, or everyday story.', tags: ['Style stories', 'Product shoots', 'Outfit inspiration'] },
  { name: 'Travel', image: '/landing-travel.jpg', alt: 'A wooden boat on an alpine lake surrounded by mountains', title: 'Stories worth going for.', description: 'Find creators who bring places to life, from a local escape to the next big adventure.', tags: ['Destination guides', 'Travel stories', 'Outdoor adventures'] },
  { name: 'Beauty', image: '/landing-beauty.jpg', alt: 'A carefully arranged collection of makeup and brushes', title: 'A closer look at beauty.', description: 'Discover the people behind thoughtful routines, honest product stories, and new looks.', tags: ['Beauty routines', 'Product demos', 'Makeup tutorials'] },
  { name: 'Tech', image: '/landing-tech.jpg', alt: 'Technology and creative workspace equipment', title: 'Make the complex click.', description: 'Meet creators who turn features into useful stories people can understand and share.', tags: ['Hands-on reviews', 'Setup tours', 'Product explainers'] },
];
const questions = [
  ['How do I find the right creator?', 'Browse by niche or search by name. Open a creator’s portfolio to explore their content, social profiles, and rates before starting a conversation.'],
  ['Can I join as both a client and a creator?', 'Yes. Create an account, then choose “Become an influencer” in your workspace to add your niche, social profile, and rates. You can switch between your client and influencer workspaces.'],
  ['Where do I manage a collaboration?', 'Your workspace brings together campaign briefs, messages, and orders. Agree on the scope and deliverables with your creator, then keep the work organised from there.'],
  ['Where can I see membership options?', 'Visit the Pricing page for the current creator memberships and what each plan includes.'],
];

function CategoryExplorer() {
  const [selected, setSelected] = useState(0);
  const image = useRef(null);
  const first = useRef(true);
  const item = categories[selected];
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const animation = animate(image.current, { opacity: [.3, 1], translateX: [12, 0], duration: 250, ease: 'out(3)' });
    return () => animation.revert();
  }, [selected]);
  return <section className="ob-explore ob-wrap" id="explore-niches" data-reveal-group aria-labelledby="explore-heading">
    <div className="ob-section-title" data-reveal><h2 id="explore-heading">Find your kind <br />of creative.</h2><p>Different worlds. Different voices.  <br />One place to find your match.</p></div>
    <div className="ob-category-switch" role="group" aria-label="Explore a creator niche" data-reveal>
      {categories.map((category, index) => <button type="button" key={category.name} aria-pressed={selected === index} aria-controls="niche-preview" onClick={() => setSelected(index)}>{category.name}</button>)}
    </div>
    <div className="ob-category-preview" id="niche-preview" data-reveal>
      <div className="ob-category-image" ref={image}><img src={item.image} alt={item.alt} width="840" height="620" loading="lazy" /></div>
      <div className="ob-category-copy"><div aria-live="polite"><span className="ob-category-label">{item.name} creators</span><h3>{item.title}</h3><p>{item.description}</p><ul>{item.tags.map(tag => <li key={tag}><Check size={16} aria-hidden="true" />{tag}</li>)}</ul></div><SlideLink to={'/discover?niche=' + encodeURIComponent(item.name)}>Explore {item.name.toLowerCase()}</SlideLink></div>
    </div>
  </section>;
}

function InsightsSection() {
  const container = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { setVisible(true); observer.disconnect(); } }, { rootMargin: '300px' });
    observer.observe(container.current);
    return () => observer.disconnect();
  }, []);
  return <section className="ob-insights ob-wrap" id="your-workspace" ref={container} data-reveal-group aria-labelledby="insights-heading">
    <div className="ob-insights-copy" data-reveal><h2 id="insights-heading">Create. <br />Connect. Grow.</h2><p>Your content opens the conversation. Your workspace keeps it moving.</p><ul className="ob-feature-list"><li><strong>Put your work first.</strong><span>Build a portfolio that shows your style.</span></li><li><strong>Keep conversations close.</strong><span>Talk through the brief in one inbox.</span></li><li><strong>Understand your audience.</strong><span>Explore insights from your connected profiles.</span></li></ul><Link className="ob-text-link" to="/signup">Build your creator profile</Link></div>
    <div className="ob-insights-art" data-reveal><Suspense fallback={<div className="ob-chart-placeholder" role="status">Loading insights preview…</div>}>{visible ? <AudiencePreview /> : <div className="ob-chart-placeholder">Creator insights preview</div>}</Suspense><p className="ob-preview-note">An interactive preview with illustrative data. Connect your social accounts in your workspace to explore your own insights.</p></div>
  </section>;
}

export default function Landing() {
  const page = useRef(null);
  const navigate = useNavigate();
  useLandingMotion(page);
  function search(event) {
    event.preventDefault();
    const query = String(new FormData(event.currentTarget).get('q') || '').trim();
    navigate(query ? '/discover?' + new URLSearchParams({ q: query }) : '/discover');
  }
  return <div className="ob-home" ref={page}>
    <SEO url="/" structuredData={[websiteSchema, orgSchema]} />
    <a className="ob-skip" href="#landing-main">Skip to content</a>
    <Navbar />
    <main id="landing-main">
      <section className="ob-hero ob-wrap" aria-labelledby="hero-heading">
        <div className="ob-hero-top">
          <h1 id="hero-heading"><span className="ob-line"><span data-hero-line>Good brands.</span></span><span className="ob-line"><span data-hero-line>Great creators.</span></span></h1>
          <div className="ob-hero-intro" data-hero-item><p>Meet the people who make <br className="ob-desktop-break" /> your brand mean something.</p><p className="ob-hero-detail">Discover creators, explore their work, and make your next collaboration happen.</p><SlideLink to="/discover">Find your creator</SlideLink><a className="ob-text-link" href="#for-influencers">I’m a creator</a></div>
        </div>
        <div className="ob-hero-gallery">
          <TiltLink to="/discover?niche=Fashion" className="ob-hero-photo ob-photo-fashion" data-hero-item aria-label="Discover fashion creators"><img src="/landing-fashion.jpg" alt="A fashion look with a burgundy coat and sunglasses" width="560" height="373" fetchPriority="high" /><div className="ob-photo-caption"><span>Fashion with a point of view.</span><span>Fashion</span></div></TiltLink>
          <TiltLink to="/discover?niche=Photography" className="ob-hero-photo ob-photo-main" data-hero-item aria-label="Discover photography creators"><img src="/landing-photography.jpg" alt="A photographer with a camera in an autumn woodland" width="1200" height="800" fetchPriority="high" /><div className="ob-photo-caption"><span>Made by people. <br />Remembered by people.</span><span>Photography</span></div></TiltLink>
          <TiltLink to="/discover?niche=Beauty" className="ob-hero-photo ob-photo-beauty" data-hero-item aria-label="Discover beauty creators"><img src="/landing-beauty.jpg" alt="Beauty products arranged for a product photograph" width="560" height="560" /><div className="ob-photo-caption"><span>The details make the story.</span><span>Beauty</span></div></TiltLink>
        </div>
        <div className="ob-hero-bottom" data-hero-item><p>A new connection starts with a little curiosity.</p><a href="#explore-niches">Explore the possibilities <ChevronDown size={17} aria-hidden="true" /></a></div>
      </section>

      <section className="ob-search-band" aria-labelledby="search-heading"><div className="ob-wrap ob-search-inner"><h2 id="search-heading">Who’s your next <br />great collaborator?</h2><form role="search" onSubmit={search}><label htmlFor="creator-search">Find a creator by name or niche</label><div className="ob-search-field"><Search size={21} aria-hidden="true" /><input id="creator-search" name="q" type="search" placeholder="Try fashion, travel, or a name" autoComplete="off" /><button type="submit">Search</button></div><span>Explore the work. Find the person behind it.</span></form></div></section>
      <CategoryExplorer />

      <section className="ob-process" id="how-it-works" data-reveal-group aria-labelledby="process-heading"><div className="ob-wrap"><div className="ob-section-title" data-reveal><h2 id="process-heading">From a good fit <br />to great work.</h2><p>Less back and forth.  <br />More making things happen.</p></div><ol className="ob-process-list"><li data-reveal><h3>Find your people.</h3><p>Browse niches and portfolios. Look for the voice, style, and audience that feel right for your brand.</p><Link to="/discover">Discover creators</Link></li><li data-reveal><h3>Share the vision.</h3><p>Bring your brief, talk through the idea, and agree on what you want to make together.</p><Link to="/signup">Create your account</Link></li><li data-reveal><h3>Make it happen.</h3><p>Keep messages, orders, and campaign details together as your collaboration takes shape.</p><Link to="/login">Go to your workspace</Link></li></ol></div></section>
      <InsightsSection />

      <section className="ob-creator ob-wrap" id="for-influencers" data-reveal-group aria-labelledby="creator-heading"><div className="ob-creator-picture" data-reveal><img src="/landing-creator.jpg" alt="A film camera and travel prints laid out on a map" width="1000" height="1000" loading="lazy" /><span>There’s a brand <br />for your kind of brilliant.</span></div><div className="ob-creator-copy" data-reveal><h2 id="creator-heading">Your next <br />chapter.</h2><p>You bring the ideas. We give them a place to be discovered. Put your portfolio in front of brands looking for a voice like yours.</p><SlideLink to="/signup" className="ob-button-light">Join as a creator</SlideLink><span className="ob-creator-note">Create an account, then choose <br />“Become an influencer” in your workspace.</span></div></section>

      <section className="ob-faq ob-wrap" id="questions" aria-labelledby="faq-heading" data-reveal-group><div data-reveal><h2 id="faq-heading">A few good <br />questions.</h2><p>Getting started should feel simple.</p><Link className="ob-text-link" to="/pricing">Explore memberships</Link></div><div className="ob-questions" data-reveal>{questions.map(([question, answer], index) => <details key={question} name="landing-faq" open={index === 0}><summary>{question}<Plus size={20} aria-hidden="true" /></summary><p>{answer}{index === 3 && <> <Link to="/pricing">See pricing.</Link></>}</p></details>)}</div></section>
      <section className="ob-closing" data-reveal-group><div className="ob-wrap"><h2 data-reveal>Let’s make <br />something matter.</h2><div data-reveal><p>Your next great collaboration  <br />could start right here.</p><SlideLink to="/discover" className="ob-button-light">Find your creator</SlideLink></div></div></section>
    </main>
    <footer className="ob-footer ob-wrap"><div className="ob-footer-top"><div><Link to="/" aria-label="OgisBack home"><Logo size="lg" /></Link><p>Good people. <br />Better collaborations.</p></div><nav aria-label="For brands"><h2>For brands</h2><Link to="/discover">Find creators</Link><a href="#how-it-works">How it works</a><Link to="/signup">Create an account</Link></nav><nav aria-label="For creators"><h2>For creators</h2><a href="#for-influencers">Become an influencer</a><Link to="/pricing">Memberships</Link><Link to="/forum">Community</Link></nav><nav aria-label="Account and information"><h2>OgisBack</h2><Link to="/login">Sign in</Link><a href="#questions">Questions</a><a href="/privacy.html">Privacy policy</a></nav></div><div className="ob-footer-bottom"><span>© {new Date().getFullYear()} OgisBack</span><span>Where creators meet brands.</span><a href="#hero-heading">Back to top</a></div></footer>
  </div>;
}
