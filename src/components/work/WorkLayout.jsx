import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { BriefcaseBusiness, Megaphone, ShoppingBag, Zap } from 'lucide-react';
import DashboardLayout from '../layout/DashboardLayout';
import SEO from '../SEO';
import { workHref } from '../../lib/work';
import './work.css';

const sections = [
  { id:'campaigns', label:'Campaigns', description:'Find your next collaboration', icon:Megaphone },
  { id:'orders', label:'Orders', description:'Keep your projects moving', icon:ShoppingBag },
  { id:'pitch', label:'Pitch Brands', description:'Turn an idea into a partnership', icon:Zap },
];
function WorkFrame({section, children}) {
  return <div className="work-workspace">
    <header className="work-header"><div className="work-heading"><span className="work-mark"><BriefcaseBusiness size={24} strokeWidth={1.7}/></span><div><h1>Work</h1><p>Great collaborations start here. Bring every part together.</p></div></div></header>
    <nav className="work-navigation" aria-label="Work sections">{sections.map(({id,label,description,icon}) => <Link key={id} id={'work-tab-'+id} to={workHref(id)} aria-current={section === id ? 'page' : undefined} className={'work-section-link'+(section === id ? ' is-active' : '')}>{createElement(icon,{size:19})}<span><strong>{label}</strong><small>{description}</small></span></Link>)}</nav>
    <div className="work-content">{children}</div>
  </div>;
}
export default function WorkLayout({section = 'campaigns', children}) {
  return <DashboardLayout><SEO title={'Work · '+(sections.find(item=>item.id===section)?.label || 'Campaigns')} noindex/><WorkFrame section={section}>{children}</WorkFrame></DashboardLayout>;
}
