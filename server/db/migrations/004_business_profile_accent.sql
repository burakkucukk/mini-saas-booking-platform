-- Brand accent colour used on the public booking page and in the live preview.
ALTER TABLE businesses
  ADD COLUMN accent_color VARCHAR(20) NOT NULL DEFAULT '#4f46e5',
  ADD CONSTRAINT chk_business_accent_color CHECK (accent_color ~ '^#[0-9a-fA-F]{6}$');
