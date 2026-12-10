import { Router, type Request, type Response } from 'express';
import umkmRoutes from './umkm/umkm.routes';
import { getSummaryHandler, getLatestDatasetsHandler } from './summary.controller';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Dashboard
 *   description: Dashboard custom Kabupaten Malang
 */

/**
 * @swagger
 * /api/v1/dashboard:
 *   get:
 *     summary: Daftar dashboard tersedia
 *     tags: [Dashboard]
 *     description: |
 *       Endpoint ini adalah placeholder untuk dashboard custom seperti
 *       Dashboard SPM, Dashboard Harga Komoditas, dan Dashboard Sebaran UMKM.
 *       Implementasi spesifik disesuaikan dengan kebutuhan supervisor.
 *     responses:
 *       200:
 *         description: Daftar dashboard tersedia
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
 *                     properties:
 *                       id:
 *                         type: string
 *                       nama:
 *                         type: string
 *                       path:
 *                         type: string
 */
router.get('/', (_req: Request, res: Response) => {
  res.json({
    success: true,
    data: [
      { id: 'spm', nama: 'Dashboard SPM', path: '/api/v1/dashboard/spm' },
      {
        id: 'harga-komoditas',
        nama: 'Dashboard Harga Komoditas',
        path: '/api/v1/dashboard/harga-komoditas',
      },
      {
        id: 'sebaran-umkm',
        nama: 'Dashboard Sebaran UMKM',
        path: '/api/v1/dashboard/sebaran-umkm',
      },
      {
        id: 'katalog-produk-umkm',
        nama: 'Dashboard Katalog Produk UMKM',
        path: '/api/v1/dashboard/katalog-produk-umkm',
      },
    ],
    message:
      'Dashboard custom akan diimplementasikan sesuai kebutuhan supervisor.',
  });
});

// Sub-route: Katalog Produk UMKM
router.use('/katalog-produk-umkm', umkmRoutes);

// Summary endpoints for HomeView
router.get('/summary', getSummaryHandler);
router.get('/latest-datasets', getLatestDatasetsHandler);

export default router;
