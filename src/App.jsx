import { createBrowserRouter, RouterProvider, Routes, Route, Navigate, useParams, useLocation } from 'react-router-dom';
import { isSupabaseConfigured } from './supabaseClient';
import SiteToasts from './components/SiteToasts';
import { NotificationProvider } from './context/NotificationContext';
import { AuthProvider, useAuth } from './context/AuthContext';

// Public pages
import Landing from './pages/Landing';
import Login from './pages/Login';
import VerifyEmail from './pages/VerifyEmail';
import Signup from './pages/Signup';
import ForgotPassword from './pages/ForgotPassword';
import Pricing from './pages/Pricing';
import Forum from './pages/Forum';
import CreatorPublicProfile from './pages/CreatorPublicProfile';
import CampaignPublicDetail from './pages/CampaignPublicDetail';
import NotFound from './pages/NotFound';
import AuthCallback from './pages/AuthCallback';
import TikTokCallback from './pages/TikTokCallback';
import FacebookCallback from './pages/FacebookCallback';
import YouTubeCallback from './pages/YouTubeCallback';
import ResetPassword from './pages/ResetPassword';
import PaymentSuccess from './pages/PaymentSuccess';
import PaymentCancel from './pages/PaymentCancel';
import Notifications from './pages/Notifications';
import Following from './pages/Following';
import LiveSupport from './components/LiveSupport';
import InboxOverlay from './components/messaging/InboxOverlay';
import { MessageNotificationProvider } from './context/MessageNotificationContext';

// Creator pages
import CreatorDashboard from './pages/creator/Dashboard';
import CreatorFeed from './pages/creator/Feed';
import CreatorNewPost from './pages/creator/NewPost';
import CreatorWork from './pages/creator/Work';
import CreatorCampaignDetail from './pages/creator/CampaignDetail';
import CreatorOrderDetail from './pages/creator/OrderDetail';
import CreatorEarnings from './pages/creator/Earnings';
import CreatorWithdraw from './pages/creator/Withdraw';
import CreatorAnalytics from './pages/creator/Analytics';
import CreatorProfileEdit from './pages/creator/ProfileEdit';
import CreatorSettings from './pages/creator/Settings';
import CreatorBilling from './pages/creator/Billing';

// Admin pages
import AdminDashboard from './pages/admin/Dashboard';
import AdminUsers from './pages/admin/Users';
import AdminOrders from './pages/admin/Orders';
import AdminWithdrawals from './pages/admin/Withdrawals';
import AdminCampaigns from './pages/admin/Campaigns';
import AdminEscrow from './pages/admin/Escrow';
import AdminSubscriptions from './pages/admin/Subscriptions';

// Brand pages
import BecomeInfluencer from './pages/brand/BecomeInfluencer';
import BrandDashboard from './pages/brand/Dashboard';
import BrandDiscover from './pages/brand/Discover';
import BrandCreatorView from './pages/brand/CreatorView';
import BrandCampaigns from './pages/brand/Campaigns';
import BrandNewCampaign from './pages/brand/NewCampaign';
import BrandCampaignDetail from './pages/brand/CampaignDetail';
import BrandOrders from './pages/brand/Orders';
import BrandOrderDetail from './pages/brand/OrderDetail';
import BrandPayments from './pages/brand/Payments';
import BrandAddFunds from './pages/brand/AddFunds';
import BrandSaved from './pages/brand/Saved';
import BrandSettings from './pages/brand/Settings';

// Route guard — any authenticated user
function ProtectedRoute({ children }) {
  const { isLoggedIn, loading, settling } = useAuth();
  if (loading || settling) return null;
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  return children;
}

// Creator-only route
function CreatorRoute({ children }) {
  const { isLoggedIn, activeRole, loading, settling } = useAuth();
  if (loading || settling) return null;
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (activeRole === 'admin') return <Navigate to="/admin" replace />;
  if (activeRole !== 'creator') return <Navigate to="/brand/dashboard" replace />;
  return children;
}

// Brand-only route
function BrandRoute({ children }) {
  const { isLoggedIn, activeRole, loading, settling } = useAuth();
  if (loading || settling) return null;
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (activeRole === 'admin') return <Navigate to="/admin" replace />;
  if (activeRole !== 'brand') return <Navigate to="/creator/dashboard" replace />;
  return children;
}

function AdminRoute({ children }) {
  const { isLoggedIn, activeRole, loading, settling } = useAuth();
  if (loading || settling) return null;
  if (!isLoggedIn) return <Navigate to="/login" replace />;
  if (activeRole !== 'admin') return <Navigate to="/" replace />;
  return children;
}

function HomeRoute() {
  const { isLoggedIn, activeRole, loading, settling } = useAuth();
  if (loading || settling) return null;
  if (!isLoggedIn) return <Landing />;
  if (activeRole === 'creator') return <Navigate to="/creator/dashboard" replace />;
  if (activeRole === 'brand')   return <Navigate to="/brand/discover" replace />;
  if (activeRole === 'admin')   return <Navigate to="/admin" replace />;
  return <Landing />;
}

function InboxRedirect({role}) { const {id}=useParams(); return <Navigate to={'/'+role+'/dashboard?inbox='+encodeURIComponent(id||'all')} replace/>; }

function AppRoutes() {
  const { user, activeRole, settling } = useAuth();
  const { pathname, search } = useLocation();
  if (user && !settling && !user.profileComplete && activeRole === 'creator' &&
      !pathname.startsWith('/auth/') && !pathname.startsWith('/payment/')) {
    const setup = '/creator/profile/edit';
    if (pathname !== setup || new URLSearchParams(search).get('setup') !== 'true')
      return <Navigate to={setup + '?setup=true'} replace />;
  }
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<HomeRoute />} />
      <Route path="/discover" element={<BrandDiscover publicAccess={!user} />} />
      <Route path="/explore" element={<Navigate to={"/discover" + search} replace />} />
      <Route path="/pricing" element={<Pricing />} />
      <Route path="/forum" element={<Forum />} />
      <Route path="/discover/creator/:username" element={<CreatorPublicProfile workFirst />} />
      <Route path="/creator/:username" element={<CreatorPublicProfile />} />
      <Route path="/campaign/:id" element={<CampaignPublicDetail />} />
      <Route path="/login" element={<Login />} />
      <Route path="/verify-email" element={<VerifyEmail />} />
      <Route path="/signup" element={<Signup />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/auth/callback" element={<AuthCallback />} />
      <Route path="/auth/tiktok" element={<TikTokCallback />} />
      <Route path="/auth/facebook" element={<FacebookCallback />} />
      <Route path="/auth/youtube" element={<YouTubeCallback />} />
      <Route path="/auth/reset-password" element={<ResetPassword />} />
      <Route path="/payment/success" element={<PaymentSuccess />} />
      <Route path="/payment/cancel" element={<PaymentCancel />} />

      {/* Creator dashboard */}
      <Route path="/creator/work" element={<CreatorRoute><CreatorWork /></CreatorRoute>} />
      <Route path="/creator/dashboard" element={<CreatorRoute><CreatorDashboard /></CreatorRoute>} />
      <Route path="/creator/feed" element={<CreatorRoute><CreatorFeed /></CreatorRoute>} />
      <Route path="/creator/post/new" element={<CreatorRoute><CreatorNewPost /></CreatorRoute>} />
      <Route path="/creator/campaigns" element={<CreatorRoute><Navigate to="/creator/work?view=campaigns" replace /></CreatorRoute>} />
      <Route path="/creator/campaigns/:id" element={<CreatorRoute><CreatorCampaignDetail /></CreatorRoute>} />
      <Route path="/creator/orders" element={<CreatorRoute><Navigate to="/creator/work?view=orders" replace /></CreatorRoute>} />
      <Route path="/creator/orders/:id" element={<CreatorRoute><CreatorOrderDetail /></CreatorRoute>} />
      <Route path="/creator/pitch" element={<CreatorRoute><Navigate to="/creator/work?view=pitch" replace /></CreatorRoute>} />
      <Route path="/creator/messages" element={<CreatorRoute><InboxRedirect role="creator"/></CreatorRoute>} />
      <Route path="/creator/messages/:id" element={<CreatorRoute><InboxRedirect role="creator"/></CreatorRoute>} />
      <Route path="/creator/earnings" element={<CreatorRoute><CreatorEarnings /></CreatorRoute>} />
      <Route path="/creator/withdraw" element={<CreatorRoute><CreatorWithdraw /></CreatorRoute>} />
      <Route path="/creator/analytics" element={<CreatorRoute><CreatorAnalytics /></CreatorRoute>} />
      <Route path="/creator/profile/edit" element={<CreatorRoute><CreatorProfileEdit /></CreatorRoute>} />
      <Route path="/creator/settings" element={<CreatorRoute><CreatorSettings /></CreatorRoute>} />
      <Route path="/creator/billing" element={<CreatorRoute><CreatorBilling /></CreatorRoute>} />

      {/* Brand dashboard */}
      <Route path="/brand/become-an-influencer" element={<BrandRoute><BecomeInfluencer /></BrandRoute>} />
      <Route path="/brand/dashboard" element={<BrandRoute><BrandDashboard /></BrandRoute>} />
      <Route path="/brand/discover" element={<BrandRoute><Navigate to={"/discover" + search} replace /></BrandRoute>} />
      <Route path="/brand/discover/:username" element={<BrandRoute><BrandCreatorView /></BrandRoute>} />
      <Route path="/brand/campaigns" element={<BrandRoute><BrandCampaigns /></BrandRoute>} />
      <Route path="/brand/campaigns/new" element={<BrandRoute><BrandNewCampaign /></BrandRoute>} />
      <Route path="/brand/campaigns/:id" element={<BrandRoute><BrandCampaignDetail /></BrandRoute>} />
      <Route path="/brand/orders" element={<BrandRoute><BrandOrders /></BrandRoute>} />
      <Route path="/brand/orders/:id" element={<BrandRoute><BrandOrderDetail /></BrandRoute>} />
      <Route path="/brand/messages" element={<BrandRoute><InboxRedirect role="brand"/></BrandRoute>} />
      <Route path="/brand/messages/:id" element={<BrandRoute><InboxRedirect role="brand"/></BrandRoute>} />
      <Route path="/brand/payments" element={<BrandRoute><BrandPayments /></BrandRoute>} />
      <Route path="/brand/add-funds" element={<BrandRoute><BrandAddFunds /></BrandRoute>} />
      <Route path="/brand/saved" element={<BrandRoute><BrandSaved /></BrandRoute>} />
      <Route path="/brand/settings" element={<BrandRoute><BrandSettings /></BrandRoute>} />

      {/* Admin */}
      <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
      <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />
      <Route path="/admin/orders" element={<AdminRoute><AdminOrders /></AdminRoute>} />
      <Route path="/admin/withdrawals" element={<AdminRoute><AdminWithdrawals /></AdminRoute>} />
      <Route path="/admin/campaigns" element={<AdminRoute><AdminCampaigns /></AdminRoute>} />
      <Route path="/admin/escrow" element={<AdminRoute><AdminEscrow /></AdminRoute>} />
      <Route path="/admin/subscriptions" element={<AdminRoute><AdminSubscriptions /></AdminRoute>} />

      {/* Shared (any authenticated role) */}
      <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
      <Route path="/following" element={<ProtectedRoute><Following /></ProtectedRoute>} />
      <Route path="/404" element={<NotFound />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

function AppFrame() {
  return (
      <AuthProvider>
        <NotificationProvider><MessageNotificationProvider>
        <AppRoutes />
        <InboxOverlay />
        <LiveSupport />
        </MessageNotificationProvider></NotificationProvider>
        <SiteToasts/>
      </AuthProvider>
  );
}

// A data router lets editors block SPA navigation without losing their work.
const router = createBrowserRouter([{ path: '*', element: <AppFrame /> }]);

export default function App() {
  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F2F7] p-6">
        <div className="max-w-md w-full rounded-2xl bg-white/80 backdrop-blur-xl border border-white/60 shadow-lg p-6 text-center">
          <h1 className="text-xl font-bold text-gray-900 mb-2">Configuration Required</h1>
          <p className="text-sm text-gray-600 mb-4">
            Missing <code className="px-1.5 py-0.5 rounded bg-gray-100">VITE_SUPABASE_URL</code> or{' '}
            <code className="px-1.5 py-0.5 rounded bg-gray-100">VITE_SUPABASE_ANON_KEY</code>.
          </p>
          <p className="text-xs text-gray-500">
            Add these environment variables in your hosting provider (e.g. Vercel Project Settings → Environment Variables) and redeploy.
          </p>
        </div>
      </div>
    );
  }
  return <RouterProvider router={router} />;
}
