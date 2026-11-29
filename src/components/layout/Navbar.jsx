import { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion as Motion, AnimatePresence } from 'framer-motion';
import {
  Bell, BellRing, Moon, Sun, Menu, X, ChevronDown,
  LogOut, Settings, Repeat2, Wallet, Inbox
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useMessageNotifications } from '../../context/MessageNotificationContext';
import { useSiteNotifications } from '../../context/NotificationContext';
import toast from 'react-hot-toast';
import Logo from '../Logo';
import { DashboardNavigation } from './Sidebar';

function UserAvatar({ user }) {
  const [imgError, setImgError] = useState(false);
  const src = user?.avatar || user?.logo;
  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={user?.name || ''}
        className="w-8 h-8 rounded-full object-cover"
        onError={() => setImgError(true)}
      />
    );
  }
  return (
    <div className="w-8 h-8 rounded-full bg-gray-800 dark:bg-gray-700 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
      {user?.name?.charAt(0)?.toUpperCase() || '?'}
    </div>
  );
}

export default function Navbar() {
  const { user, activeRole, darkMode, toggleDark, logout, switchRole, isLoggedIn } = useAuth();
  const { unreadCount: unreadMessages, openInbox } = useMessageNotifications();
  const navigate = useNavigate();

  const menuButton = useRef(null);
  const userButton = useRef(null);
  const userMenu = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const { unreadCount: unreadNotifs } = useSiteNotifications();

  useEffect(() => {
    function closeMenus(event) {
      if (event.key === 'Escape') {
        if (menuOpen) menuButton.current?.focus();
        else if (userMenuOpen) userButton.current?.focus();
        setMenuOpen(false); setUserMenuOpen(false);
      }
    }
    function outside(event) {
      if (menuOpen && !menuButton.current?.contains(event.target) && !document.getElementById('mobile-navigation')?.contains(event.target)) setMenuOpen(false);
      if (userMenu.current && !userMenu.current.contains(event.target)) setUserMenuOpen(false);
    }
    document.addEventListener('keydown', closeMenus);
    document.addEventListener('pointerdown', outside);
    return () => { document.removeEventListener('keydown', closeMenus); document.removeEventListener('pointerdown', outside); };
  }, [menuOpen, userMenuOpen]);

  const totalUnread = unreadNotifs;

  const handleLogout = () => {
    if (!window.dispatchEvent(new Event('ogisback:before-navigation', { cancelable: true }))) return;
    logout();
    navigate('/');
  };

  const handleSwitchRole = async () => {
    if (!window.dispatchEvent(new Event('ogisback:before-navigation', { cancelable: true }))) return;
    if (activeRole === 'brand' && !user.canInfluence) {
      setUserMenuOpen(false);
      navigate('/brand/become-an-influencer');
      return;
    }
    const newRole = activeRole === 'creator' ? 'brand' : 'creator';
    try { await switchRole(newRole); }
    catch (error) { toast.error(error.message || 'Could not switch workspaces.'); return; }
    navigate(newRole === 'creator' ? '/creator/dashboard' : '/brand/discover');
    setUserMenuOpen(false);
  };

  return (
    <nav className="sticky top-0 z-50 glass border-b border-white/20 dark:border-white/5">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        {/* Logo */}
        <Link to="/" className="flex-shrink-0">
          <Logo size="md" />
        </Link>

        {/* Center nav (desktop) */}
        {!isLoggedIn && (
          <div className="hidden md:flex items-center gap-6">
            <Link to="/discover" className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors">Discover</Link>
            <Link to="/forum" className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors">Forum</Link>
            <Link to="/pricing" className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors">Pricing</Link>
            <Link to="/login" className="text-sm font-medium text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition-colors">For Creators</Link>
          </div>
        )}

        {isLoggedIn && (
          <div className="hidden lg:flex items-center gap-1">
            {activeRole === 'creator' ? (
              <>
                <Link to="/creator/dashboard" className="text-sm font-medium px-3 py-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all">Dashboard</Link>
                <Link to="/discover?view=briefs" className="text-sm font-medium px-3 py-2 rounded-lg">Discover</Link>
                <Link to="/creator/feed" className="text-sm font-medium px-3 py-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all">Posts</Link>
                <Link to="/creator/work" className="text-sm font-medium px-3 py-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all">Work</Link>
                <Link to="/forum" className="text-sm font-medium px-3 py-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all">Community</Link>
              </>
            ) : (
              <>
                <Link to="/brand/dashboard" className="text-sm font-medium px-3 py-2 rounded-lg">Dashboard</Link>
                <Link to="/brand/discover" className="text-sm font-medium px-3 py-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all">Discover</Link>
                <Link to="/brand/campaigns" className="text-sm font-medium px-3 py-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all">Campaigns</Link>
                <Link to="/forum" className="text-sm font-medium px-3 py-2 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all">Community</Link>
              </>
            )}
          </div>
        )}

        {/* Right */}
        <div className="flex items-center gap-2">
          {/* Dark mode toggle */}
          <button aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleDark} className="p-2 min-w-[44px] min-h-[44px] rounded-xl text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800 transition-all">
            {darkMode ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {isLoggedIn ? (
            <>
              <button className="inbox-nav-button" aria-label={'Open inbox, '+unreadMessages+' unread messages'} aria-haspopup="dialog" onClick={()=>openInbox()}><Inbox size={19}/>{unreadMessages>0&&<span className="inbox-count">{unreadMessages>99?'99+':unreadMessages}</span>}</button>
              {/* Notifications */}
              <Link
                aria-label={`Notifications, ${totalUnread} unread`}
                to="/notifications"
                className="relative p-2 rounded-xl transition-all group"
              >
                {/* Glow ring when there are notifications */}
                {totalUnread > 0 && (
                  <span className="absolute inset-0 rounded-xl bg-violet-400/10 dark:bg-violet-400/15 ring-1 ring-violet-400/30 pointer-events-none" />
                )}
                <Motion.div
                  animate={{ rotate: 0 }}
                  transition={{ duration: 0.55, ease: 'easeInOut' }}
                >
                  {totalUnread > 0
                    ? <BellRing size={18} className="text-violet-500 dark:text-violet-400" />
                    : <Bell size={18} className="text-gray-500 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white transition-colors" />
                  }
                </Motion.div>
                {totalUnread > 0 && (
                  <Motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-violet-500 rounded-full text-white text-[9px] font-bold flex items-center justify-center px-1 shadow-sm"
                  >
                    {totalUnread > 9 ? '9+' : totalUnread}
                  </Motion.span>
                )}
              </Link>

              {/* Role badge */}
              <div className={`hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${activeRole === 'creator' ? 'bg-creator/10 text-creator' : 'bg-brand/10 text-brand'}`}>
                <div className={`w-1.5 h-1.5 rounded-full ${activeRole === 'creator' ? 'bg-creator' : 'bg-brand'}`} />
                {activeRole === 'creator' ? 'Influencer' : 'Client'}
              </div>

              {/* User menu */}
              <div className="relative" ref={userMenu}>
                <button
                  ref={userButton}
                  aria-label="Account menu" aria-expanded={userMenuOpen} aria-controls="account-menu"
                  onClick={() => { setUserMenuOpen(o => !o); setMenuOpen(false); }}
                  className="flex items-center gap-2 p-1 pr-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-all"
                >
                  <UserAvatar user={user} />
                  <ChevronDown size={14} className="text-gray-500 hidden sm:block" />
                </button>

                <AnimatePresence>
                  {userMenuOpen && (
                    <Motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      id="account-menu"
                      className="absolute right-0 top-12 w-56 card shadow-glass p-2 z-50"
                    >
                      <div className="px-3 py-2 mb-1">
                        <p className="font-semibold text-sm text-gray-900 dark:text-white">{user?.name}</p>
                        <p className="text-xs text-gray-500">{user?.email}</p>
                      </div>
                      <div className="divider my-1" />
                      <button onClick={handleSwitchRole} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 transition-all">
                        <Repeat2 size={15} />
                        {activeRole === 'creator' ? 'Switch to client' : user.canInfluence ? 'Switch to influencer' : 'Become an influencer'}
                      </button>
                      {activeRole === 'creator' && (
                        <Link to="/creator/earnings" onClick={() => setUserMenuOpen(false)} className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 transition-all">
                          <Wallet size={15} />
                          <span>Wallet</span>
                          <span className="ml-auto text-xs font-semibold text-wallet">${user?.walletBalance?.toLocaleString()}</span>
                        </Link>
                      )}
                      <Link to={activeRole === 'creator' ? '/creator/settings' : '/brand/settings'} onClick={() => setUserMenuOpen(false)} className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800 transition-all">
                        <Settings size={15} /> Settings
                      </Link>
                      <div className="divider my-1" />
                      <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 transition-all">
                        <LogOut size={15} /> Sign Out
                      </button>
                    </Motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="btn btn-ghost btn-sm hidden sm:flex">Sign in</Link>
              <Link to="/signup" className="join-action">Sign up</Link>
            </div>
          )}

          {/* Mobile menu toggle */}
          <button ref={menuButton} aria-label={menuOpen ? "Close workspace menu" : "Open workspace menu"} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => { setMenuOpen(o => !o); setUserMenuOpen(false); }} className="p-2 min-w-[44px] min-h-[44px] rounded-xl text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800">
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      <AnimatePresence>
        {menuOpen && (
          <Motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            id="mobile-navigation"
            className="absolute top-full right-2 sm:right-6 mt-2 w-[min(28rem,calc(100vw-1rem))] rounded-2xl border border-gray-200 shadow-xl dark:border-gray-700 bg-white dark:bg-[#101112] overflow-y-auto max-h-[calc(100dvh-5rem)]"
          >
            <div className="px-4 py-3 flex flex-col gap-1">
              {!isLoggedIn && (
                <>
                  <Link to="/discover" onClick={() => setMenuOpen(false)} className="sidebar-link">Discover creators</Link>
                  <Link to="/forum" onClick={() => setMenuOpen(false)} className="sidebar-link">Forum</Link>
                  <Link to="/pricing" onClick={() => setMenuOpen(false)} className="sidebar-link">Pricing</Link>
                  <Link to="/login" onClick={() => setMenuOpen(false)} className="sidebar-link">Sign in</Link>
                  <Link to="/signup" onClick={() => setMenuOpen(false)} className="join-action mt-2">Sign up</Link>
                </>
              )}
              {isLoggedIn && activeRole === 'creator' && <Link to="/discover?view=briefs" className="sidebar-link" onClick={() => setMenuOpen(false)}>Discover</Link>}
              {isLoggedIn && <DashboardNavigation onNavigate={() => setMenuOpen(false)} />}
            </div>
          </Motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
