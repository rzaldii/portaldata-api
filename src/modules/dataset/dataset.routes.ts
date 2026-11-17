import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import { listDatasets, getDataset, getDatasetTableData, listCategories } from './dataset.controller';
import metadataRoutes from '../metadata/metadata.routes';
import visualizationRoutes from '../visualization/visualization.routes';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Dataset
 *   description: Manajemen dataset publik Kabupaten Malang
 */

/**
 * @swagger
 * /api/v1/datasets:
 *   get:
 *     summary: Daftar semua dataset
 *     tags: [Dataset]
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
 *         description: Pencarian berdasarkan judul dataset
 *       - in: query
 *         name: opd
 *         schema:
 *           type: string
 *         description: Filter berdasarkan nama OPD
 *       - in: query
 *         name: tahun
 *         schema:
 *           type: string
 *         description: Filter berdasarkan tahun
 *     responses:
 *       200:
 *         description: Daftar dataset berhasil diambil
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
 *                     $ref: '#/components/schemas/DatasetListItem'
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       502:
 *         description: Error saat mengambil data dari Kamasuta
 */
router.get('/categories', asyncHandler(listCategories));
router.get('/', asyncHandler(listDatasets));

/**
 * @swagger
 * /api/v1/datasets/{slug}:
 *   get:
 *     summary: Detail dataset berdasarkan slug
 *     tags: [Dataset]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         description: Slug unik dataset
 *     responses:
 *       200:
 *         description: Detail dataset berhasil diambil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/DatasetDetail'
 *       404:
 *         description: Dataset tidak ditemukan
 *       502:
 *         description: Error saat mengambil data dari Kamasuta
 */
router.get('/:slug', asyncHandler(getDataset));

/**
 * @swagger
 * /api/v1/datasets/{slug}/table:
 *   get:
 *     summary: Data tabel dataset dalam format generic (columns + rows)
 *     tags: [Dataset]
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *         description: Slug unik dataset
 *     responses:
 *       200:
 *         description: Data tabel berhasil diambil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/TableResponse'
 *       404:
 *         description: Dataset tidak ditemukan
 *       502:
 *         description: Error saat mengambil data dari Kamasuta
 */
router.get('/:slug/table', asyncHandler(getDatasetTableData));

// Sub-routes — inherit :slug param via mergeParams
router.use('/:slug/metadata', metadataRoutes);
router.use('/:slug/chart', visualizationRoutes);

export default router;
