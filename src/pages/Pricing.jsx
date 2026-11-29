import { Link } from 'react-router-dom';
import { ArrowUpRight, Check } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import SEO from '../components/SEO';
import { useAuth } from '../context/AuthContext';
import './pricing.css';

const plans = [
  {name:'Free', posts:5, price:'Free', features:['Standard creator profile','Basic analytics','Community access']},
  {name:'Mini', posts:50, price:'$5', features:['Priority profile listing','Full analytics dashboard','Community access']},
];

export default function Pricing() {
  const {user,activeRole} = useAuth();
  const destination = !user ? '/signup' : activeRole === 'brand' ? '/brand/become-an-influencer' : activeRole === 'admin' ? '/admin' : '/creator/dashboard';
  return <div className="subscription-page"><SEO title="Creator membership pricing" description="Compare Free and Mini memberships for creators on OgisBack." url="/pricing"/><Navbar/>
    <main><header className="membership-intro"><div><h1>Creator <em>memberships.</em></h1><p>Build your portfolio with five posts a month, or publish up to fifty with Mini.</p></div><img src="/landing-photography.jpg" alt=""/></header>
      <section className="plan-pair" aria-label="Compare creator memberships">{plans.map(plan => <article key={plan.name}>
        <div className="plan-heading"><h2>{plan.name}</h2><p className="plan-amount">{plan.price}{plan.name === 'Mini' && <small> / month</small>}</p></div>
        <div className="plan-quota"><strong>{plan.posts}</strong><span>posts per month</span></div>
        <ul>{plan.features.map(feature => <li key={feature}><Check size={16} aria-hidden="true"/>{feature}</li>)}</ul>
        {plan.name === 'Mini' ? <p className="plan-status">Paid signups coming soon</p> : <Link className="plan-link" to={destination}>{!user ? 'Get started free' : activeRole === 'brand' ? 'Set up a creator profile' : 'Open workspace'} <ArrowUpRight size={16}/></Link>}
      </article>)}</section>
    </main></div>;
}
