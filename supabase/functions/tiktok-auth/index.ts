import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const CLIENT_KEY    = Deno.env.get('TIKTOK_CLIENT_KEY')    || '';
const CLIENT_SECRET = Deno.env.get('TIKTOK_CLIENT_SECRET') || '';
const SITE_URL      = Deno.env.get('SITE_URL')             || 'http://localhost:5173';

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || origin === SITE_URL ? origin : SITE_URL;
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, content-type',
  };
}

serve(async (req) => {
  const CORS = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  try {
    const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), {
      status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
    const token = req.headers.get('Authorization')?.replace(/^Bearer /i, '');
    if (!token) return reply(401, {error:'Sign in to connect TikTok.'});
    const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!);
    const {data, error} = await client.auth.getUser(token);
    if (error || !data.user) return reply(401, {error:'Sign in again to connect TikTok.'});
    const { action, code, redirectUri, codeVerifier } = await req.json();
    const expected = new URL('/auth/tiktok', SITE_URL);
    if (!CLIENT_KEY.trim() || !CLIENT_SECRET.trim() || expected.protocol !== 'https:' || redirectUri !== expected.href) {
      return reply(409,{error:'TikTok Login Kit needs a configured client key, secret and registered HTTPS callback.'});
    }
    if (action === 'configuration') return reply(200, {clientKey:CLIENT_KEY.trim()});
    if (!code || !redirectUri) {
      return new Response(JSON.stringify({ error: 'Missing code or redirectUri' }), { status: 400, headers: CORS });
    }

    // 1. Exchange code for access token (PKCE)
    const tokenBody: Record<string, string> = {
      client_key:    CLIENT_KEY,
      client_secret: CLIENT_SECRET,
      code,
      grant_type:    'authorization_code',
      redirect_uri:  redirectUri,
    };
    if (codeVerifier) tokenBody.code_verifier = codeVerifier;

    const tokenRes = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(tokenBody),
    });
    const tokenData = await tokenRes.json();
    if (!tokenData.access_token) {
      return new Response(JSON.stringify({ error: 'Token exchange failed',  }), { status: 400, headers: CORS });
    }

    // 2. Fetch user info (follower_count requires user.info.profile scope)
    const userRes = await fetch(
      'https://open.tiktokapis.com/v2/user/info/?fields=display_name,username,follower_count,following_count,likes_count,video_count,avatar_url',
      { headers: { Authorization: `Bearer ${tokenData.access_token}` } }
    );
    const userData = await userRes.json();
    const info = userData?.data?.user;

    if (!userRes.ok || !info?.username || typeof info.follower_count !== 'number') return new Response(JSON.stringify({error:'TikTok profile access was not granted.'}),{status:400,headers:CORS});
    return new Response(JSON.stringify({
      username:       info?.username       || '',
      displayName:    info?.display_name   || '',
      followerCount:  info?.follower_count || 0,
      followingCount: info?.following_count || 0,
      likesCount:     info?.likes_count    || 0,
      videoCount:     info?.video_count    || 0,
      avatarUrl:      info?.avatar_url     || '',
    }), { headers: { ...CORS, 'Content-Type': 'application/json' } });

  } catch {
    return new Response(JSON.stringify({ error: 'TikTok connection failed.' }), { status: 500, headers: CORS });
  }
});
