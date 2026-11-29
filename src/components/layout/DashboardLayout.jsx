import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from './Navbar';

import { useAuth } from '../../context/AuthContext';
import '../dashboard/dashboard.css';
export default function DashboardLayout({ children, publicAccess = false }) {
 const { activeRole, isLoggedIn } = useAuth(); const navigate = useNavigate();
 useEffect(() => {
  if (!isLoggedIn && !publicAccess) navigate('/login');
 }, [isLoggedIn, publicAccess, navigate]);
 return <div className="dashboard-shell" data-role={activeRole}><a href="#dashboard-main" className="dashboard-skip dash-button">Skip to content</a><Navbar/><div className="dashboard-frame"><main id="dashboard-main" tabIndex={-1} className="dashboard-main">{children}</main></div></div>;
}
