import { getDbPool } from '../../../config/database';
import { getImageUrl } from '../../../utils/image';
import type { UmkmProduct, UmkmStore, UmkmProductQuery, UmkmStoreQuery } from './umkm.types';

interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
  };
}

/**
 * Get paginated list of UMKM products with filters
 */
export async function getUmkmProducts(query: UmkmProductQuery): Promise<PaginatedResponse<UmkmProduct>> {
  const pool = getDbPool();

  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const perPage = Math.min(100, Math.max(1, parseInt(query.perPage ?? '20', 10)));
  const sort = query.sort ?? 'rating_desc';

  const conditions: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  // Only show products with images
  conditions.push(`image_url NOT LIKE '%https%' AND image_url NOT LIKE '%jpg%'`);

  // Filter by marketplace
  if (query.marketplace && query.marketplace !== 'semua') {
    conditions.push(`marketplace ILIKE $${paramIndex}`);
    values.push(query.marketplace);
    paramIndex++;
  }

  // Search by product name or store name
  if (query.search) {
    const searchTerm = `%${query.search}%`;
    conditions.push(`(product_name ILIKE $${paramIndex} OR store_name ILIKE $${paramIndex})`);
    values.push(searchTerm);
    paramIndex++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Sorting
  let orderBy = 'ORDER BY rating DESC, sold_count DESC';
  switch (sort) {
    case 'rating_asc':
      orderBy = 'ORDER BY rating ASC, sold_count DESC';
      break;
    case 'rating_desc':
      orderBy = 'ORDER BY rating DESC, sold_count DESC';
      break;
    case 'sold_asc':
      orderBy = 'ORDER BY sold_count ASC, rating DESC';
      break;
    case 'sold_desc':
      orderBy = 'ORDER BY sold_count DESC, rating DESC';
      break;
  }

  // Count total
  const countQuery = `SELECT COUNT(*) as total FROM umkm_products ${whereClause}`;
  const countResult = await pool.query(countQuery, values);
  const total = parseInt(countResult.rows[0].total, 10);

  // Get paginated data
  const offset = (page - 1) * perPage;
  const dataQuery = `
    SELECT id, product_url, image_url, product_name, price, rating, sold_count, 
           location, store_name, marketplace, created_at, updated_at
    FROM umkm_products
    ${whereClause}
    ${orderBy}
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
  `;
  
  const dataResult = await pool.query<UmkmProduct>(dataQuery, [...values, perPage, offset]);

  // Transform image_url to public URLs
  const productsWithImages = dataResult.rows.map(product => ({
    ...product,
    image_url: getImageUrl(product.image_url),
  }));

  const totalPages = Math.ceil(total / perPage);

  return {
    data: productsWithImages,
    meta: {
      total,
      page,
      perPage,
      totalPages,
    },
  };
}

/**
 * Get paginated list of UMKM stores with filters
 */
export async function getUmkmStores(query: UmkmStoreQuery): Promise<PaginatedResponse<UmkmStore>> {
  const pool = getDbPool();

  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const perPage = Math.min(100, Math.max(1, parseInt(query.perPage ?? '20', 10)));
  const sort = query.sort ?? 'rating_desc';

  const conditions: string[] = [];
  const values: unknown[] = [];
  let paramIndex = 1;

  // Filter by marketplace
  if (query.marketplace && query.marketplace !== 'semua') {
    conditions.push(`marketplace ILIKE $${paramIndex}`);
    values.push(query.marketplace);
    paramIndex++;
  }

  // Search by store name
  if (query.search) {
    const searchTerm = `%${query.search}%`;
    conditions.push(`store_name ILIKE $${paramIndex}`);
    values.push(searchTerm);
    paramIndex++;
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  // Sorting
  let orderBy = 'ORDER BY rating DESC, sold_count DESC';
  switch (sort) {
    case 'rating_asc':
      orderBy = 'ORDER BY rating ASC, sold_count DESC';
      break;
    case 'rating_desc':
      orderBy = 'ORDER BY rating DESC, sold_count DESC';
      break;
    case 'sold_asc':
      orderBy = 'ORDER BY sold_count ASC, rating DESC';
      break;
    case 'sold_desc':
      orderBy = 'ORDER BY sold_count DESC, rating DESC';
      break;
  }

  // Count total
  const countQuery = `SELECT COUNT(*) as total FROM umkm_stores ${whereClause}`;
  const countResult = await pool.query(countQuery, values);
  const total = parseInt(countResult.rows[0].total, 10);

  // Get paginated data
  const offset = (page - 1) * perPage;
  const dataQuery = `
    SELECT id, store_url, image_url, store_name, rating, sold_count, 
           marketplace, created_at, updated_at
    FROM umkm_stores
    ${whereClause}
    ${orderBy}
    LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
  `;
  
  const dataResult = await pool.query<UmkmStore>(dataQuery, [...values, perPage, offset]);

  // Transform image_url to public URLs
  const storesWithImages = dataResult.rows.map(store => ({
    ...store,
    image_url: getImageUrl(store.image_url),
  }));

  const totalPages = Math.ceil(total / perPage);

  return {
    data: storesWithImages,
    meta: {
      total,
      page,
      perPage,
      totalPages,
    },
  };
}
