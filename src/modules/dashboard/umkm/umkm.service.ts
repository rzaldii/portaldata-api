import { prisma } from '../../../lib/prisma';
import { getImageUrl } from '../../../utils/image';
import type {
  UmkmProduct,
  UmkmProductQuery,
  UmkmSourceStatus,
  UmkmStore,
  UmkmStoreQuery,
} from './umkm.types';

interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
  };
}

function sortClause(sort: string, alias: string): string {
  const rating = `${alias}.rating`;
  const sold = `${alias}.sold_count`;
  switch (sort) {
    case 'rating_asc': return `ORDER BY ${rating} ASC, ${sold} DESC`;
    case 'sold_asc': return `ORDER BY ${sold} ASC, ${rating} DESC`;
    case 'sold_desc': return `ORDER BY ${sold} DESC, ${rating} DESC`;
    default: return `ORDER BY ${rating} DESC, ${sold} DESC`;
  }
}

function addStoreFilters(
  query: UmkmStoreQuery | UmkmProductQuery,
  alias: string,
  conditions: string[],
  values: unknown[],
  marketplaceAlias = alias,
  categoryExpression = `${alias}.business_category`,
): void {
  const add = (field: string, value: string | undefined) => {
    if (!value) return;
    values.push(value);
    conditions.push(`LOWER(${alias}.${field}) = LOWER($${values.length})`);
  };

  if (query.marketplace && query.marketplace !== 'semua') {
    values.push(query.marketplace);
    conditions.push(`LOWER(${marketplaceAlias}.marketplace) = LOWER($${values.length})`);
  }
  add('kabupaten', query.kabupaten);
  add('kecamatan', query.kecamatan);
  if (query.category) {
    values.push(query.category);
    conditions.push(`LOWER(${categoryExpression}) = LOWER($${values.length})`);
  }
  if (query.umkmStatus) {
    values.push(query.umkmStatus);
    conditions.push(`${alias}.umkm_status = $${values.length}`);
  }
}

/** Get paginated products and apply optional marketplace, location, category and review filters. */
export async function getUmkmProducts(query: UmkmProductQuery): Promise<PaginatedResponse<UmkmProduct>> {
  const pool = getDbPool();
  const conditions = [
    'p.is_active = TRUE',
    'p.image_url IS NOT NULL',
    `(s.id IS NULL OR (s.is_active = TRUE AND s.umkm_status <> 'rejected'))`,
  ];
  const values: unknown[] = [];
  addStoreFilters(query, 's', conditions, values, 'p', 'COALESCE(p.business_category, s.business_category)');

  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`(p.product_name ILIKE $${values.length} OR COALESCE(p.store_name, s.store_name) ILIKE $${values.length})`);
  }
  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const joinClause = 'LEFT JOIN umkm_stores s ON s.id = p.store_id';

  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM umkm_products p ${joinClause} ${whereClause}`,
    values,
  );
  const total = Number.parseInt(countResult.rows[0]?.total ?? '0', 10);
  const offset = (query.page - 1) * query.perPage;
  const rowsResult = await pool.query<UmkmProduct>(
    `SELECT p.id, p.product_url, p.image_url, p.product_name, p.price, p.rating, p.sold_count,
            p.location, COALESCE(p.store_name, s.store_name) AS store_name, p.store_id,
            COALESCE(p.business_category, s.business_category) AS business_category,
            s.kabupaten, s.kecamatan, s.umkm_status, p.marketplace, p.created_at, p.updated_at
     FROM umkm_products p ${joinClause} ${whereClause}
     ${sortClause(query.sort, 'p')} LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, query.perPage, offset],
  );

  return {
    data: rowsResult.rows.map((product) => ({
      ...product,
      image_url: getImageUrl(product.image_url),
    })),
    meta: { total, page: query.page, perPage: query.perPage, totalPages: Math.ceil(total / query.perPage) },
  };
}

/** Get paginated stores and apply optional marketplace, location, category and review filters. */
export async function getUmkmStores(query: UmkmStoreQuery): Promise<PaginatedResponse<UmkmStore>> {
  const pool = getDbPool();
  const conditions = ['s.is_active = TRUE', `s.umkm_status <> 'rejected'`];
  const values: unknown[] = [];
  addStoreFilters(query, 's', conditions, values);
  if (query.search) {
    values.push(`%${query.search}%`);
    conditions.push(`s.store_name ILIKE $${values.length}`);
  }
  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM umkm_stores s ${whereClause}`,
    values,
  );
  const total = Number.parseInt(countResult.rows[0]?.total ?? '0', 10);
  const offset = (query.page - 1) * query.perPage;
  const rowsResult = await pool.query<UmkmStore>(
    `SELECT s.id, s.store_url, s.image_url, s.store_name, s.rating, s.sold_count,
            s.location_text, s.kabupaten, s.kecamatan, s.business_category, s.umkm_status,
            s.verification_method, s.verified_at, s.verification_source,
            s.source_first_seen_at, s.source_last_seen_at, s.last_checked_at, s.is_active,
            s.marketplace, s.created_at, s.updated_at
     FROM umkm_stores s ${whereClause} ${sortClause(query.sort, 's')}
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, query.perPage, offset],
  );

  return {
    data: rowsResult.rows.map((store) => ({
      ...store,
      image_url: getImageUrl(store.image_url),
    })),
    meta: { total, page: query.page, perPage: query.perPage, totalPages: Math.ceil(total / query.perPage) },
  };
}

/** Return only public freshness fields; operational error details remain private. */
export async function getUmkmSourceStatus(source: string): Promise<UmkmSourceStatus> {
  const pool = getDbPool();
  const [runResult, dataResult] = await Promise.all([
    pool.query<{
      status: UmkmSourceStatus['status'];
      started_at: Date;
      finished_at: Date | null;
    }>(
      `SELECT status, started_at, finished_at
       FROM umkm_ingestion_runs WHERE source = $1
       ORDER BY started_at DESC LIMIT 1`,
      [source],
    ),
    pool.query<{ data_as_of: Date | null }>(
      `SELECT MAX(source_last_seen_at) AS data_as_of
       FROM umkm_stores WHERE LOWER(marketplace) = LOWER($1) AND is_active = TRUE`,
      [source],
    ),
  ]);
  const run = runResult.rows[0];
  return {
    source,
    status: run?.status ?? 'not_configured',
    lastRunAt: run?.started_at?.toISOString() ?? null,
    lastCompletedAt: run?.finished_at?.toISOString() ?? null,
    dataAsOf: dataResult.rows[0]?.data_as_of?.toISOString() ?? null,
  };
}

/** Enhanced source status with full ingestion run details for admin dashboard */
export async function getUmkmSourceStatusAdmin(source: string): Promise<UmkmSourceStatus & {
  last_sync: string | null;
  stores_synced: number;
  products_synced: number;
  errors: string | null;
}> {
  const pool = getDbPool();
  const [runResult, storesResult, productsResult] = await Promise.all([
    pool.query<{
      status: string;
      started_at: Date;
      finished_at: Date | null;
      stores_upserted: number;
      products_upserted: number;
      error_message: string | null;
    }>(
      `SELECT status, started_at, finished_at, stores_upserted, products_upserted, error_message
       FROM umkm_ingestion_runs WHERE source = $1
       ORDER BY started_at DESC LIMIT 1`,
      [source],
    ),
    pool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM umkm_stores WHERE LOWER(marketplace) = LOWER($1) AND is_active = TRUE`,
      [source],
    ),
    pool.query<{ count: string }>(
      `SELECT COUNT(*) AS count FROM umkm_products p
       JOIN umkm_stores s ON s.id = p.store_id
       WHERE LOWER(s.marketplace) = LOWER($1) AND p.is_active = TRUE`,
      [source],
    ),
  ]);
  const run = runResult.rows[0];
  // Map database status to UmkmSourceStatus type
  const validStatuses = ['not_configured', 'running', 'succeeded', 'partial', 'failed', 'cancelled'] as const;
  type ValidStatus = typeof validStatuses[number];
  const dbStatus = run?.status as string | undefined;
  const mappedStatus = dbStatus && validStatuses.includes(dbStatus as ValidStatus)
    ? (dbStatus as ValidStatus)
    : 'not_configured';
  return {
    source,
    status: mappedStatus,
    lastRunAt: run?.started_at?.toISOString() ?? null,
    lastCompletedAt: run?.finished_at?.toISOString() ?? null,
    dataAsOf: null,
    last_sync: run?.finished_at?.toISOString() ?? run?.started_at?.toISOString() ?? null,
    stores_synced: parseInt(storesResult.rows[0]?.count ?? '0', 10),
    products_synced: parseInt(productsResult.rows[0]?.count ?? '0', 10),
    errors: run?.error_message ?? null,
  };
}

/** Get candidate (pending review) stores */
export async function getPendingStores(page = 1, perPage = 20): Promise<PaginatedResponse<UmkmStore>> {
  const pool = getDbPool();
  const conditions = ['s.is_active = TRUE', "s.umkm_status = 'candidate'"];
  const values: unknown[] = [];
  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM umkm_stores s ${whereClause}`,
    values,
  );
  const total = Number.parseInt(countResult.rows[0]?.total ?? '0', 10);
  const offset = (page - 1) * perPage;

  const rowsResult = await pool.query<UmkmStore>(
    `SELECT s.id, s.store_url, s.image_url, s.store_name, s.rating, s.sold_count,
            s.location_text, s.kabupaten, s.kecamatan, s.business_category, s.umkm_status,
            s.verification_method, s.verified_at, s.verification_source,
            s.source_first_seen_at, s.source_last_seen_at, s.last_checked_at, s.is_active,
            s.marketplace, s.created_at, s.updated_at
     FROM umkm_stores s ${whereClause}
     ORDER BY s.source_first_seen_at ASC
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, perPage, offset],
  );

  return {
    data: rowsResult.rows.map((store) => ({
      ...store,
      image_url: getImageUrl(store.image_url),
    })),
    meta: { total, page, perPage, totalPages: Math.ceil(total / perPage) },
  };
}

/** Get candidate (pending review) products */
export async function getPendingProducts(page = 1, perPage = 20): Promise<PaginatedResponse<UmkmProduct>> {
  const pool = getDbPool();
  const conditions = ['p.is_active = TRUE', "p.umkm_status = 'candidate'"];
  const values: unknown[] = [];
  const whereClause = `WHERE ${conditions.join(' AND ')}`;

  const countResult = await pool.query<{ total: string }>(
    `SELECT COUNT(*) AS total FROM umkm_products p ${whereClause}`,
    values,
  );
  const total = Number.parseInt(countResult.rows[0]?.total ?? '0', 10);
  const offset = (page - 1) * perPage;

  const rowsResult = await pool.query<UmkmProduct>(
    `SELECT p.id, p.product_url, p.image_url, p.product_name, p.price, p.rating, p.sold_count,
            p.location, p.store_name, p.store_id, p.business_category,
            p.kabupaten, p.kecamatan, p.umkm_status, p.marketplace, p.created_at, p.updated_at
     FROM umkm_products p ${whereClause}
     ORDER BY p.source_first_seen_at ASC
     LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
    [...values, perPage, offset],
  );

  return {
    data: rowsResult.rows.map((product) => ({
      ...product,
      image_url: getImageUrl(product.image_url),
    })),
    meta: { total, page, perPage, totalPages: Math.ceil(total / perPage) },
  };
}

/** Verify a store (candidate → verified) */
export async function verifyStore(id: number, verifiedBy: string, notes?: string): Promise<UmkmStore | null> {
  const pool = getDbPool();
  const result = await pool.query<UmkmStore>(
    `UPDATE umkm_stores SET
       umkm_status = 'verified',
       verification_method = 'manual',
       verified_at = NOW(),
       verified_by = $1,
       verification_notes = $2,
       updated_at = NOW()
     WHERE id = $3 AND umkm_status = 'candidate'
     RETURNING id, store_url, image_url, store_name, rating, sold_count,
               location_text, kabupaten, kecamatan, business_category, umkm_status,
               verification_method, verified_at, verification_source,
               source_first_seen_at, source_last_seen_at, last_checked_at, is_active,
               marketplace, created_at, updated_at`,
    [verifiedBy, notes ?? null, id],
  );
  if (result.rows.length === 0) return null;
  return { ...result.rows[0], image_url: getImageUrl(result.rows[0].image_url) };
}

/** Reject a store (candidate → rejected) */
export async function rejectStore(id: number, rejectedBy: string, reason: string): Promise<UmkmStore | null> {
  const pool = getDbPool();
  const result = await pool.query<UmkmStore>(
    `UPDATE umkm_stores SET
       umkm_status = 'rejected',
       verification_method = 'manual',
       verified_at = NOW(),
       verified_by = $1,
       verification_notes = $2,
       updated_at = NOW()
     WHERE id = $3 AND umkm_status = 'candidate'
     RETURNING id, store_url, image_url, store_name, rating, sold_count,
               location_text, kabupaten, kecamatan, business_category, umkm_status,
               verification_method, verified_at, verification_source,
               source_first_seen_at, source_last_seen_at, last_checked_at, is_active,
               marketplace, created_at, updated_at`,
    [rejectedBy, reason, id],
  );
  if (result.rows.length === 0) return null;
  return { ...result.rows[0], image_url: getImageUrl(result.rows[0].image_url) };
}

/** Verify a product (candidate → verified) */
export async function verifyProduct(id: number, verifiedBy: string, notes?: string): Promise<UmkmProduct | null> {
  const pool = getDbPool();
  const result = await pool.query<UmkmProduct>(
    `UPDATE umkm_products SET
       umkm_status = 'verified',
       verification_method = 'manual',
       verified_at = NOW(),
       verified_by = $1,
       verification_notes = $2,
       updated_at = NOW()
     WHERE id = $3 AND umkm_status = 'candidate'
     RETURNING id, product_url, image_url, product_name, price, rating, sold_count,
               location, store_name, store_id, business_category,
               kabupaten, kecamatan, umkm_status, marketplace, created_at, updated_at`,
    [verifiedBy, notes ?? null, id],
  );
  if (result.rows.length === 0) return null;
  return { ...result.rows[0], image_url: getImageUrl(result.rows[0].image_url) };
}

/** Reject a product (candidate → rejected) */
export async function rejectProduct(id: number, rejectedBy: string, reason: string): Promise<UmkmProduct | null> {
  const pool = getDbPool();
  const result = await pool.query<UmkmProduct>(
    `UPDATE umkm_products SET
       umkm_status = 'rejected',
       verification_method = 'manual',
       verified_at = NOW(),
       verified_by = $1,
       verification_notes = $2,
       updated_at = NOW()
     WHERE id = $3 AND umkm_status = 'candidate'
     RETURNING id, product_url, image_url, product_name, price, rating, sold_count,
               location, store_name, store_id, business_category,
               kabupaten, kecamatan, umkm_status, marketplace, created_at, updated_at`,
    [rejectedBy, reason, id],
  );
  if (result.rows.length === 0) return null;
  return { ...result.rows[0], image_url: getImageUrl(result.rows[0].image_url) };
}

/** Get review statistics (counts by status) */
export async function getReviewStats(): Promise<{
  stores: { candidate: number; verified: number; rejected: number; needs_review: number };
  products: { candidate: number; verified: number; rejected: number; needs_review: number };
}> {
  const pool = getDbPool();
  const [storeStats, productStats] = await Promise.all([
    pool.query<{ umkm_status: string; count: string }>(
      `SELECT umkm_status, COUNT(*) AS count FROM umkm_stores WHERE is_active = TRUE GROUP BY umkm_status`
    ),
    pool.query<{ umkm_status: string; count: string }>(
      `SELECT umkm_status, COUNT(*) AS count FROM umkm_products WHERE is_active = TRUE GROUP BY umkm_status`
    ),
  ]);

  const statuses = ['candidate', 'verified', 'rejected', 'needs_review'] as const;
  const stores = {} as { candidate: number; verified: number; rejected: number; needs_review: number };
  const products = {} as { candidate: number; verified: number; rejected: number; needs_review: number };

  for (const status of statuses) {
    stores[status] = 0;
    products[status] = 0;
  }

  for (const row of storeStats.rows) {
    if (statuses.includes(row.umkm_status as typeof statuses[number])) {
      stores[row.umkm_status as typeof statuses[number]] = parseInt(row.count, 10);
    }
  }

  for (const row of productStats.rows) {
    if (statuses.includes(row.umkm_status as typeof statuses[number])) {
      products[row.umkm_status as typeof statuses[number]] = parseInt(row.count, 10);
    }
  }

  return { stores, products };
}

/** Get scraper health and metrics */
export async function getScraperMetrics(): Promise<{
  source: string;
  status: string;
  last_run: Date | null;
  last_successful_run: Date | null;
  total_runs: number;
  successful_runs: number;
  failed_runs: number;
  total_stores_synced: number;
  total_products_synced: number;
  avg_duration_ms: number;
  selector_health: {
    search_items_found: number;
    shop_pages_scraped: number;
    product_pages_scraped: number;
    last_selector_error: string | null;
  };
}> {
  const pool = getDbPool();

  // Get ingestion run stats from database
  const runsResult = await pool.query(`
    SELECT
      COUNT(*) as total_runs,
      COUNT(*) FILTER (WHERE status = 'succeeded') as successful_runs,
      COUNT(*) FILTER (WHERE status = 'failed') as failed_runs,
      MAX(started_at) FILTER (WHERE status = 'succeeded') as last_successful_run,
      MAX(started_at) as last_run,
      SUM(stores_upserted + stores_updated) as total_stores_synced,
      SUM(products_upserted + products_updated) as total_products_synced,
      AVG(EXTRACT(EPOCH FROM (finished_at - started_at)) * 1000) FILTER (WHERE finished_at IS NOT NULL) as avg_duration_ms
    FROM umkm_ingestion_runs
    WHERE source = 'shopee'
  `);

  const stats = runsResult.rows[0];

  // For selector health, we'd need to track this separately
  // For now, return basic info
  return {
    source: 'shopee',
    status: stats.successful_runs > 0 ? 'healthy' : 'never_succeeded',
    last_run: stats.last_run ? new Date(stats.last_run) : null,
    last_successful_run: stats.last_successful_run ? new Date(stats.last_successful_run) : null,
    total_runs: parseInt(stats.total_runs, 10) || 0,
    successful_runs: parseInt(stats.successful_runs, 10) || 0,
    failed_runs: parseInt(stats.failed_runs, 10) || 0,
    total_stores_synced: parseInt(stats.total_stores_synced, 10) || 0,
    total_products_synced: parseInt(stats.total_products_synced, 10) || 0,
    avg_duration_ms: parseFloat(stats.avg_duration_ms) || 0,
    selector_health: {
      search_items_found: 0,
      shop_pages_scraped: 0,
      product_pages_scraped: 0,
      last_selector_error: null,
    },
  };
}

/** Check selector health by attempting a test scrape */
export async function checkSelectorHealth(): Promise<{
  healthy: boolean;
  search_page_accessible: boolean;
  item_container_found: boolean;
  item_cards_found: number;
  errors: string[];
}> {
  const errors: string[] = [];
  let searchPageAccessible = false;
  let itemContainerFound = false;
  let itemCardsFound = 0;

  try {
    // Import scraper dynamically to avoid circular dependency
    const { ShopeeScraper } = await import('../../../modules/shopee');
    const scraper = new ShopeeScraper({ maxPagesPerQuery: 1, headless: true });

    await scraper.initialize();

    try {
      const page = await (scraper as any).getPage();
      const baseUrl = 'https://shopee.co.id/search';
      const params = new URLSearchParams({
        keyword: 'UMKM',
        page: '1',
        limit: '20',
      });
      const url = `${baseUrl}?${params.toString()}`;

      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});

      searchPageAccessible = true;

      // Try to find item container using the same selectors as the scraper
      const { ShopeeSelectors, trySelectors } = await import('../../../modules/shopee/shopee.selectors');
      const container = await trySelectors(page, [
        ShopeeSelectors.search.itemContainer,
        ShopeeSelectors.search.itemContainerAlt,
        ShopeeSelectors.search.itemContainerAlt2,
      ]);

      if (container) {
        itemContainerFound = true;
        const { SelectorPriority } = await import('../../../modules/shopee/shopee.selectors');
        const itemCards = await container.locator(SelectorPriority.searchItemCard.join(', ')).all();
        itemCardsFound = itemCards.length;

        if (itemCardsFound === 0) {
          errors.push('Item container found but no item cards inside');
        }
      } else {
        errors.push('No search item container found with current selectors');
      }

      await page.close();
    } finally {
      await scraper.close();
    }
  } catch (error) {
    errors.push(`Scraper error: ${error instanceof Error ? error.message : String(error)}`);
  }

  return {
    healthy: searchPageAccessible && itemContainerFound && itemCardsFound > 0,
    search_page_accessible: searchPageAccessible,
    item_container_found: itemContainerFound,
    item_cards_found: itemCardsFound,
    errors,
  };
}
