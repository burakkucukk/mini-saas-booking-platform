-- Phase 10: real invoice history for the simulated Pro checkout (card brand + last 4 digits only, never the full number).

CREATE TABLE IF NOT EXISTS invoices (
  id             SERIAL PRIMARY KEY,
  business_id    INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  invoice_number VARCHAR(40) UNIQUE NOT NULL,
  plan           VARCHAR(20) NOT NULL,
  description    VARCHAR(160) NOT NULL,
  amount_cents   INT NOT NULL CHECK (amount_cents >= 0),
  currency       VARCHAR(10) NOT NULL DEFAULT 'USD',
  card_brand     VARCHAR(20),
  card_last4     VARCHAR(4),
  status         VARCHAR(20) NOT NULL DEFAULT 'paid',
  paid_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_business_paid_at ON invoices(business_id, paid_at DESC);
