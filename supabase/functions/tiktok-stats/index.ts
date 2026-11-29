import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

// Placeholder — TikTok stats are now computed client-side from Ogisback post data.
// This function is kept for backwards compatibility.
const SITE_URL = Deno.env.get('SITE_URL') || 'http://localhost:5173';

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || origin === SITE_URL ? origin : SITE_URL;
  return {
    'Access-Control-Allow-Origin':  allowed,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  };
}

serve(async (req: Request) => {
  const CORS = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  return new Response(JSON.stringify({ error: 'Use tiktok-followers endpoint instead' }), {
    status: 410,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  });
});
