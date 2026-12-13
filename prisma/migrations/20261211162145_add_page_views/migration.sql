-- CreateTable
CREATE TABLE "page_views" (
    "id" SERIAL NOT NULL,
    "path" VARCHAR(500) NOT NULL,
    "referrer" TEXT,
    "user_agent" TEXT,
    "ip_hash" VARCHAR(64) NOT NULL,
    "session_id" VARCHAR(64) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "page_views_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_pageviews_path" ON "page_views"("path");
CREATE INDEX "idx_pageviews_created_at" ON "page_views"("created_at");
CREATE INDEX "idx_pageviews_session" ON "page_views"("session_id");
