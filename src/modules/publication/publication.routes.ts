import { Router } from 'express';
import { getPublicationsHandler } from './publication.controller';

const router = Router();

/**
 * @swagger
 * /api/v1/publications:
 *   get:
 *     summary: Daftar publikasi katalog
 *     tags: [Publications]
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
 *         description: Jumlah per halaman (max 100)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Pencarian berdasarkan nama file
 *     responses:
 *       200:
 *         description: Publikasi berhasil diambil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: array
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 */
router.get('/', getPublicationsHandler);

export default router;
