// ============================================================
// UMKM Ingestion Service
// Orchestrates: scrape → normalize → upsert → checkpoint
// Pattern inspired by dataset.service.ts:syncDatasetsFromKamasuta
// ============================================================

import { getDbPool } from '../../../../config/database';
import { cache, CacheTTL } from '../../../../config/cache';
import { ShopeeScraper, getShopeeScraper, closeShopeeScraper } from '../../../../modules/shopee';
import {
  ShopeeSearchQuery,
  ShopeeSearchItem,
  ShopeeIngestionRun,
  NormalizedShopeeStore,
  NormalizedShopeeProduct,
} from '../../../../modules/shopee/shopee.types';
import {
  mapSearchItemsToStores,
  mapSearchItemsToProducts,
  validateStore,
  validateProduct,
} from '../../../../modules/shopee/shopee.mapper';
import {
  IngestionRun,
  IngestionCheckpoint,
  IngestionStats,
  IngestionConfig,
  DEFAULT_INGESTION_CONFIG,
} from './ingestion.types';
import type { UmkmStore, UmkmProduct } from '../umkm.types';

// ============================================================
// Cache Keys & Constants
// ============================================================

const CACHE_KEY_RUNS = 'umkm:ingestion:runs';
const CACHE_KEY_CHECKPOINT = 'umkm:ingestion:checkpoint:';
const SNAPSHOT_DIR = 'data/umkm-ingestion-cache';

// ============================================================
// Database Operations
// ============================================================

/**
 * Create a new ingestion run record
 */
async function createIngestionRun(run: Omit<IngestionRun, 'id'>): Promise<number> {
  const pool = getDbPool();
  const result = await pool.query<{ id: number }>(
    `INSERT INTO umkm_ingestion_runs
     (source, search_query, status, started_at, finished_at, pages_scraped,
      stores_found, products_found, stores_upserted, products_upserted,
      stores_updated, products_updated, error_message, last_scraped_page, checkpoint_data)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
     RETURNING id`,
    [
      run.source,
      run.search_query ?? null,
      run.status,
      run.started_at,
      run.finished_at,
      run.pages_scraped,
      run.stores_found,
      run.products_found,
      run.stores_upserted,
      run.products_upserted,
      run.stores_updated,
      run.products_updated,
      run.error_message,
      run.last_scraped_page,
      run.checkpoint_data ? JSON.stringify(run.checkpoint_data) : null,
    ]
  );
  return result.rows[0]?.id ?? 0;
}

/**
 * Update an ingestion run record
 */
async function updateIngestionRun(id: number, updates: Partial<IngestionRun>): Promise<void> {
  const pool = getDbPool();
  const fields: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  for (const [key, value] of Object.entries(updates)) {
    if (value !== undefined) {
      const snakeKey = key.replace(/([A-Z])/g, '_$1').toLowerCase();
      fields.push(`${snakeKey} = $${paramIndex}`);
      values.push(key === 'checkpoint_data' && value ? JSON.stringify(value) : value);
      paramIndex++;
    }
  }

  if (fields.length === 0) return;

  values.push(id);
  await pool.query(
    `UPDATE umkm_ingestion_runs SET ${fields.join(', ')} WHERE id = $${paramIndex}`,
    values
  );
}

/**
 * Get latest ingestion run for a source
 */
async function getLatestRun(source: string): Promise<IngestionRun | null> {
  const pool = getDbPool();
  const result = await pool.query<IngestionRun>(
    `SELECT * FROM umkm_ingestion_runs WHERE source = $1 ORDER BY started_at DESC LIMIT 1`,
    [source]
  );
  return result.rows[0] ?? null;
}

/**
 * Get ingestion runs for a source
 */
async function getIngestionRuns(source: string, limit = 10): Promise<IngestionRun[]> {
  const pool = getDbPool();
  const result = await pool.query<IngestionRun>(
    `SELECT * FROM umkm_ingestion_runs WHERE source = $1 ORDER BY started_at DESC LIMIT $2`,
    [source, limit]
  );
  return result.rows;
}

// ============================================================
// Upsert Operations
// ============================================================

/**
 * Upsert stores to database
 */
async function upsertStores(stores: NormalizedShopeeStore[], runId: number): Promise<{ inserted: number; updated: number }> {
  const pool = getDbPool();
  let inserted = 0;
  let updated = 0;

  for (const store of stores) {
    const errors = validateStore(store);
    if (errors.length > 0) {
      console.warn(`[Ingestion] Skipping invalid store ${store.source_store_id}: ${errors.join(', ')}`);
      continue;
    }

    const existing = await pool.query<{ id: number }>(
      `SELECT id FROM umkm_stores WHERE source_store_id = $1`,
      [store.source_store_id]
    );

    if (existing.rows.length > 0) {
      // Update existing
      await pool.query(
        `UPDATE umkm_stores SET
           store_url = $1, image_url = COALESCE($2, image_url),
           store_name = COALESCE(NULLIF($3, ''), store_name),
           rating = CASE WHEN $4 > 0 THEN $4 ELSE rating END,
           sold_count = CASE WHEN $5 > 0 THEN $5 ELSE sold_count END,
           location_text = COALESCE(NULLIF($6, ''), location_text),
           kabupaten = COALESCE($7, kabupaten), kecamatan = COALESCE($8, kecamatan),
           business_category = COALESCE($9, business_category),
           source_last_seen_at = $10, last_checked_at = $11, is_active = $12, updated_at = NOW()
         WHERE source_store_id = $13`,
        [
          store.store_url, store.image_url, store.store_name, store.rating, store.sold_count,
          store.location_text, store.kabupaten, store.kecamatan, store.business_category,
          store.source_last_seen_at, store.last_checked_at, store.is_active, store.source_store_id,
        ]
      );
      updated++;
    } else {
      // Insert new
      await pool.query(
        `INSERT INTO umkm_stores
         (source_store_id, store_url, image_url, store_name, rating, sold_count,
          location_text, kabupaten, kecamatan, business_category, umkm_status,
          marketplace, source_first_seen_at, source_last_seen_at, last_checked_at, is_active)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          store.source_store_id, store.store_url, store.image_url, store.store_name, store.rating, store.sold_count,
          store.location_text, store.kabupaten, store.kecamatan, store.business_category, store.umkm_status,
          store.marketplace, store.source_first_seen_at, store.source_last_seen_at, store.last_checked_at, store.is_active,
        ]
      );
      inserted++;
    }
  }

  return { inserted, updated };
}

/**
 * Upsert products to database
 */
async function upsertProducts(products: NormalizedShopeeProduct[], runId: number): Promise<{ inserted: number; updated: number }> {
  const pool = getDbPool();
  let inserted = 0;
  let updated = 0;

  // Build store_id lookup map
  const storeIds = new Map<string, number>();
  const storeSourceIds = [...new Set(products.map(p => p.store_source_id))];

  if (storeSourceIds.length > 0) {
    const placeholders = storeSourceIds.map((_, i) => `$${i + 1}`).join(',');
    const result = await pool.query<{ id: number; source_store_id: string }>(
      `SELECT id, source_store_id FROM umkm_stores WHERE source_store_id IN (${placeholders})`,
      storeSourceIds
    );
    for (const row of result.rows) {
      storeIds.set(row.source_store_id, row.id);
    }
  }

  for (const product of products) {
    const errors = validateProduct(product);
    if (errors.length > 0) {
      console.warn(`[Ingestion] Skipping invalid product ${product.source_product_id}: ${errors.join(', ')}`);
      continue;
    }

    const storeId = storeIds.get(product.store_source_id);
    if (!storeId) {
      console.warn(`[Ingestion] Store not found for product ${product.source_product_id}, store_source_id: ${product.store_source_id}`);
      continue;
    }

    const existing = await pool.query<{ id: number }>(
      `SELECT id FROM umkm_products WHERE source_product_id = $1`,
      [product.source_product_id]
    );

    if (existing.rows.length > 0) {
      // Update existing
      await pool.query(
        `UPDATE umkm_products SET
           store_id = $1, product_url = $2, image_url = COALESCE($3, image_url),
           product_name = COALESCE(NULLIF($4, ''), product_name),
           price = CASE WHEN $5 > 0 THEN $5 ELSE price END,
           rating = CASE WHEN $6 > 0 THEN $6 ELSE rating END,
           sold_count = CASE WHEN $7 > 0 THEN $7 ELSE sold_count END,
           location = COALESCE(NULLIF($8, ''), location),
           kabupaten = COALESCE($9, kabupaten), kecamatan = COALESCE($10, kecamatan),
           business_category = COALESCE($11, business_category),
           source_last_seen_at = $12, updated_at = NOW()
         WHERE source_product_id = $13`,
        [
          storeId, product.product_url, product.image_url, product.product_name, product.price,
          product.rating, product.sold_count, product.location, product.kabupaten, product.kecamatan,
          product.business_category, product.source_last_seen_at, product.source_product_id,
        ]
      );
      updated++;
    } else {
      // Insert new
      await pool.query(
        `INSERT INTO umkm_products
         (source_product_id, store_id, product_url, image_url, product_name, price,
          rating, sold_count, location, kabupaten, kecamatan, business_category,
          umkm_status, marketplace, source_first_seen_at, source_last_seen_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
        [
          product.source_product_id, storeId, product.product_url, product.image_url, product.product_name, product.price,
          product.rating, product.sold_count, product.location, product.kabupaten, product.kecamatan,
          product.business_category, product.umkm_status, product.marketplace,
          product.source_first_seen_at, product.source_last_seen_at,
        ]
      );
      inserted++;
    }
  }

  return { inserted, updated };
}

// ============================================================
// Checkpoint Operations
// ============================================================

/**
 * Save checkpoint to cache and disk
 */
function saveCheckpoint(source: string, searchQuery: string, checkpoint: IngestionCheckpoint): void {
  const cacheKey = `${CACHE_KEY_CHECKPOINT}${source}:${searchQuery}`;
  cache.set(cacheKey, checkpoint, CacheTTL.DATASET_ALL);

  // Also save to disk snapshot
  try {
    const fs = require('fs');
    const path = require('path');
    const snapshotPath = path.resolve(process.cwd(), SNAPSHOT_DIR, `checkpoint-${source}-${searchQuery.replace(/[^a-z0-9]/gi, '_')}.json`);
    const dir = path.dirname(snapshotPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(snapshotPath, JSON.stringify(checkpoint, null, 2), 'utf8');
  } catch (error) {
    console.warn(`[Ingestion] Failed to save checkpoint snapshot: ${error instanceof Error ? error.message : error}`);
  }
}

/**
 * Load checkpoint from cache or disk
 */
function loadCheckpoint(source: string, searchQuery: string): IngestionCheckpoint | null {
  const cacheKey = `${CACHE_KEY_CHECKPOINT}${source}:${searchQuery}`;
  const cached = cache.get<IngestionCheckpoint>(cacheKey);
  if (cached) return cached;

  // Try disk snapshot
  try {
    const fs = require('fs');
    const path = require('path');
    const snapshotPath = path.resolve(process.cwd(), SNAPSHOT_DIR, `checkpoint-${source}-${searchQuery.replace(/[^a-z0-9]/gi, '_')}.json`);
    if (fs.existsSync(snapshotPath)) {
      const raw = fs.readFileSync(snapshotPath, 'utf8');
      const parsed = JSON.parse(raw);
      cache.set(cacheKey, parsed, CacheTTL.DATASET_ALL);
      return parsed;
    }
  } catch {
    // Ignore
  }
  return null;
}

// ============================================================
// Main Ingestion Functions
// ============================================================

/**
 * Run ingestion for a single search query
 */
export async function runIngestionForQuery(
  searchQuery: string,
  config: IngestionConfig = DEFAULT_INGESTION_CONFIG,
  runId?: number
): Promise<IngestionRun> {
  const source = 'shopee';
  const startTime = Date.now();

  // Create run record if not provided
  let currentRunId = runId;
  if (!currentRunId) {
    currentRunId = await createIngestionRun({
      source,
      search_query: searchQuery,
      status: 'running',
      started_at: new Date(),
      finished_at: null,
      pages_scraped: 0,
      stores_found: 0,
      products_found: 0,
      stores_upserted: 0,
      products_upserted: 0,
      stores_updated: 0,
      products_updated: 0,
      error_message: null,
      last_scraped_page: 0,
      checkpoint_data: null,
    });
  }

  const scraper = getShopeeScraper(config);
  let totalStoresFound = 0;
  let totalProductsFound = 0;
  let totalStoresUpserted = 0;
  let totalProductsUpserted = 0;
  let totalStoresUpdated = 0;
  let totalProductsUpdated = 0;
  let pagesScraped = 0;
  let lastScrapedPage = 0;
  let lastError: Error | null = null;

  try {
    // Load checkpoint
    const checkpoint = loadCheckpoint(source, searchQuery);
    const startPage = 1;
    console.log(`[Ingestion] Starting from page 1 (previous checkpoint: ${checkpoint?.last_page ?? 'none'})`);

    const query: ShopeeSearchQuery = {
      keyword: searchQuery,
      page: startPage,
      limit: 60,
      sortBy: 'sales',
    };

    console.log(`[Ingestion] Starting scrape for "${searchQuery}" from page ${startPage}`);

    // Scrape with progress tracking
    const items = await scraper.scrapeSearchQuery(query, (progress) => {
      lastScrapedPage = progress.page;
      pagesScraped = progress.page - startPage + 1;
      totalProductsFound = progress.itemsFound;

      // Update run progress periodically
      if (progress.page % 5 === 0) {
        updateIngestionRun(currentRunId!, {
          pages_scraped: progress.page,
          products_found: totalProductsFound,
          last_scraped_page: progress.page,
        }).catch(console.error);
      }
    });

    totalProductsFound = items.length;

    // Enrich fields shown in the catalog from each canonical product page.
    for (const item of items) {
      if (!item.product_url) continue;
      try {
        const detail = await scraper.scrapeProduct(item.itemid, item.shopid, item.product_url);
        if (!detail) continue;
        if (detail.name.trim()) item.name = detail.name.trim();
        if (detail.price > 0) item.price = detail.price;
        if (detail.rating_star > 0) item.rating_star = detail.rating_star;
        if (detail.sold > 0) item.historical_sold = detail.sold;
        if (detail.images[0]) item.image = detail.images[0];
        if (detail.shop_name?.trim()) item.shop_name = detail.shop_name.trim();
      } catch (error) {
        if (error instanceof Error && /captcha|traffic verification/i.test(error.message)) throw error;
        console.warn(`[Ingestion] Product detail unavailable for ${item.itemid}: ${error instanceof Error ? error.message : error}`);
      }
    }

    // Map to stores and products
    const stores = mapSearchItemsToStores(items);
    const storeSourceIdMap = new Map<number, string>();
    for (const store of stores) {
      // Extract shopid from source_store_id (format: shopee:{shopid})
      const shopid = parseInt(store.source_store_id.split(':')[1], 10);
      storeSourceIdMap.set(shopid, store.source_store_id);
    }
    totalStoresFound = stores.length;

    const products = mapSearchItemsToProducts(items, storeSourceIdMap);

    // Upsert stores first (products depend on stores)
    const storeResult = await upsertStores(stores, currentRunId!);
    totalStoresUpserted = storeResult.inserted;
    totalStoresUpdated = storeResult.updated;

    // Then upsert products
    const productResult = await upsertProducts(products, currentRunId!);
    totalProductsUpserted = productResult.inserted;
    totalProductsUpdated = productResult.updated;

    // Save final checkpoint
    const finalCheckpoint: IngestionCheckpoint = {
      search_query: searchQuery,
      last_page: lastScrapedPage,
      last_scraped_at: new Date(),
      stores_processed: stores.map(s => s.source_store_id),
      products_processed: products.map(p => p.source_product_id),
    };
    saveCheckpoint(source, searchQuery, finalCheckpoint);

    // Mark run as succeeded
    await updateIngestionRun(currentRunId!, {
      status: 'succeeded',
      finished_at: new Date(),
      pages_scraped: pagesScraped,
      stores_found: totalStoresFound,
      products_found: totalProductsFound,
      stores_upserted: totalStoresUpserted,
      products_upserted: totalProductsUpserted,
      stores_updated: totalStoresUpdated,
      products_updated: totalProductsUpdated,
      last_scraped_page: lastScrapedPage,
      checkpoint_data: finalCheckpoint,
    });

    console.log(`[Ingestion] Completed "${searchQuery}": ${totalStoresUpserted} stores inserted, ${totalStoresUpdated} updated, ${totalProductsUpserted} products inserted, ${totalProductsUpdated} updated`);

    return {
      id: currentRunId,
      source,
      search_query: searchQuery,
      status: 'succeeded',
      started_at: new Date(startTime),
      finished_at: new Date(),
      pages_scraped: pagesScraped,
      stores_found: totalStoresFound,
      products_found: totalProductsFound,
      stores_upserted: totalStoresUpserted,
      products_upserted: totalProductsUpserted,
      stores_updated: totalStoresUpdated,
      products_updated: totalProductsUpdated,
      error_message: null,
      last_scraped_page: lastScrapedPage,
      checkpoint_data: finalCheckpoint,
    };
  } catch (error) {
    lastError = error instanceof Error ? error : new Error(String(error));
    console.error(`[Ingestion] Failed for "${searchQuery}": ${lastError.message}`);

    // Mark run as failed
    await updateIngestionRun(currentRunId!, {
      status: 'failed',
      finished_at: new Date(),
      pages_scraped: pagesScraped,
      stores_found: totalStoresFound,
      products_found: totalProductsFound,
      stores_upserted: totalStoresUpserted,
      products_upserted: totalProductsUpserted,
      stores_updated: totalStoresUpdated,
      products_updated: totalProductsUpdated,
      error_message: lastError.message,
      last_scraped_page: lastScrapedPage,
    });

    throw lastError;
  }
}

/**
 * Run ingestion for multiple search queries
 */
export async function runIngestionForQueries(
  searchQueries: string[],
  config: IngestionConfig = DEFAULT_INGESTION_CONFIG
): Promise<IngestionRun[]> {
  const results: IngestionRun[] = [];

  for (const query of searchQueries) {
    try {
      const run = await runIngestionForQuery(query, config);
      results.push(run);
    } catch (error) {
      console.error(`[Ingestion] Query "${query}" failed, continuing with next: ${error instanceof Error ? error.message : error}`);
      // Continue with next query instead of failing completely
    }
  }

  return results;
}

/**
 * Run full Shopee ingestion (all configured queries)
 */
export async function runFullShopeeIngestion(config?: Partial<IngestionConfig>): Promise<IngestionRun[]> {
  const fullConfig = { ...DEFAULT_INGESTION_CONFIG, ...config };

  // Get search queries from config
  const searchQueries = (process.env.SHOPEE_SEARCH_QUERIES ?? 'UMKM Malang,UMKM Kabupaten Malang,UMKM Jawa Timur')
    .split(',')
    .map(q => q.trim())
    .filter(q => q.length > 0);

  console.log(`[Ingestion] Starting full Shopee ingestion for ${searchQueries.length} queries`);

  return runIngestionForQueries(searchQueries, fullConfig);
}

/**
 * Get ingestion statistics
 */
export async function getIngestionStats(source: string = 'shopee'): Promise<IngestionStats> {
  const runs = await getIngestionRuns(source, 50);

  const successfulRuns = runs.filter(r => r.status === 'succeeded');
  const failedRuns = runs.filter(r => r.status === 'failed');

  const totalStoresUpserted = runs.reduce((sum, r) => sum + r.stores_upserted, 0);
  const totalProductsUpserted = runs.reduce((sum, r) => sum + r.products_upserted, 0);
  const avgDuration = runs.length > 0
    ? runs.reduce((sum, r) => {
        if (r.finished_at && r.started_at) {
          return sum + (new Date(r.finished_at).getTime() - new Date(r.started_at).getTime());
        }
        return sum;
      }, 0) / runs.length
    : 0;

  return {
    total_runs: runs.length,
    successful_runs: successfulRuns.length,
    failed_runs: failedRuns.length,
    last_run: runs[0] ?? null,
    last_successful_run: successfulRuns[0] ?? null,
    total_stores_upserted: totalStoresUpserted,
    total_products_upserted: totalProductsUpserted,
    avg_duration_ms: avgDuration,
  };
}

/**
 * Manual CSV ingestion (for pilot)
 * Expected CSV columns for stores:
 * store_name, store_url, image_url, rating, sold_count, location_text, kabupaten, kecamatan, business_category, marketplace, source_store_id
 * Expected CSV columns for products:
 * product_name, product_url, image_url, price, rating, sold_count, location, kabupaten, kecamatan, business_category, store_source_id, marketplace, source_product_id
 */
export async function ingestFromCSV(
  csvData: string,
  source: 'manual' = 'manual'
): Promise<IngestionRun> {
  const runId = await createIngestionRun({
    source,
    search_query: 'CSV upload',
    status: 'running',
    started_at: new Date(),
    finished_at: null,
    pages_scraped: 0,
    stores_found: 0,
    products_found: 0,
    stores_upserted: 0,
    products_upserted: 0,
    stores_updated: 0,
    products_updated: 0,
    error_message: null,
    last_scraped_page: 0,
    checkpoint_data: null,
  });

  try {
    const { stores, products } = parseCSV(csvData);

    const storeResult = await upsertStores(stores, runId);
    const productResult = await upsertProducts(products, runId);

    await updateIngestionRun(runId, {
      status: 'succeeded',
      finished_at: new Date(),
      stores_found: stores.length,
      products_found: products.length,
      stores_upserted: storeResult.inserted,
      products_upserted: productResult.inserted,
      stores_updated: storeResult.updated,
      products_updated: productResult.updated,
      last_scraped_page: 0,
      checkpoint_data: { stores: stores.map(s => s.source_store_id), products: products.map(p => p.source_product_id) },
    });

    console.log(`[Ingestion] CSV ingest completed: ${storeResult.inserted} stores inserted, ${storeResult.updated} updated, ${productResult.inserted} products inserted, ${productResult.updated} updated`);
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    console.error(`[Ingestion] CSV ingest failed: ${err.message}`);
    await updateIngestionRun(runId, {
      status: 'failed',
      finished_at: new Date(),
      error_message: err.message,
    });
    throw err;
  }

  const latestRun = await getLatestRun(source);
  if (!latestRun) throw new Error('Failed to retrieve ingestion run');
  return latestRun;
}

/**
 * Parse CSV data into stores and products arrays
 * Expects CSV with either store columns or product columns (or both)
 */
function parseCSV(csvData: string): { stores: NormalizedShopeeStore[]; products: NormalizedShopeeProduct[] } {
  const lines = csvData.trim().split('\n').filter(l => l.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV must have at least a header row and one data row');
  }

  const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
  const rows = lines.slice(1).map(line => {
    const values = line.split(',').map(v => v.trim());
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h] = values[i] ?? ''; });
    return obj;
  });

  const now = new Date();
  const stores: NormalizedShopeeStore[] = [];
  const products: NormalizedShopeeProduct[] = [];

  for (const row of rows) {
    // Check if it's a store row (has store_name or source_store_id)
    if (row.store_name || row.source_store_id) {
      stores.push({
        source_store_id: row.source_store_id || `manual:${Date.now()}:${Math.random().toString(36).slice(2, 9)}`,
        store_url: row.store_url || '',
        image_url: row.image_url || null,
        store_name: row.store_name || 'Unknown Store',
        rating: parseFloat(row.rating) || 0,
        sold_count: parseInt(row.sold_count, 10) || 0,
        location_text: row.location_text || null,
        kabupaten: row.kabupaten || null,
        kecamatan: row.kecamatan || null,
        business_category: row.business_category || null,
        umkm_status: 'candidate',
        marketplace: 'shopee' as const,
        source_first_seen_at: now,
        source_last_seen_at: now,
        last_checked_at: now,
        is_active: true,
      });
    }

    // Check if it's a product row (has product_name or source_product_id)
    if (row.product_name || row.source_product_id) {
      products.push({
        source_product_id: row.source_product_id || `manual:${Date.now()}:${Math.random().toString(36).slice(2, 9)}`,
        store_source_id: row.store_source_id || '',
        product_url: row.product_url || '',
        image_url: row.image_url || null,
        product_name: row.product_name || 'Unknown Product',
        price: parseInt(row.price, 10) || 0,
        rating: parseFloat(row.rating) || 0,
        sold_count: parseInt(row.sold_count, 10) || 0,
        location: row.location || null,
        kabupaten: row.kabupaten || null,
        kecamatan: row.kecamatan || null,
        business_category: row.business_category || null,
        umkm_status: 'candidate',
        marketplace: 'shopee' as const,
        source_first_seen_at: now,
        source_last_seen_at: now,
      });
    }
  }

  return { stores, products };
}

// ============================================================
// Cleanup
// ============================================================

/**
 * Close scraper resources
 */
export async function closeIngestion(): Promise<void> {
  await closeShopeeScraper();
}