import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const GOOGLE_CLIENT_ID     = Deno.env.get('GOOGLE_OAUTH_CLIENT_ID')     || '';
const GOOGLE_CLIENT_SECRET = Deno.env.get('GOOGLE_OAUTH_CLIENT_SECRET') || '';
const SUPA_URL             = Deno.env.get('SUPABASE_URL')               || '';
const SERVICE              = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')   || '';
const SITE_URL             = Deno.env.get('SITE_URL')                     || 'http://localhost:5173';

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || origin === SITE_URL ? origin : SITE_URL;
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, content-type',
  };
}

serve(async (req: Request) => {
  const CORS = getCorsHeaders(req);
  function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    });
  }
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
    if (!token) return json({ error: 'Sign in to connect your account.' }, 401);
    const authClient = createClient(SUPA_URL, SERVICE, { auth: { persistSession: false } });
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user) return json({ error: 'Your session has expired.' }, 401);
    const userId = user.id;
    if (!GOOGLE_CLIENT_ID || !GOOGLE_CLIENT_SECRET) {
      return json({ error: 'Google OAuth credentials not configured' }, 500);
    }

    const { code, redirectUri } = await req.json().catch(() => ({}));
    if (!code || !redirectUri) return json({ error: 'code and redirectUri required' }, 400);
    if (!userId)               return json({ error: 'userId required' }, 400);

    // 1. Exchange authorization code for tokens
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id:     GOOGLE_CLIENT_ID,
        client_secret: GOOGLE_CLIENT_SECRET,
        redirect_uri:  redirectUri,
        grant_type:    'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || tokenData.error) {
      console.error('[youtube-auth] token exchange error:', JSON.stringify(tokenData).slice(0, 400));
      return json({ error: tokenData.error_description || tokenData.error || 'Token exchange failed' }, 400);
    }

    const { access_token, refresh_token } = tokenData;

    // 2. Fetch the authenticated user's YouTube channel info
    // 3. Fetch channel info — optional, non-fatal if YouTube Data API v3 isn't enabled
    let subscribers  = 0;
    let views        = 0;
    let videoCount   = 0;
    let channelTitle = '';
    let country: string | null = null;
    let handle       = '';

    try {
      const channelRes  = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics&mine=true',
        { headers: { Authorization: `Bearer ${access_token}` } },
      );
      const channelData = await channelRes.json();
      const channel     = channelData?.items?.[0];
      if (channel) {
        subscribers  = parseInt(channel.statistics?.subscriberCount || '0', 10);
        views        = parseInt(channel.statistics?.viewCount       || '0', 10);
        videoCount   = parseInt(channel.statistics?.videoCount      || '0', 10);
        channelTitle = channel.snippet?.title   || '';
        country      = channel.snippet?.country || null;
        handle       = channel.snippet?.customUrl?.replace(/^@/, '') || channelTitle;
      }
    } catch (chanErr) {
      console.warn('[youtube-auth] channel fetch failed (non-fatal):', String(chanErr));
    }

    // 4. Persist the refresh token (and channel info if we got it)
    const sb = createClient(SUPA_URL, SERVICE, { auth: { persistSession: false } });

    const update: Record<string, unknown> = { youtube_refresh_token: refresh_token };
    if (handle)      update.youtube           = handle;
    if (subscribers) update.youtube_followers = subscribers;

    const {error: saveError} = await sb.from('creator_profiles').update(update).eq('id',userId).select('id').single();
    if(saveError) return json({error:'Could not save the connection.'},500);

    return json({
      connected: true,
      handle,
      subscribers,
      views,
      videoCount,
      channelTitle,
      country,
    });

  } catch (err) {
    console.error('[youtube-auth] error:', err);
    return json({ error: String(err) }, 500);
  }
});

