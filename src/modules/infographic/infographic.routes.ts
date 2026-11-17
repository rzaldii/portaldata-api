import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import {
  getInfographicsHandler,
  getInfographicByIdHandler,
  createInfographicHandler,
  updateInfographicHandler,
  deleteInfographicHandler,
} from './infographic.controller';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Infographics
 *   description: Manajemen infografis publik Kabupaten Malang
 */

/**
 * @swagger
 * /api/v1/infographics:
 *   get:
 *     summary: Daftar infografis
 *     tags: [Infographics]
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
 *           default: 12
 *         description: Jumlah per halaman (max 100)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Pencarian berdasarkan judul, deskripsi, atau tags
 *       - in: query
 *         name: category
 *         schema:
 *           type: string
 *         description: Filter berdasarkan kategori
 *       - in: query
 *         name: isPublished
 *         schema:
 *           type: string
 *           enum: ['true', 'false']
 *         description: Filter berdasarkan status publikasi (default true untuk public API)
 *     responses:
 *       200:
 *         description: Daftar infografis berhasil diambil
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
 *                     $ref: '#/components/schemas/Infographic'
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 */
router.get('/', asyncHandler(getInfographicsHandler));

/**
 * @swagger
 * /api/v1/infographics/{id}:
 *   get:
 *     summary: Detail infografis berdasarkan ID
 *     tags: [Infographics]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID infografis
 *     responses:
 *       200:
 *         description: Detail infografis berhasil diambil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Infographic'
 *       404:
 *         description: Infografis tidak ditemukan
 */
router.get('/:id', asyncHandler(getInfographicByIdHandler));

/**
 * @swagger
 * /api/v1/infographics:
 *   post:
 *     summary: Buat infografis baru (Admin)
 *     tags: [Infographics]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - imageUrls
 *               - category
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               imageUrls:
 *                 type: array
 *                 items:
 *                   type: string
 *               category:
 *                 type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *               isPublished:
 *                 type: boolean
 *                 default: false
 *     responses:
 *       201:
 *         description: Infografis berhasil dibuat
 *       400:
 *         description: Field wajib tidak diisi
 *       401:
 *         description: Unauthorized
 */
router.post('/', asyncHandler(createInfographicHandler));

/**
 * @swagger
 * /api/v1/infographics/{id}:
 *   put:
 *     summary: Update infografis (Admin)
 *     tags: [Infographics]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID infografis
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               imageUrls:
 *                 type: array
 *                 items:
 *                   type: string
 *               category:
 *                 type: string
 *               tags:
 *                 type: array
 *                 items:
 *                   type: string
 *               isPublished:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Infografis berhasil diupdate
 *       404:
 *         description: Infografis tidak ditemukan
 *       401:
 *         description: Unauthorized
 */
router.put('/:id', asyncHandler(updateInfographicHandler));

/**
 * @swagger
 * /api/v1/infographics/{id}:
 *   delete:
 *     summary: Hapus infografis (Admin)
 *     tags: [Infographics]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID infografis
 *     responses:
 *       200:
 *         description: Infografis berhasil dihapus
 *       404:
 *         description: Infografis tidak ditemukan
 *       401:
 *         description: Unauthorized
 */
router.delete('/:id', asyncHandler(deleteInfographicHandler));

export default router;