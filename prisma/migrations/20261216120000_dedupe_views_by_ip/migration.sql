-- Align local schemas created with db push to the snake_case columns in the existing migration history.
BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'page_views' AND column_name = 'userAgent')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'page_views' AND column_name = 'user_agent') THEN
    ALTER TABLE "page_views" RENAME COLUMN "userAgent" TO "user_agent";
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'page_views' AND column_name = 'ipHash')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'page_views' AND column_name = 'ip_hash') THEN
    ALTER TABLE "page_views" RENAME COLUMN "ipHash" TO "ip_hash";
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'page_views' AND column_name = 'sessionId')
     AND NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'page_views' AND column_name = 'session_id') THEN
    ALTER TABLE "page_views" RENAME COLUMN "sessionId" TO "session_id";
  END IF;
END $$;

-- Keep the first recorded visit for each IP and route before enforcing uniqueness.
WITH ranked_page_views AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "ip_hash", "path"
    ORDER BY "created_at" ASC, "id" ASC
  ) AS row_number
  FROM "page_views"
)
DELETE FROM "page_views" AS page_view
USING ranked_page_views
WHERE page_view."id" = ranked_page_views."id"
  AND ranked_page_views.row_number > 1;

CREATE UNIQUE INDEX "uq_page_views_ip_hash_path" ON "page_views"("ip_hash", "path");

CREATE TABLE "infographic_views" (
  "id" SERIAL NOT NULL,
  "infographic_id" INTEGER NOT NULL,
  "ip_hash" VARCHAR(64) NOT NULL,
  "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "infographic_views_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "infographic_views_infographic_id_fkey"
    FOREIGN KEY ("infographic_id") REFERENCES "infographics"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "uq_infographic_views_infographic_ip"
  ON "infographic_views"("infographic_id", "ip_hash");
CREATE INDEX "idx_infographic_views_ip_hash" ON "infographic_views"("ip_hash");

COMMIT;
