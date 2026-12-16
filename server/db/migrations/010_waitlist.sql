-- Opt-in waitlist (15th table): a customer asks to be told when a slot opens on a fully booked day.
-- notifications.type is a free VARCHAR (no CHECK), so 'waitlist_slot_opened' needs no change there.
-- Idempotent on purpose: safe to re-run under AUTO_INIT_DB on Render / NeonDB.
CREATE TABLE IF NOT EXISTS waitlist_entries (
  id SERIAL PRIMARY KEY,
  business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  customer_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_id INT NOT NULL REFERENCES services(id) ON DELETE CASCADE,
  staff_id INT REFERENCES staff(id) ON DELETE SET NULL, -- NULL = "Any Available"
  target_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'notified', 'cancelled')),
  notified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- At most one active entry per customer / business / service / day.
CREATE UNIQUE INDEX IF NOT EXISTS uq_waitlist_active
  ON waitlist_entries (business_id, customer_id, service_id, target_date)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_waitlist_business_date ON waitlist_entries (business_id, target_date, status);
CREATE INDEX IF NOT EXISTS idx_waitlist_customer ON waitlist_entries (customer_id, status);
