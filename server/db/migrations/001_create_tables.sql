-- Mini-SaaS schema: 6 tables (must match the project report).

CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'customer')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE businesses (
  id       SERIAL PRIMARY KEY,
  name     VARCHAR(150) NOT NULL,
  slug     VARCHAR(100) NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE
);
CREATE INDEX idx_businesses_owner ON businesses(owner_id);

CREATE TABLE services (
  id           SERIAL PRIMARY KEY,
  business_id  INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  title        VARCHAR(150) NOT NULL,
  duration_min INTEGER NOT NULL CHECK (duration_min > 0),
  price        NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (price >= 0)
);
CREATE INDEX idx_services_business ON services(business_id);

CREATE TABLE working_hours (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0 = Sunday ... 6 = Saturday
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  break_start TIME,
  break_end   TIME,
  CONSTRAINT uq_working_hours_day UNIQUE (business_id, day_of_week),
  CONSTRAINT chk_hours_order CHECK (end_time > start_time),
  CONSTRAINT chk_break_pair CHECK ((break_start IS NULL) = (break_end IS NULL)),
  CONSTRAINT chk_break_range CHECK (
    break_start IS NULL OR (break_end > break_start AND break_start >= start_time AND break_end <= end_time)
  )
);

CREATE TABLE appointments (
  id           SERIAL PRIMARY KEY,
  business_id  INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  service_id   INTEGER NOT NULL REFERENCES services(id),
  client_name  VARCHAR(100) NOT NULL,
  client_phone VARCHAR(30)  NOT NULL,
  start_at     TIMESTAMPTZ NOT NULL,
  end_at       TIMESTAMPTZ NOT NULL,
  status       VARCHAR(20) NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'completed', 'cancelled')),
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_appointment_range CHECK (end_at > start_at)
);
CREATE INDEX idx_appointments_business_start ON appointments(business_id, start_at);
CREATE INDEX idx_appointments_client_phone ON appointments(business_id, client_phone);

-- No FK between financial_records and appointments: records are entered manually (per report).
CREATE TABLE financial_records (
  id          SERIAL PRIMARY KEY,
  business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  type        VARCHAR(10) NOT NULL CHECK (type IN ('income', 'expense')),
  amount      NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  description VARCHAR(255) NOT NULL,
  record_date DATE NOT NULL DEFAULT CURRENT_DATE
);
CREATE INDEX idx_financial_business_date ON financial_records(business_id, record_date);
