-- v2 expansion: multi-staff, days off, discovery profile fields, and tables prepared for later phases.

-- ---------- users: Google sign-in for customers ----------
ALTER TABLE users
  ADD COLUMN google_id  VARCHAR(255) UNIQUE,
  ADD COLUMN avatar_url TEXT;
ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
ALTER TABLE users ADD CONSTRAINT chk_user_credential CHECK (password_hash IS NOT NULL OR google_id IS NOT NULL);

-- ---------- businesses: public profile ----------
ALTER TABLE businesses
  ADD COLUMN category        VARCHAR(50) NOT NULL DEFAULT 'other',
  ADD COLUMN address         TEXT,
  ADD COLUMN phone           VARCHAR(30),
  ADD COLUMN bio             TEXT,
  ADD COLUMN cover_image_url TEXT,
  ADD COLUMN latitude        DOUBLE PRECISION,
  ADD COLUMN longitude       DOUBLE PRECISION,
  ADD CONSTRAINT chk_business_latitude  CHECK (latitude  IS NULL OR latitude  BETWEEN -90 AND 90),
  ADD CONSTRAINT chk_business_longitude CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180);
CREATE INDEX idx_businesses_category ON businesses(category);

-- ---------- staff ----------
CREATE TABLE staff (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  name        VARCHAR(100) NOT NULL,
  title       VARCHAR(100),
  is_active   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_staff_business ON staff(business_id);

-- ---------- blocked_dates (staff_id NULL = whole business closed) ----------
CREATE TABLE blocked_dates (
  id           SERIAL PRIMARY KEY,
  business_id  INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  staff_id     INTEGER REFERENCES staff(id) ON DELETE CASCADE,
  blocked_date DATE NOT NULL,
  reason       TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX uq_blocked_business_date ON blocked_dates(business_id, blocked_date) WHERE staff_id IS NULL;
CREATE UNIQUE INDEX uq_blocked_staff_date    ON blocked_dates(staff_id, blocked_date)    WHERE staff_id IS NOT NULL;
CREATE INDEX idx_blocked_business_date ON blocked_dates(business_id, blocked_date);

-- ---------- appointments: staff, customer link, owner notes, no_show ----------
-- Existing appointments (if any) are assigned to their business's first staff member.
INSERT INTO staff (business_id, name, title)
SELECT b.id, u.name, 'Owner' FROM businesses b JOIN users u ON u.id = b.owner_id;

ALTER TABLE appointments
  ADD COLUMN staff_id       INTEGER REFERENCES staff(id),
  ADD COLUMN customer_id    INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN business_notes TEXT;

UPDATE appointments a
SET staff_id = (SELECT s.id FROM staff s WHERE s.business_id = a.business_id ORDER BY s.id LIMIT 1);
ALTER TABLE appointments ALTER COLUMN staff_id SET NOT NULL;

ALTER TABLE appointments DROP CONSTRAINT appointments_status_check;
ALTER TABLE appointments
  ADD CONSTRAINT appointments_status_check CHECK (status IN ('confirmed', 'completed', 'cancelled', 'no_show'));

CREATE INDEX idx_appointments_staff_start ON appointments(staff_id, start_at);
CREATE INDEX idx_appointments_customer ON appointments(customer_id);

-- ---------- reviews (used from Phase 7) ----------
CREATE TABLE reviews (
  id                SERIAL PRIMARY KEY,
  business_id       INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  appointment_id    INTEGER NOT NULL UNIQUE REFERENCES appointments(id) ON DELETE CASCADE,
  customer_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating            SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment           TEXT,
  owner_reply       TEXT,
  owner_replied_at  TIMESTAMPTZ,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_reviews_business ON reviews(business_id, created_at DESC);

-- ---------- favorites (used from Phase 7) ----------
CREATE TABLE favorites (
  id          SERIAL PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_favorites_user_business UNIQUE (user_id, business_id)
);

-- ---------- notifications (used from Phase 8) ----------
CREATE TABLE notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       VARCHAR(50) NOT NULL,
  title      VARCHAR(150) NOT NULL,
  message    TEXT NOT NULL,
  link       VARCHAR(255),
  is_read    BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_notifications_user ON notifications(user_id, is_read, created_at DESC);
