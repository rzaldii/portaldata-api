import { type Request, type Response } from 'express';
import { getUmkmProducts, getUmkmStores } from './umkm.service';
import { sendSuccess } from '../../../utils/response';
import type { UmkmProductQuery, UmkmStoreQuery } from './umkm.types';

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/products
 * Returns paginated list of UMKM products with filters.
 */
export async function listProducts(req: Request, res: Response): Promise<void> {
  const query: UmkmProductQuery = req.query as UmkmProductQuery;
  const result = await getUmkmProducts(query);
  sendSuccess(res, result.data, result.meta);
}

/**
 * GET /api/v1/dashboard/katalog-produk-umkm/stores
 * Returns paginated list of UMKM stores with filters.
 */
export async function listStores(req: Request, res: Response): Promise<void> {
  const query: UmkmStoreQuery = req.query as UmkmStoreQuery;
  const result = await getUmkmStores(query);
  sendSuccess(res, result.data, result.meta);
}
