import { supabase } from '../supabaseClient';

/**
 * `functions.invoke` only puts the HTTP status in error.message ("Edge Function
 * returned a non-2xx status code"); the JSON body our functions actually write
 * lives on error.context. Without reading it the user sees a meaningless toast.
 */
async function edgeFunctionError(error, fallback) {
  const response = error?.context;
  if (response && typeof response.json === 'function') {
    try {
      const body = await response.json();
      if (body?.error) return new Error(body.error);
    } catch {
      // Body wasn't JSON — fall through to the generic message
    }
  }
  return new Error(error?.message || fallback);
}

// Live Stripe price IDs are `price_` + a long base62 id. Seeded placeholders
// (`price_xxx`, `price_brand_max_monthly`) never match and must not be sent —
// Stripe answers them with "No such price", which surfaces as a mystery 500.
const REAL_PRICE_ID = /^price_[A-Za-z0-9]{16,}$/;

function requireRealPriceId(priceId, role, planId, billingCycle) {
  const label = `${role} · ${planId} · ${billingCycle}`;
  if (!priceId) {
    throw new Error(`No Stripe price configured for ${label}. Add a row to the stripe_prices table.`);
  }
  if (!REAL_PRICE_ID.test(priceId)) {
    throw new Error(
      `The Stripe price for ${label} is still the placeholder "${priceId}". ` +
      'Create the price in the Stripe dashboard, then set stripe_prices.price_id to the real ID.'
    );
  }
}

export async function startSubscriptionCheckout({ userId, userEmail, role, planId, billingCycle }) {
  if (planId === 'free') throw new Error('Cannot checkout for free plan');

  const priceId = await getPriceId(role, planId, billingCycle);
  requireRealPriceId(priceId, role, planId, billingCycle);

  const { data, error } = await supabase.functions.invoke('create-checkout-session', {
    body: { priceId, userId, userEmail, planId, billingCycle, role },
  });

  if (error) throw await edgeFunctionError(error, 'Checkout session creation failed');
  if (data?.error) throw new Error(data.error);
  if (!data?.url) throw new Error('No checkout URL returned');

  window.location.href = data.url;
}

export async function openCustomerPortal(userId) {
  const { data, error } = await supabase.functions.invoke('create-portal-session', {
    body: { userId },
  });
  if (error) throw await edgeFunctionError(error, 'Failed to open billing portal');
  if (data?.error) throw new Error(data.error);
  if (data?.url) window.location.href = data.url;
}

export async function getSubscription(userId) {
  const { data, error } = await supabase
    .from('subscriptions')
    .select('*')
    .eq('user_id', userId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(1)
    .single();
  if (error && error.code !== 'PGRST116') throw error; // PGRST116 = no rows
  return data ?? null;
}

export async function cancelSubscription(userId) {
  // Marks cancel_at_period_end = true — user keeps plan until period ends
  const sub = await getSubscription(userId);
  if (!sub?.stripe_subscription_id) throw new Error('No active subscription found');

  const { error } = await supabase.functions.invoke('cancel-subscription', {
    body: { subscriptionId: sub.stripe_subscription_id, userId },
  });
  if (error) throw await edgeFunctionError(error, 'Could not cancel subscription');
}

export async function getWalletTransactions(userId, limit = 30) {
  const { data, error } = await supabase
    .from('wallet_transactions')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data ?? [];
}

export async function logWalletTransaction({ userId, type, amount, description, orderId, withdrawalId, subscriptionId }) {
  const { data, error } = await supabase
    .from('wallet_transactions')
    .insert({
      user_id: userId,
      type,
      amount,
      description,
      order_id: orderId ?? null,
      withdrawal_id: withdrawalId ?? null,
      subscription_id: subscriptionId ?? null,
      status: 'completed',
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function getEscrow(orderId) {
  const { data, error } = await supabase
    .from('escrow')
    .select('*')
    .eq('order_id', orderId)
    .single();
  if (error && error.code !== 'PGRST116') throw error;
  return data ?? null;
}

export async function createEscrow({ orderId, brandId, creatorId, amount, feeRate = 0.20 }) {
  const platformFee = amount * feeRate;
  const creatorPayout = amount - platformFee;

  const { data, error } = await supabase
    .from('escrow')
    .insert({
      order_id: orderId,
      brand_id: brandId,
      creator_id: creatorId,
      amount,
      platform_fee: platformFee,
      creator_payout: creatorPayout,
      fee_rate: feeRate,
      status: 'held',
    })
    .select()
    .single();
  if (error) throw error;

  await logWalletTransaction({
    userId: brandId,
    type: 'order_payment',
    amount: -amount,
    description: 'Order payment held in escrow',
    orderId,
  });

  await logWalletTransaction({
    userId: creatorId,
    type: 'escrow_credit',
    amount,
    description: 'Payment held in escrow — pending your delivery',
    orderId,
  });

  // Pending balance is credited by the escrow_pending_credit trigger on INSERT —
  // a brand session cannot update another user's creator_profiles row under RLS.
  return data;
}

export async function releaseEscrow(orderId) {
  // Calls the SQL function which handles balance updates atomically
  const { error } = await supabase.rpc('release_escrow', { p_order_id: orderId });
  if (error) throw error;
}

export async function refundEscrow(orderId) {
  const { error } = await supabase.rpc('refund_escrow', { p_order_id: orderId });
  if (error) throw error;
}

export async function submitWithdrawal({ creatorId, amount, method, accountDetails, walletBalance }) {
  if (amount < 10) throw new Error('Minimum withdrawal is $10');
  if (amount > walletBalance) throw new Error('Insufficient wallet balance');

  const { data: withdrawal, error } = await supabase
    .from('withdrawals')
    .insert({
      creator_id: creatorId,
      amount,
      method,
      account_details: accountDetails,
      status: 'pending',
    })
    .select()
    .single();
  if (error) throw error;

  // Deduct from wallet immediately (optimistic — admin can refund if needed).
  // The RPC re-checks the balance under a row lock so a double submit can't
  // push the wallet negative.
  const { error: debitError } = await supabase.rpc('debit_creator_wallet', {
    p_creator_id: creatorId,
    p_amount: amount,
  });
  if (debitError) {
    // Roll back the pending request so a failed debit can't leave a withdrawal
    // row that no one is ever going to pay out or see as debited.
    await supabase.from('withdrawals').delete().eq('id', withdrawal.id);
    throw debitError;
  }

  await logWalletTransaction({
    userId: creatorId,
    type: 'withdrawal',
    amount: -amount,
    description: `Withdrawal via ${method}`,
    withdrawalId: withdrawal.id,
  });

  return withdrawal;
}

export async function getWithdrawalHistory(creatorId) {
  const { data, error } = await supabase
    .from('withdrawals')
    .select('*')
    .eq('creator_id', creatorId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function startWalletTopUp({ userId, userEmail, amount }) {
  if (!amount || amount < 10) throw new Error('Minimum top-up is $10');

  const { data, error } = await supabase.functions.invoke('create-top-up-session', {
    body: { userId, userEmail, amount: parseFloat(amount) },
  });

  if (error) throw await edgeFunctionError(error, 'Failed to create top-up session');
  if (data?.error) throw new Error(data.error);
  if (!data?.url) throw new Error('No checkout URL returned');

  window.location.href = data.url;
}

export async function getBrandPaymentSummary(brandId) {
  const [{ data: orders, error }, { data: profile }] = await Promise.all([
    supabase.from('orders').select('amount, escrow_status, created_at').eq('brand_id', brandId),
    supabase.from('brand_profiles').select('wallet_balance').eq('id', brandId).single(),
  ]);
  if (error) throw error;

  const safeOrders = orders ?? [];
  const total = safeOrders.filter(o => o.escrow_status === 'released').reduce((s, o) => s + o.amount, 0);
  const inEscrow = safeOrders.filter(o => o.escrow_status === 'held').reduce((s, o) => s + o.amount, 0);

  return { total, inEscrow, orderCount: safeOrders.length, walletBalance: profile?.wallet_balance ?? 0 };
}

export async function getStripePrices() {
  const { data, error } = await supabase.from('stripe_prices').select('*');
  if (error) throw error;
  return data ?? [];
}

export async function getPriceId(role, plan, billing) {
  const { data } = await supabase
    .from('stripe_prices')
    .select('price_id')
    .eq('role', role)
    .eq('plan', plan)
    .eq('billing', billing)
    .single();
  return data?.price_id ?? null;
}

export function getFeeRate(plan) {
  const rates = { free: 0.20, mini_creator: 0.18, mini_brand: 0.15, max_creator: 0.15, max_brand: 0.10 };
  return rates[plan] ?? 0.20;
}

export function getCreatorFeeRate(plan) {
  return { free: 0.20, mini: 0.18, max: 0.15 }[plan] ?? 0.20;
}

export function getBrandFeeRate(plan) {
  return { free: 0.20, mini: 0.15, max: 0.10 }[plan] ?? 0.20;
}

export async function fundHire(request) {
  const {data,error} = await supabase.functions.invoke('fund-hire',{body:request});
  if (error) {
    let reason;
    try { reason = (await error.context?.json())?.error; } catch { /* transport failure */ }
    throw new Error(typeof reason === 'string' ? reason : 'We couldn’t confirm funding. Check Orders before trying again.');
  }
  if (!data?.orderId) throw new Error('Check Orders to confirm whether your proposal went through.');
  return data.orderId;
}
