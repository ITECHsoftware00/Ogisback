import { useEffect, useState, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { exchangeFacebookCode, fetchInstagramAudienceInsights } from '../lib/socialApi';
import { updateCreatorProfile } from '../lib/db';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';

export default function FacebookCallback() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const started = useRef(false);
  const [status, setStatus] = useState('Connecting Facebook…');

  useEffect(() => {
    if (loading || started.current) return;
    started.current = true;
    if (!user?.id) { toast.error('Sign in and reconnect your account.'); navigate('/login',{replace:true}); return; }
    const code  = params.get('code');
    const state = params.get('state');
    const error = params.get('error');

    if (error) {
      toast.error('Facebook connection cancelled');
      navigate('/creator/profile/edit');
      return;
    }

    const savedState = sessionStorage.getItem('fb_oauth_state');
    if (!code || !state || !savedState || state !== savedState) {
      toast.error('Invalid Facebook callback');
      navigate('/creator/profile/edit');
      return;
    }

    sessionStorage.removeItem('fb_oauth_state');
    const redirectUri = `${window.location.origin}/auth/facebook`;

    (async () => {
      try {
        const data = await exchangeFacebookCode(code, redirectUri, user?.id);
        if (!data || data.error) {
          setStatus('Failed to connect Facebook');
          toast.error('Could not connect Facebook. Try again.');
          navigate('/creator/profile/edit');
          return;
        }

        if (user?.id) {
          const updates = {
            facebook_page:      data.facebookPageName  || null,
            facebook_followers: data.facebookFollowers || 0,
          };
          if (data.instagramUsername) {
            updates.instagram           = data.instagramUsername;
            updates.instagram_followers = data.instagramFollowers || 0;
          }
          await updateCreatorProfile(user.id, updates);
        }

        

        // Kick off the first audience insights sync so the data is ready on next page load
        if (user?.id && data.connected) {
          setStatus('Syncing audience insights…');
          try {
            await fetchInstagramAudienceInsights(user.id);
            toast.success('Instagram audience insights synced!');
          } catch (e) {
            // Meta App Review not approved yet, or the IG account has too few followers (<100)
            toast.success('Facebook connected. Audience insights may take a moment.');
            console.warn('[FacebookCallback] audience sync failed:', e.message);
          }
          navigate('/creator/analytics');
          return;
        }

        const parts = [];
        if (data.facebookFollowers)  parts.push(`${(data.facebookFollowers).toLocaleString()} Facebook followers`);
        if (data.instagramFollowers) parts.push(`${(data.instagramFollowers).toLocaleString()} Instagram followers`);
        toast.success(parts.length ? `Connected! ${parts.join(' · ')} synced.` : 'Facebook connected.');

        navigate('/creator/profile/edit');
      } catch (e) {
        toast.error('Facebook connection error');
        navigate('/creator/profile/edit');
      }
    })();
  }, [loading,user?.id]); // eslint-disable-line

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FAFAFA] dark:bg-[#0A0A0F]">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full border-4 border-gray-200 border-t-blue-600 animate-spin mx-auto mb-4" />
        <p className="text-gray-600 dark:text-gray-400 font-medium">{status}</p>
      </div>
    </div>
  );
}
