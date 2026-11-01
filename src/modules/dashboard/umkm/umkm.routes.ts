import { Router } from 'express';
import multer from 'multer';
import { asyncHandler } from '../../../middleware/asyncHandler';
import {
  getShopeeSourceStatus,
  getShopeeSourceStatusAdmin,
  listProducts,
  listStores,
  listPendingStores,
  listPendingProducts,
  verifyStoreEndpoint,
  rejectStoreEndpoint,
  verifyProductEndpoint,
  rejectProductEndpoint,
  getReviewStatsEndpoint,
  ingestCsvEndpoint,
  getScraperMetricsEndpoint,
  getSelectorHealthEndpoint,
} from './umkm.controller';

const router = Router();

// Multer configuration for CSV file uploads (memory storage)
const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/source-status:
 *   get:
 *     summary: Status kesegaran katalog Shopee
 *     tags: [Dashboard]
 *     description: Metadata kesegaran publik tanpa detail error operasional.
 *     responses:
 *       200:
 *         description: Status sumber Shopee
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/UmkmSourceStatus' }
 */
router.get('/source-status', asyncHandler(getShopeeSourceStatus));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/products:
 *   get:
 *     summary: Daftar produk UMKM
 *     tags: [Dashboard]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Nomor halaman
 *       - in: query
 *         name: perPage
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Jumlah data per halaman (max 100)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Pencarian berdasarkan nama produk atau nama toko
 *       - in: query
 *         name: marketplace
 *         schema:
 *           type: string
 *           enum: [semua, tokopedia, shopee]
 *         description: Filter berdasarkan marketplace
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [rating_desc, rating_asc, sold_desc, sold_asc]
 *           default: rating_desc
 *         description: Urutan data (rating tertinggi/terendah, terjual tertinggi/terendah)
 *       - in: query
 *         name: kabupaten
 *         schema: { type: string, maxLength: 150 }
 *         description: Filter kabupaten lokasi usaha
 *       - in: query
 *         name: kecamatan
 *         schema: { type: string, maxLength: 150 }
 *         description: Filter kecamatan lokasi usaha
 *       - in: query
 *         name: category
 *         schema: { type: string, maxLength: 150 }
 *         description: Kategori usaha
 *       - in: query
 *         name: umkmStatus
 *         schema: { type: string, enum: [candidate, verified, needs_review] }
 *     responses:
 *       200:
 *         description: Daftar produk berhasil diambil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UmkmProduct'
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       500:
 *         description: Error database
 */
router.get('/products', asyncHandler(listProducts));

/*
 // @swagger disabled
 * /api/v1/dashboard/katalog-produk-umkm/stores:
 *   get:
 *     summary: Daftar toko UMKM
 *     tags: [Dashboard]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *         description: Nomor halaman
 *       - in: query
 *         name: perPage
 *         schema:
 *           type: integer
 *           default: 20
 *         description: Jumlah data per halaman (max 100)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Pencarian berdasarkan nama toko
 *       - in: query
 *         name: marketplace
 *         schema:
 *           type: string
 *           enum: [semua, tokopedia, shopee]
 *         description: Filter berdasarkan marketplace
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [rating_desc, rating_asc, sold_desc, sold_asc]
 *           default: rating_desc
 *         description: Urutan data (rating tertinggi/terendah, terjual tertinggi/terendah)
 *       - in: query
 *         name: kabupaten
 *         schema: { type: string, maxLength: 150 }
 *         description: Filter kabupaten lokasi usaha
 *       - in: query
 *         name: kecamatan
 *         schema: { type: string, maxLength: 150 }
 *         description: Filter kecamatan lokasi usaha
 *       - in: query
 *         name: category
 *         schema: { type: string, maxLength: 150 }
 *         description: Kategori usaha
 *       - in: query
 *         name: umkmStatus
 *         schema: { type: string, enum: [candidate, verified, needs_review] }
 *         description: Status review UMKM
 *     responses:
 *       200:
 *         description: Daftar toko berhasil diambil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/UmkmStore'
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       500:
 *         description: Error database
 */
router.get('/stores', asyncHandler(listStores));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/source-status/admin:
 *   get:
 *     summary: Status detail sumber Shopee (admin)
 *     tags: [Dashboard]
 *     description: Detail sinkronisasi lengkap termasuk error untuk admin.
 *     responses:
 *       200:
 *         description: Status sumber Shopee detail
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     source: { type: string }
 *                     status: { type: string }
 *                     lastRunAt: { type: string, nullable: true }
 *                     lastCompletedAt: { type: string, nullable: true }
 *                     dataAsOf: { type: string, nullable: true }
 *                     last_sync: { type: string, nullable: true }
 *                     stores_synced: { type: integer }
 *                     products_synced: { type: integer }
 *                     errors: { type: string, nullable: true }
 */
router.get('/source-status/admin', asyncHandler(getShopeeSourceStatusAdmin));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/pending/stores:
 *   get:
 *     summary: Daftar toko menunggu review
 *     tags: [Dashboard]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: perPage
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200:
 *         description: Daftar toko candidate
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/UmkmStore' }
 *                 meta: { $ref: '#/components/schemas/PaginationMeta' }
 */
router.get('/pending/stores', asyncHandler(listPendingStores));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/pending/products:
 *   get:
 *     summary: Daftar produk menunggu review
 *     tags: [Dashboard]
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: perPage
 *         schema: { type: integer, default: 20 }
 *     responses:
 *       200:
 *         description: Daftar produk candidate
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: array
 *                   items: { $ref: '#/components/schemas/UmkmProduct' }
 *                 meta: { $ref: '#/components/schemas/PaginationMeta' }
 */
router.get('/pending/products', asyncHandler(listPendingProducts));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/stores/{id}/verify:
 *   post:
 *     summary: Verifikasi toko (candidate → verified)
 *     tags: [Dashboard]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [verifiedBy]
 *             properties:
 *               verifiedBy: { type: string, maxLength: 100 }
 *               notes: { type: string, maxLength: 500 }
 *     responses:
 *       200:
 *         description: Toko diverifikasi
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/UmkmStore' }
 *       404: { description: Toko tidak ditemukan atau bukan candidate }
 */
router.post('/stores/:id/verify', asyncHandler(verifyStoreEndpoint));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/stores/{id}/reject:
 *   post:
 *     summary: Tolak toko (candidate → rejected)
 *     tags: [Dashboard]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rejectedBy, reason]
 *             properties:
 *               rejectedBy: { type: string, maxLength: 100 }
 *               reason: { type: string, maxLength: 500 }
 *     responses:
 *       200:
 *         description: Toko ditolak
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/UmkmStore' }
 *       404: { description: Toko tidak ditemukan atau bukan candidate }
 */
router.post('/stores/:id/reject', asyncHandler(rejectStoreEndpoint));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/products/{id}/verify:
 *   post:
 *     summary: Verifikasi produk (candidate → verified)
 *     tags: [Dashboard]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [verifiedBy]
 *             properties:
 *               verifiedBy: { type: string, maxLength: 100 }
 *               notes: { type: string, maxLength: 500 }
 *     responses:
 *       200:
 *         description: Produk diverifikasi
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/UmkmProduct' }
 *       404: { description: Produk tidak ditemukan atau bukan candidate }
 */
router.post('/products/:id/verify', asyncHandler(verifyProductEndpoint));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/products/{id}/reject:
 *   post:
 *     summary: Tolak produk (candidate → rejected)
 *     tags: [Dashboard]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: integer }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [rejectedBy, reason]
 *             properties:
 *               rejectedBy: { type: string, maxLength: 100 }
 *               reason: { type: string, maxLength: 500 }
 *     responses:
 *       200:
 *         description: Produk ditolak
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/UmkmProduct' }
 *       404: { description: Produk tidak ditemukan atau bukan candidate }
 */
router.post('/products/:id/reject', asyncHandler(rejectProductEndpoint));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/review-stats:
 *   get:
 *     summary: Statistik review (jumlah per status)
 *     tags: [Dashboard]
 *     responses:
 *       200:
 *         description: Statistik review
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     stores:
 *                       type: object
 *                       properties:
 *                         candidate: { type: integer }
 *                         verified: { type: integer }
 *                         rejected: { type: integer }
 *                         needs_review: { type: integer }
 *                     products:
 *                       type: object
 *                       properties:
 *                         candidate: { type: integer }
 *                         verified: { type: integer }
 *                         rejected: { type: integer }
 *                         needs_review: { type: integer }
 */
router.get('/review-stats', asyncHandler(getReviewStatsEndpoint));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/ingest:
 *   post:
 *     summary: Manual CSV ingestion for UMKM data
 *     tags: [Dashboard]
 *     description: Upload CSV file or provide CSV text to ingest UMKM stores and products.
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: CSV file to upload
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               csv:
 *                 type: string
 *                 description: CSV text content
 *     responses:
 *       200:
 *         description: Ingestion run result
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/UmkmIngestionRun' }
 *       400:
 *         description: CSV data required
 *       500:
 *         description: Ingestion failed
 */
// Multer middleware for single file upload (field name: 'file')
const uploadCsv = upload.single('file');

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/ingest:
 *   post:
 *     summary: Manual CSV ingestion for UMKM data
 *     tags: [Dashboard]
 *     description: Upload CSV file or provide CSV text to ingest UMKM stores and products.
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *                 description: CSV file to upload
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               csv:
 *                 type: string
 *                 description: CSV text content
 *     responses:
 *       200:
 *         description: Ingestion run result
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data: { $ref: '#/components/schemas/UmkmIngestionRun' }
 *       400:
 *         description: CSV data required
 *       500:
 *         description: Ingestion failed
 */
router.post('/ingest', uploadCsv, asyncHandler(ingestCsvEndpoint));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/scraper/metrics:
 *   get:
 *     summary: Get scraper metrics and health status
 *     tags: [Dashboard]
 *     description: Returns metrics about Shopee scraper runs including success/failure counts, sync stats, and average duration.
 *     responses:
 *       200:
 *         description: Scraper metrics
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     source: { type: string }
 *                     status: { type: string }
 *                     last_run: { type: string, format: 'date-time', nullable: true }
 *                     last_successful_run: { type: string, format: 'date-time', nullable: true }
 *                     total_runs: { type: integer }
 *                     successful_runs: { type: integer }
 *                     failed_runs: { type: integer }
 *                     total_stores_synced: { type: integer }
 *                     total_products_synced: { type: integer }
 *                     avg_duration_ms: { type: number }
 *                     selector_health:
 *                       type: object
 *                       properties:
 *                         search_items_found: { type: integer }
 *                         shop_pages_scraped: { type: integer }
 *                         product_pages_scraped: { type: integer }
 *                         last_selector_error: { type: string, nullable: true }
 *       500:
 *         description: Failed to get metrics
 */
router.get('/scraper/metrics', asyncHandler(getScraperMetricsEndpoint));

/**
 * @swagger
 * /api/v1/dashboard/katalog-produk-umkm/scraper/selector-health:
 *   get:
 *     summary: Check scraper selector health
 *     tags: [Dashboard]
 *     description: Performs a test scrape to verify selectors are working correctly. Returns whether search page is accessible, item container is found, and how many item cards are detected.
 *     responses:
 *       200:
 *         description: Selector health check result
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean }
 *                 data:
 *                   type: object
 *                   properties:
 *                     healthy: { type: boolean }
 *                     search_page_accessible: { type: boolean }
 *                     item_container_found: { type: boolean }
 *                     item_cards_found: { type: integer }
 *                     errors: { type: array, items: { type: string } }
 *       500:
 *         description: Selector health check failed
 */
router.get('/scraper/selector-health', asyncHandler(getSelectorHealthEndpoint));

export default router;
