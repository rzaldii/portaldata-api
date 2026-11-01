-- Extend the existing marketplace catalog without deleting or rewriting rows.
-- Apply once after the original umkm_stores and umkm_products tables exist.

ALTER TABLE umkm_stores
  ADD COLUMN IF NOT EXISTS source_store_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS location_text VARCHAR(500),
  ADD COLUMN IF NOT EXISTS kabupaten VARCHAR(150),
  ADD COLUMN IF NOT EXISTS kecamatan VARCHAR(150),
  ADD COLUMN IF NOT EXISTS business_category VARCHAR(150),
  ADD COLUMN IF NOT EXISTS umkm_status VARCHAR(30) NOT NULL DEFAULT 'needs_review',
  ADD COLUMN IF NOT EXISTS verification_method VARCHAR(100),
  ADD COLUMN IF NOT EXISTS verified_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS verification_source VARCHAR(500),
  ADD COLUMN IF NOT EXISTS permission_ref VARCHAR(500),
  ADD COLUMN IF NOT EXISTS source_first_seen_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS source_last_seen_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE umkm_products
  ADD COLUMN IF NOT EXISTS store_id INTEGER,
  ADD COLUMN IF NOT EXISTS source_product_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS business_category VARCHAR(150),
  ADD COLUMN IF NOT EXISTS source_first_seen_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS source_last_seen_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS last_checked_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS permission_ref VARCHAR(500),
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'umkm_stores_status_check'
      AND conrelid = 'umkm_stores'::regclass
  ) THEN
    ALTER TABLE umkm_stores
      ADD CONSTRAINT umkm_stores_status_check
      CHECK (umkm_status IN ('candidate', 'verified', 'rejected', 'needs_review'));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'umkm_products_store_id_fkey'
      AND conrelid = 'umkm_products'::regclass
  ) THEN
    ALTER TABLE umkm_products
      ADD CONSTRAINT umkm_products_store_id_fkey
      FOREIGN KEY (store_id) REFERENCES umkm_stores(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_umkm_stores_marketplace_status
  ON umkm_stores (marketplace, umkm_status);
CREATE INDEX IF NOT EXISTS idx_umkm_stores_kabupaten_kecamatan
  ON umkm_stores (kabupaten, kecamatan);
CREATE INDEX IF NOT EXISTS idx_umkm_stores_category
  ON umkm_stores (business_category);
CREATE INDEX IF NOT EXISTS idx_umkm_products_store_id
  ON umkm_products (store_id);
CREATE INDEX IF NOT EXISTS idx_umkm_products_category
  ON umkm_products (business_category);

CREATE TABLE IF NOT EXISTS umkm_ingestion_runs (
  id BIGSERIAL PRIMARY KEY,
  source VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL CHECK (status IN ('running', 'succeeded', 'partial', 'failed', 'cancelled')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ,
  records_scanned INTEGER NOT NULL DEFAULT 0 CHECK (records_scanned >= 0),
  records_inserted INTEGER NOT NULL DEFAULT 0 CHECK (records_inserted >= 0),
  records_updated INTEGER NOT NULL DEFAULT 0 CHECK (records_updated >= 0),
  records_skipped INTEGER NOT NULL DEFAULT 0 CHECK (records_skipped >= 0),
  records_failed INTEGER NOT NULL DEFAULT 0 CHECK (records_failed >= 0),
  mapper_version VARCHAR(50),
  error_code VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_umkm_ingestion_runs_source_started
  ON umkm_ingestion_runs (source, started_at DESC);
