-- ═══════════════════════════════════════════════════════════════
-- Creator balance movements
-- Replaces `supabase.raw(...)` call sites in src/lib/payments.js — that helper
-- only exists in supabase-js v1, so on v2 every call threw
-- "supabase.raw is not a function" mid-flow (after rows were already written).
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Debit a creator wallet (withdrawal) ────────────────────
-- Locks the row and re-checks the balance so a double submit or a stale
-- client-side balance can never push the wallet negative.
CREATE OR REPLACE FUNCTION debit_creator_wallet(
  p_creator_id UUID,
  p_amount     NUMERIC
) RETURNS NUMERIC AS $$
DECLARE
  v_balance NUMERIC;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Withdrawal amount must be positive (got %)', p_amount;
  END IF;

  -- Only the wallet owner (or a service-role caller, e.g. an Edge Function)
  -- may debit it. auth.uid() is NULL for both anon and service_role, so
  -- auth.role() is what distinguishes them.
  IF auth.role() <> 'service_role' AND auth.uid() IS DISTINCT FROM p_creator_id THEN
    RAISE EXCEPTION 'Not allowed to debit another account''s wallet';
  END IF;

  SELECT wallet_balance INTO v_balance
    FROM creator_profiles
   WHERE id = p_creator_id
     FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Creator profile % not found', p_creator_id;
  END IF;

  IF v_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient wallet balance: % available, % requested', v_balance, p_amount;
  END IF;

  UPDATE creator_profiles
     SET wallet_balance = wallet_balance - p_amount
   WHERE id = p_creator_id;

  RETURN v_balance - p_amount;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── 2. Credit pending balance when escrow is opened ───────────
-- A brand session creates the escrow row but cannot write to the creator's
-- profile under RLS ("Own creator profile write" = auth.uid() = id), so the
-- credit has to happen server-side.
CREATE OR REPLACE FUNCTION credit_pending_on_escrow()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'held' THEN
    UPDATE creator_profiles
       SET pending_balance = pending_balance + NEW.amount
     WHERE id = NEW.creator_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS escrow_pending_credit ON escrow;
CREATE TRIGGER escrow_pending_credit
  AFTER INSERT ON escrow
  FOR EACH ROW EXECUTE FUNCTION credit_pending_on_escrow();

-- Backfill: credit pending for escrows still held but never counted
-- (the broken client-side update silently affected 0 rows).
UPDATE creator_profiles cp
   SET pending_balance = cp.pending_balance + held.total
  FROM (
    SELECT creator_id, SUM(amount) AS total
      FROM escrow
     WHERE status = 'held'
     GROUP BY creator_id
  ) held
 WHERE cp.id = held.creator_id;
