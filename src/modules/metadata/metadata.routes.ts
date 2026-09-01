import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { getMetadata } from './metadata.controller';

const router = Router({ mergeParams: true });

/**
 * @swagger
 * /api/v1/datasets/{slug}/metadata:
 *   get:
 *     summary: Metadata lengkap dataset
 *     tags: [Dataset]
 *     description: Menggabungkan informasi dataset, indikator, sumber data, dan parameter.
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         description: Slug unik dataset
 *     responses:
 *       200:
 *         description: Metadata berhasil diambil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/MetadataResponse'
 *       404:
 *         description: Dataset tidak ditemukan
 *       502:
 *         description: Error saat mengambil data dari Kamasuta
 */
router.get('/', asyncHandler(getMetadata));

export default router;
