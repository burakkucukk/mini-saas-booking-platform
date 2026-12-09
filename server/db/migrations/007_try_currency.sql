-- Single platform currency: invoices default to TRY (subscription prices are in Turkish lira).
ALTER TABLE invoices ALTER COLUMN currency SET DEFAULT 'TRY';
