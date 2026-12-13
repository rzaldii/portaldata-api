import { Router } from 'express';
import { asyncHandler } from '../../../middleware/asyncHandler';
import { listProducts, productInsights, listStores } from './umkm.controller';

const router = Router();

router.get('/insights', asyncHandler(productInsights));

// Swagger documentation removed for UMKM catalog endpoints (products & stores) – handled in Dashboard documentation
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
 *         description: Pencarian berdasarkan nama produk
 *       - in: query
 *         name: marketplace
 *         schema:
 *           type: string
 *           enum: [semua, tokopedia, shopee]
 *         description: Filter berdasarkan marketplace
 *       - in: query
 *         name: minPrice
 *         schema:
 *           type: number
 *         description: Harga minimum
 *       - in: query
 *         name: maxPrice
 *         schema:
 *           type: number
 *         description: Harga maksimum
 *       - in: query
 *         name: sort
 *         schema:
 *           type: string
 *           enum: [price_asc, price_desc, rating_desc, sold_desc, newest]
 *           default: newest
 *         description: Urutan data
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
 *                     type: object
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       500:
 *         description: Error database
 */
router.get('/products', asyncHandler(listProducts));

/**
 * @swagger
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
 *                     type: object
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       500:
 *         description: Error database
 */
router.get('/stores', asyncHandler(listStores));

export default router;
