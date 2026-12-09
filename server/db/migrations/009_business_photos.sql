-- Multi-photo business gallery (14th table). businesses.cover_image_url stays and mirrors the first photo.
CREATE TABLE business_photos (
  id SERIAL PRIMARY KEY,
  business_id INT NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_business_photos_order ON business_photos (business_id, sort_order, id);

-- Existing single covers become the first gallery photo.
INSERT INTO business_photos (business_id, image_url, sort_order)
SELECT id, cover_image_url, 0 FROM businesses WHERE cover_image_url IS NOT NULL;
