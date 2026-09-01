import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { getChart } from './visualization.controller';

const router = Router({ mergeParams: true });

/**
 * @swagger
 * /api/v1/datasets/{slug}/chart:
 *   get:
 *     summary: Data visualisasi dataset dalam format Apache ECharts
 *     tags: [Dataset]
 *     description: |
 *       Menyediakan konfigurasi chart siap pakai untuk Apache ECharts.
 *       Jenis chart dapat ditentukan via query param `type`,
 *       atau akan dideteksi otomatis berdasarkan data.
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         description: Slug unik dataset
 *       - in: query
 *         name: type
 *         schema:
 *           type: string
 *           enum: [bar, line, pie, ranking]
 *         description: Jenis chart (opsional, default otomatis terdeteksi)
 *     responses:
 *       200:
 *         description: Konfigurasi chart berhasil dibuat
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/ChartResponse'
 *       404:
 *         description: Dataset atau data visualisasi tidak ditemukan
 *       502:
 *         description: Error saat mengambil data dari Kamasuta
 */
router.get('/', asyncHandler(getChart));

export default router;
