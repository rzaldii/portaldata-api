-- CreateTable
CREATE TABLE "umkm_stores" (
    "id" SERIAL NOT NULL,
    "store_url" VARCHAR(500) NOT NULL,
    "image_url" TEXT,
    "store_name" VARCHAR(255) NOT NULL,
    "rating" DECIMAL(4,2) DEFAULT 0.0,
    "sold_count" BIGINT DEFAULT 0,
    "marketplace" VARCHAR(50) DEFAULT 'Tokopedia',
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "umkm_stores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "publications" (
    "id" SERIAL NOT NULL,
    "file_name" VARCHAR(500) NOT NULL,
    "file_url" VARCHAR(1000) NOT NULL,
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "publications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "umkm_products" (
    "id" SERIAL NOT NULL,
    "product_url" VARCHAR(500) NOT NULL,
    "image_url" TEXT,
    "product_name" VARCHAR(500) NOT NULL,
    "price" BIGINT DEFAULT 0,
    "rating" DECIMAL(4,2) DEFAULT 0.0,
    "sold_count" BIGINT DEFAULT 0,
    "location" VARCHAR(255),
    "store_name" VARCHAR(255),
    "marketplace" VARCHAR(50) DEFAULT 'Tokopedia',
    "created_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "umkm_products_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "umkm_stores_store_url_key" ON "umkm_stores"("store_url");

-- CreateIndex
CREATE INDEX "idx_umkm_stores_name" ON "umkm_stores"("store_name");

-- CreateIndex
CREATE INDEX "idx_umkm_stores_rating" ON "umkm_stores"("rating");

-- CreateIndex
CREATE UNIQUE INDEX "publications_file_url_key" ON "publications"("file_url");

-- CreateIndex
CREATE INDEX "idx_publications_name" ON "publications"("file_name");

-- CreateIndex
CREATE UNIQUE INDEX "umkm_products_product_url_key" ON "umkm_products"("product_url");

-- CreateIndex
CREATE INDEX "idx_umkm_products_name" ON "umkm_products"("product_name");

-- CreateIndex
CREATE INDEX "idx_umkm_products_store" ON "umkm_products"("store_name");

-- CreateIndex
CREATE INDEX "idx_umkm_products_price" ON "umkm_products"("price");

-- CreateIndex
CREATE INDEX "idx_umkm_products_rating" ON "umkm_products"("rating");
