-- Phase 9: subscription plans, business suspension and the platform super admin role.

ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('owner', 'customer', 'super_admin'));

ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS plan   VARCHAR(20) NOT NULL DEFAULT 'free'   CHECK (plan IN ('free', 'pro')),
  ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended'));

CREATE INDEX IF NOT EXISTS idx_businesses_status ON businesses(status);
