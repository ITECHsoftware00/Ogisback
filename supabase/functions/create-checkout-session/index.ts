// Supabase Edge Function: create-checkout-session
import Stripe from 'https://esm.sh/stripe@14.21.0?target=deno';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2024-06-20',
  httpClient: Stripe.createFetchHttpClient(),
});

const SITE_URL = Deno.env.get('SITE_URL') ?? 'http://localhost:5173';

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('Origin') ?? '';
  const allowed = origin.startsWith('http://localhost') || origin === SITE_URL ? origin : SITE_URL;
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  };
}

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  // Verify JWT — extract real user from token, never trust request body for identity
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const supabaseUser = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_ANON_KEY') ?? '',
    { global: { headers: { Authorization: authHeader } } },
  );

  const { data: { user }, error: authError } = await supabaseUser.auth.getUser();
  if (authError || !user) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const { planId, billingCycle = 'monthly', role } = await req.json();

    if (!planId || !role) {
      return new Response(JSON.stringify({ error: 'Missing required fields: planId and role' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const label = `${role} · ${planId} · ${billingCycle}`;

    // Resolve the price server-side. Trusting a client-supplied priceId would
    // let a caller pair a cheap Stripe price with plan=max in the metadata.
    const { data: priceRow, error: priceError } = await supabaseUser
      .from('stripe_prices')
      .select('price_id')
      .eq('role', role)
      .eq('plan', planId)
      .eq('billing', billingCycle)
      .maybeSingle();

    if (priceError) throw priceError;

    const priceId: string | undefined = priceRow?.price_id;

    // Seeded rows ship with placeholders like `price_xxx`; Stripe answers those
    // with "No such price", which used to surface as a meaningless 500.
    if (!priceId || !/^price_[A-Za-z0-9]{16,}$/.test(priceId)) {
      return new Response(JSON.stringify({
        error: priceId
          ? `Stripe price for ${label} is still the placeholder "${priceId}". Set stripe_prices.price_id to a real Stripe price ID.`
          : `No Stripe price configured for ${label}. Add a row to the stripe_prices table.`,
      }), { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
    }

    // Use verified identity — never the request body userId
    const userId = user.id;
    const userEmail = user.email!;

    const customers = await stripe.customers.list({ email: userEmail, limit: 1 });
    let customer = customers.data[0];
    if (!customer) {
      customer = await stripe.customers.create({
        email: userEmail,
        metadata: { supabase_user_id: userId, role },
      });
    }

    const session = await stripe.checkout.sessions.create({
      customer: customer.id,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${SITE_URL}/payment/success?session_id={CHECKOUT_SESSION_ID}&plan=${planId}`,
      cancel_url: `${SITE_URL}/payment/cancel`,
      subscription_data: {
        metadata: { supabase_user_id: userId, plan: planId, billing_cycle: billingCycle, role },
        trial_period_days: 7,
      },
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      metadata: { supabase_user_id: userId, plan: planId, billing_cycle: billingCycle, role },
    });

    return new Response(JSON.stringify({ url: session.url, sessionId: session.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error('Checkout error:', err);
    // Bad Stripe input (unknown price, bad customer) is a configuration problem,
    // not a server crash — report it as 400 so the client can show the reason.
    const status = err?.type === 'StripeInvalidRequestError' || err?.code === 'resource_missing' ? 400 : 500;
    return new Response(JSON.stringify({ error: err.message }), {
      status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
