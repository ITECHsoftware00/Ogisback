import {isCreatorWorkPath} from '../../lib/work';
import { createElement } from 'react';
import {NavLink, useLocation} from 'react-router-dom';
import {useAuth} from '../../context/AuthContext';
import {useMessageNotifications} from '../../context/MessageNotificationContext';
import {getDashboardGroups} from './dashboardNavigation';
import {Avatar} from '../dashboard/DashboardUI';
export function DashboardNavigation({onNavigate}) {
 const {pathname}=useLocation(); const {activeRole}=useAuth(); const {unreadCount,openInbox}=useMessageNotifications();
 return <nav aria-label="Dashboard navigation">{getDashboardGroups(activeRole).map(group=><div className="dashboard-nav-group" key={group.label}><p>{group.label}</p>{group.links.map(({to,icon,label,activePaths=[],workSection=false,showUnread=false,inbox=false})=>inbox?<button key={to} type="button" className="dashboard-nav-link w-full" onClick={()=>{openInbox();onNavigate?.();}}>{createElement(icon,{size:17})}<span>{label}</span>{unreadCount>0&&<span className="dashboard-unread">{unreadCount>99?'99+':unreadCount}</span>}</button>:<NavLink end key={to} to={to} onClick={event=>{if(inbox){event.preventDefault();openInbox();}onNavigate?.();}} aria-current={(activePaths.includes(pathname)||(workSection&&isCreatorWorkPath(pathname)))?'page':undefined} className={({isActive})=>'dashboard-nav-link'+(isActive||(activePaths.includes(pathname)||(workSection&&isCreatorWorkPath(pathname)))?' active':'')}>{createElement(icon,{size:17})}<span>{label}</span>{(inbox||showUnread)&&unreadCount>0&&<span className="dashboard-unread" aria-label={unreadCount+' unread messages'}>{unreadCount>99?'99+':unreadCount}</span>}</NavLink>)}</div>)}</nav>;
}
export default function Sidebar(){const {user,activeRole}=useAuth();return <aside className="dashboard-sidebar"><div className="dashboard-account"><Avatar src={user?.avatar||user?.logo} name={user?.name}/><div><strong>{user?.name||'Your account'}</strong><p>{activeRole==='creator'?'Creator workspace':'Brand workspace'}</p></div></div><DashboardNavigation/></aside>}
