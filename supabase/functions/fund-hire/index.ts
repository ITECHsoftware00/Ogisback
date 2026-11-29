import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SITE_URL = Deno.env.get('SITE_URL') || 'http://localhost:5173';

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) || origin === SITE_URL ? origin : SITE_URL;
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
    'Content-Type': 'application/json',
  };
}

Deno.serve(async req => {
  const headers = getCorsHeaders(req);
  const reply = (status:number, value:unknown) => new Response(JSON.stringify(value),{status,headers});
  if (req.method === 'OPTIONS') return reply(200,{});
  if (req.method !== 'POST') return reply(405,{error:'Use the hire form to place an order.'});
  const db = createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
  const token = req.headers.get('Authorization')?.replace(/^Bearer /i,'');
  if (!token) return reply(401,{error:'Sign in to hire a creator.'});
  const {data:{user},error:authError} = await db.auth.getUser(token);
  if (!user || authError) return reply(401,{error:'Sign in again to place this order.'});
  try {
    const {requestId,creatorId,amount,brief,applicationId} = await req.json();
    const {data,error} = await db.rpc('fund_hire',{p_brand:user.id,p_request:requestId,p_creator:creatorId??null,p_amount:amount??null,p_brief:String(brief??'').slice(0,5000),p_application:applicationId??null});
    if (error) {
      const reasons:Record<string,string> = {insufficient_funds:'Add funds to your brand wallet to cover this budget.',application_unavailable:'This application is no longer available. Refresh the campaign.',invalid_hire:'Enter a positive budget with up to two decimal places.',creator_unavailable:'This creator is no longer available.',brand_required:'Use a brand account to hire a creator.'};
      console.error('Hire transaction failed',error.code,error.message);
      return reply(400,{error:reasons[error.message]??'We couldn’t fund this order. Please try again later.'});
    }
    return reply(200,{orderId:data});
  } catch { return reply(400,{error:'We couldn’t process this hiring request.'}); }
});
