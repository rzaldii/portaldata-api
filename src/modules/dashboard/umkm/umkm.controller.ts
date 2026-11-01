import { type Request, type Response } from 'express';
import { z } from 'zod';
import {
  getUmkmProducts,
  getUmkmStores,
  getUmkmSourceStatus,
  getUmkmSourceStatusAdmin,
  getPendingStores,
  getPendingProducts,
  verifyStore,
  rejectStore,
  verifyProduct,
  rejectProduct,
  getReviewStats,
  getScraperMetrics,
  checkSelectorHealth,
} from './umkm.service';
import { ingestFromCSV } from './ingestion';
import { sendSuccess, sendError } from '../../../utils/response';
import { UMKM_SORTS } from './umkm.types';
import type { UmkmProductQuery, UmkmStoreQuery, UmkmSourceStatus } from './umkm.types';

const catalogQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
  marketplace: z.enum(['semua', 'tokopedia', 'shopee']).optional(),
  sort: z.enum(UMKM_SORTS).default('rating_desc'),
  kabupaten: z.string().trim().min(1).max(150).optional(),
  kecamatan: z.string().trim().min(1).max(150).optional(),
  category: z.string().trim().min(1).max(150).optional(),
  umkmStatus: z.enum(['candidate', 'verified', 'needs_review']).optional(),
}).strict();

const pendingQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce.number().int().min(1).max(100).default(20),
}).strict();

const verifyRejectSchema = z.object({
  verifiedBy: z.string().min(1).max(100),
  notes: z.string().max(500).optional(),
});

const rejectSchema = z.object({
  rejectedBy: z.string().min(1).max(100),
  reason: z.string().min(1).max(500),
});

function parseCatalogQuery(value: unknown): UmkmProductQuery & UmkmStoreQuery {
  return catalogQuerySchema.parse(value);
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/products
 * Returns paginated list of UMKM products with filters.
 */
export async function listProducts(req: Request, res: Response): Promise<void> {
  const query: UmkmProductQuery = parseCatalogQuery(req.query);
  const result = await getUmkmProducts(query);
  sendSuccess(res, result.data, result.meta);
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/stores
 * Returns paginated list of UMKM stores with filters.
 */
export async function listStores(req: Request, res: Response): Promise<void> {
  const query: UmkmStoreQuery = parseCatalogQuery(req.query);
  const result = await getUmkmStores(query);
  sendSuccess(res, result.data, result.meta);
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/source-status
 * Public freshness metadata for the Shopee catalog. Does not expose run errors.
 */
export async function getShopeeSourceStatus(_req: Request, res: Response): Promise<void> {
  const result = await getUmkmSourceStatus('shopee');
  sendSuccess<UmkmSourceStatus>(res, result);
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/source-status/admin
 * Enhanced source status with ingestion run details for admin dashboard.
 */
export async function getShopeeSourceStatusAdmin(_req: Request, res: Response): Promise<void> {
  const result = await getUmkmSourceStatusAdmin('shopee');
  sendSuccess(res, result);
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/pending/stores
 * Get candidate (pending review) stores.
 */
export async function listPendingStores(req: Request, res: Response): Promise<void> {
  const { page, perPage } = pendingQuerySchema.parse(req.query);
  const result = await getPendingStores(page, perPage);
  sendSuccess(res, result.data, result.meta);
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/pending/products
 * Get candidate (pending review) products.
 */
export async function listPendingProducts(req: Request, res: Response): Promise<void> {
  const { page, perPage } = pendingQuerySchema.parse(req.query);
  const result = await getPendingProducts(page, perPage);
  sendSuccess(res, result.data, result.meta);
}

/**
 * POST /api/v1/dashboard/katalog-produk-umkm/stores/:id/verify
 * Verify a store (candidate → verified).
 */
export async function verifyStoreEndpoint(req: Request, res: Response): Promise<void> {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    sendError(res, 'Invalid store ID', 400);
    return;
  }
  const { verifiedBy, notes } = verifyRejectSchema.parse(req.body);
  const store = await verifyStore(id, verifiedBy, notes);
  if (!store) {
    sendError(res, 'Store not found or not in candidate status', 404);
    return;
  }
  sendSuccess(res, store);
}

/**
 * POST /api/v1/dashboard/katalog-produk-umkm/stores/:id/reject
 * Reject a store (candidate → rejected).
 */
export async function rejectStoreEndpoint(req: Request, res: Response): Promise<void> {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    sendError(res, 'Invalid store ID', 400);
    return;
  }
  const { rejectedBy, reason } = rejectSchema.parse(req.body);
  const store = await rejectStore(id, rejectedBy, reason);
  if (!store) {
    sendError(res, 'Store not found or not in candidate status', 404);
    return;
  }
  sendSuccess(res, store);
}

/**
 * POST /api/v1/dashboard/katalog-produk-umkm/products/:id/verify
 * Verify a product (candidate → verified).
 */
export async function verifyProductEndpoint(req: Request, res: Response): Promise<void> {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    sendError(res, 'Invalid product ID', 400);
    return;
  }
  const { verifiedBy, notes } = verifyRejectSchema.parse(req.body);
  const product = await verifyProduct(id, verifiedBy, notes);
  if (!product) {
    sendError(res, 'Product not found or not in candidate status', 404);
    return;
  }
  sendSuccess(res, product);
}

/**
 * POST /api/v1/dashboard/katalog-produk-umkm/products/:id/reject
 * Reject a product (candidate → rejected).
 */
export async function rejectProductEndpoint(req: Request, res: Response): Promise<void> {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) {
    sendError(res, 'Invalid product ID', 400);
    return;
  }
  const { rejectedBy, reason } = rejectSchema.parse(req.body);
  const product = await rejectProduct(id, rejectedBy, reason);
  if (!product) {
    sendError(res, 'Product not found or not in candidate status', 404);
    return;
  }
  sendSuccess(res, product);
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/review-stats
 * Get review statistics (counts by status).
 */
export async function getReviewStatsEndpoint(_req: Request, res: Response): Promise<void> {
  const stats = await getReviewStats();
  sendSuccess(res, stats);
}

/**
 * POST /api/v1/dashboard/katalog-produk-umkm/ingest
 * Manual CSV ingestion for UMKM data (stores and products).
 * Expects CSV file upload or CSV text in body.
 * CSV columns for stores: store_name, store_url, image_url, rating, sold_count, location_text, kabupaten, kecamatan, business_category, marketplace, source_store_id
 * CSV columns for products: product_name, product_url, image_url, price, rating, sold_count, location, kabupaten, kecamatan, business_category, store_source_id, marketplace, source_product_id
 */
export async function ingestCsvEndpoint(req: Request, res: Response): Promise<void> {
  const csvText = req.body?.csv;
  const file = req.file;

  let csvData: string;

  if (csvText) {
    csvData = csvText;
  } else if (file && file.buffer) {
    csvData = file.buffer.toString('utf-8');
  } else {
    sendError(res, 'CSV data required (either "csv" field in JSON body or file upload)', 400);
    return;
  }

  try {
    const run = await ingestFromCSV(csvData, 'manual');
    sendSuccess(res, run);
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    sendError(res, `CSV ingestion failed: ${err.message}`, 500);
  }
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/scraper/metrics
 * Get scraper metrics and health status.
 */
export async function getScraperMetricsEndpoint(_req: Request, res: Response): Promise<void> {
  try {
    const metrics = await getScraperMetrics();
    sendSuccess(res, metrics);
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    sendError(res, `Failed to get scraper metrics: ${err.message}`, 500);
  }
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/scraper/selector-health
 * Check selector health by attempting a test scrape.
 */
export async function getSelectorHealthEndpoint(_req: Request, res: Response): Promise<void> {
  try {
    const health = await checkSelectorHealth();
    sendSuccess(res, health);
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    sendError(res, `Failed to check selector health: ${err.message}`, 500);
  }
}
