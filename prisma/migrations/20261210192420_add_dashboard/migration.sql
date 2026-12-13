-- CreateTable
CREATE TABLE "dashboards" (
    "id" SERIAL NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "description" TEXT,
    "image_path" TEXT,
    "url" VARCHAR(500),
    "is_webview" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dashboards_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_dashboard_status" ON "dashboards"("is_active");

-- CreateIndex
CREATE INDEX "idx_dashboard_webview" ON "dashboards"("is_webview");
