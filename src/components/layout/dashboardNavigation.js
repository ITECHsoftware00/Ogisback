import {
  LayoutDashboard, Image, Upload, Megaphone, ShoppingBag,
  MessageSquare, Wallet, ArrowDownToLine, BarChart3, UserCircle,
  Settings, Search, CreditCard, BookMarked, BriefcaseBusiness, Hash,
} from 'lucide-react';
const creatorGroups = [
  {
    label: 'Main',
    links: [
      { to: '/creator/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/creator/feed',      icon: Image,           label: 'Posts', activePaths: ['/creator/post/new'] },
    ],
  },
  {
    label: 'Work',
    links: [
      { to: '/creator/work', icon: BriefcaseBusiness, label: 'Work', workSection: true },
      { to: '/creator/dashboard?inbox=all', icon: MessageSquare, label: 'Inbox', inbox: true },
    ],
  },
  {
    label: 'Finance',
    links: [
      { to: '/creator/earnings',  icon: Wallet,           label: 'Earnings' },
      { to: '/creator/withdraw',  icon: ArrowDownToLine,  label: 'Withdraw' },
      { to: '/creator/analytics', icon: BarChart3,        label: 'Analytics' },
    ],
  },
  {
    label: 'Account',
    links: [
      { to: '/forum',                  icon: Hash,        label: 'Community' },
      { to: '/creator/profile/edit',   icon: UserCircle,  label: 'My Profile' },
      { to: '/creator/settings',       icon: Settings,    label: 'Settings' },
    ],
  },
];

const brandGroups = [
  {
    label: 'Main',
    links: [
      { to: '/brand/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/brand/discover',  icon: Search,          label: 'Discover' },
    ],
  },
  {
    label: 'Work',
    links: [
      { to: '/brand/campaigns',     icon: Megaphone,   label: 'Campaigns' },
      { to: '/brand/campaigns/new', icon: Upload,      label: 'New Campaign', highlight: true },
      { to: '/brand/orders',        icon: ShoppingBag, label: 'Orders' },
      { to: '/brand/dashboard?inbox=all', icon: MessageSquare, label: 'Inbox', inbox: true },
    ],
  },
  {
    label: 'Finance',
    links: [
      { to: '/brand/payments', icon: CreditCard,  label: 'Payments' },
      { to: '/brand/saved',    icon: BookMarked,  label: 'Saved Creators' },
    ],
  },
  {
    label: 'Account',
    links: [
      { to: '/forum',         icon: Hash,     label: 'Community' },
      { to: '/brand/settings',icon: Settings, label: 'Settings' },
    ],
  },
];

export function getDashboardGroups(role) { return role === 'creator' ? creatorGroups : brandGroups; }
