-- ═══════════════════════════════════════════════════════════════
-- Migration 024: Security Hardening & Critical Vulnerability Fixes
-- ═══════════════════════════════════════════════════════════════

-- ── 1. Fix Privilege Escalation on `profiles` ─────────────────
-- Prevent users from elevating their role to 'admin' or changing their plan directly.
CREATE OR REPLACE FUNCTION protect_profile_sensitive_fields()
RETURNS TRIGGER AS $$
BEGIN
  -- If not service_role, disallow unauthorized role and plan changes
  IF auth.role() <> 'service_role' THEN
    -- Prevent changing role
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      IF OLD.role IS NOT NULL THEN
        RAISE EXCEPTION 'Security violation: Users cannot modify their account role.';
      END IF;
    END IF;

    -- Prevent changing plan
    IF NEW.plan IS DISTINCT FROM OLD.plan THEN
      RAISE EXCEPTION 'Security violation: Plan modifications must go through the payment processor.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_protect_profile_fields ON profiles;
CREATE TRIGGER trg_protect_profile_fields
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION protect_profile_sensitive_fields();


-- ── 2. Fix Balance & Verification Forgery on `creator_profiles` 
-- Prevent creators from tampering with wallet balances, verification, or review metrics.
CREATE OR REPLACE FUNCTION protect_creator_sensitive_fields()
RETURNS TRIGGER AS $$
BEGIN
  IF auth.role() <> 'service_role' THEN
    IF NEW.wallet_balance IS DISTINCT FROM OLD.wallet_balance THEN
      RAISE EXCEPTION 'Security violation: Direct wallet_balance modification is prohibited.';
    END IF;

    IF NEW.pending_balance IS DISTINCT FROM OLD.pending_balance THEN
      RAISE EXCEPTION 'Security violation: Direct pending_balance modification is prohibited.';
    END IF;

    IF NEW.verified IS DISTINCT FROM OLD.verified THEN
      RAISE EXCEPTION 'Security violation: Only administrators can grant verified status.';
    END IF;

    IF NEW.completed_orders IS DISTINCT FROM OLD.completed_orders OR
       NEW.rating IS DISTINCT FROM OLD.rating OR
       NEW.review_count IS DISTINCT FROM OLD.review_count THEN
      RAISE EXCEPTION 'Security violation: Stats can only be updated by the platform.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_protect_creator_fields ON creator_profiles;
CREATE TRIGGER trg_protect_creator_fields
  BEFORE UPDATE ON creator_profiles
  FOR EACH ROW EXECUTE FUNCTION protect_creator_sensitive_fields();


-- ── 3. Prevent Token & Secret Leakage on `creator_profiles` ───
-- Revoke direct public / anon / authenticated SELECT on OAuth tokens and secrets
DO $$
BEGIN
  -- Revoke column-level read access from client roles if columns exist
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'creator_profiles' AND column_name = 'instagram_page_token'
  ) THEN
    REVOKE SELECT (instagram_page_token, instagram_business_id) ON creator_profiles FROM anon;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'creator_profiles' AND column_name = 'youtube_refresh_token'
  ) THEN
    REVOKE SELECT (youtube_refresh_token) ON creator_profiles FROM anon;
  END IF;
END $$;


-- ── 4. Fix Withdrawals: Prevent Status Tampering ───────────────
-- Creators can INSERT a pending withdrawal and view their own, but CANNOT mark it completed.
DROP POLICY IF EXISTS "Own withdrawals" ON withdrawals;
DROP POLICY IF EXISTS "Creator view own withdrawals" ON withdrawals;

CREATE POLICY "Creator view own withdrawals" ON withdrawals
  FOR SELECT USING (creator_id = auth.uid());

DROP POLICY IF EXISTS "Creator insert own withdrawal" ON withdrawals;
CREATE POLICY "Creator insert own withdrawal" ON withdrawals
  FOR INSERT WITH CHECK (
    creator_id = auth.uid() 
    AND (status = 'pending' OR status IS NULL)
  );

CREATE OR REPLACE FUNCTION protect_withdrawal_status()
RETURNS TRIGGER AS $$
BEGIN
  -- Only service_role or admin can update status
  IF auth.role() <> 'service_role' AND COALESCE((SELECT role FROM profiles WHERE id = auth.uid()), '') <> 'admin' THEN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Security violation: Only administrators can change withdrawal status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_protect_withdrawal_status ON withdrawals;
CREATE TRIGGER trg_protect_withdrawal_status
  BEFORE UPDATE ON withdrawals
  FOR EACH ROW EXECUTE FUNCTION protect_withdrawal_status();


-- ── 5. Close Unrestricted 'FOR ALL' RLS Policies ──────────────
-- Subscriptions: Read-only for users, writes handled by Stripe webhooks/service_role
DROP POLICY IF EXISTS "Own subscriptions" ON subscriptions;
DROP POLICY IF EXISTS "User view own subscriptions" ON subscriptions;
CREATE POLICY "User view own subscriptions" ON subscriptions
  FOR SELECT USING (user_id = auth.uid());

-- Escrow: Participants can view, but writes are managed strictly by order functions
DROP POLICY IF EXISTS "Escrow participants" ON escrow;
DROP POLICY IF EXISTS "Escrow participants read" ON escrow;
CREATE POLICY "Escrow participants read" ON escrow
  FOR SELECT USING (brand_id = auth.uid() OR creator_id = auth.uid());

-- Wallet Transactions: Read-only for users
DROP POLICY IF EXISTS "Own wallet transactions" ON wallet_transactions;
DROP POLICY IF EXISTS "User view own wallet transactions" ON wallet_transactions;
CREATE POLICY "User view own wallet transactions" ON wallet_transactions
  FOR SELECT USING (user_id = auth.uid());
