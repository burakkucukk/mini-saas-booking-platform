-- Freeze the service price at booking time so later price changes never alter past appointments or reports.
ALTER TABLE appointments ADD COLUMN price_snapshot NUMERIC(10, 2);

UPDATE appointments a
SET price_snapshot = s.price
FROM services s
WHERE s.id = a.service_id;

ALTER TABLE appointments ALTER COLUMN price_snapshot SET NOT NULL;
ALTER TABLE appointments ADD CONSTRAINT chk_appointment_price CHECK (price_snapshot >= 0);
