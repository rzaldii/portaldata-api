import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import {
  listDashboardsHandler,
  getDashboardHandler,
  createDashboardHandler,
  updateDashboardHandler,
  deleteDashboardHandler,
  toggleDashboardStatusHandler,
  uploadImageHandler,
} from './dashboard.controller';
import { requireAdminAuth } from '../admin-auth/admin-auth.controller';
import { upload } from '../../middleware/upload';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Dashboard Management
 *   description: Kelola dashboard custom Kabupaten Malang
 */

// ============================================================
// PUBLIC ENDPOINTS
// ============================================================

/**
 * @swagger
 * /api/v1/dashboards:
 *   get:
 *     summary: Daftar semua dashboard (publik)
 *     tags: [Dashboard Management]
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
 *           default: 15
 *         description: Jumlah data per halaman (max 100)
 *       - in: query
 *         name: search
 *         schema:
 *           type: string
 *         description: Pencarian berdasarkan judul atau deskripsi
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: ['true', 'false']
 *         description: Filter berdasarkan status aktif
 *     responses:
 *       200:
 *         description: Daftar dashboard berhasil diambil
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
 *                     $ref: '#/components/schemas/Dashboard'
 *                 meta:
 *                   $ref: '#/components/schemas/PaginationMeta'
 */
router.get('/', asyncHandler(listDashboardsHandler));

/**
 * @swagger
 * /api/v1/dashboards/{id}:
 *   get:
 *     summary: Detail dashboard berdasarkan ID (publik)
 *     tags: [Dashboard Management]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID dashboard
 *     responses:
 *       200:
 *         description: Detail dashboard berhasil diambil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/Dashboard'
 *       404:
 *         description: Dashboard tidak ditemukan
 */
router.get('/:id', asyncHandler(getDashboardHandler));

// ============================================================
// ADMIN ENDPOINTS (require authentication)
// ============================================================

/**
 * @swagger
 * /api/v1/dashboards:
 *   post:
 *     summary: Buat dashboard baru (Admin)
 *     tags: [Dashboard Management]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - title
 *               - description
 *               - url
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               url:
 *                 type: string
 *               status:
 *                 type: boolean
 *                 default: false
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: File gambar (webp, png, jpg, jpeg, max 5MB)
 *     responses:
 *       201:
 *         description: Dashboard berhasil dibuat
 *       400:
 *         description: Field wajib tidak diisi
 *       401:
 *         description: Unauthorized
 */
router.post('/', requireAdminAuth, asyncHandler(createDashboardHandler));

/**
 * @swagger
 * /api/v1/dashboards/upload:
 *   post:
 *     summary: Upload file gambar dashboard (Admin)
 *     tags: [Dashboard Management]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - image
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: File gambar (webp, png, jpg, jpeg, max 5MB)
 *     responses:
 *       200:
 *         description: Gambar berhasil diunggah
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   $ref: '#/components/schemas/UploadImageResponse'
 *       400:
 *         description: File gambar tidak ditemukan
 *       401:
 *         description: Unauthorized
 */
router.post('/upload', requireAdminAuth, upload.single('image'), asyncHandler(uploadImageHandler));

/**
 * @swagger
 * /api/v1/dashboards/{id}:
 *   put:
 *     summary: Update dashboard (Admin)
 *     tags: [Dashboard Management]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID dashboard
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               title:
 *                 type: string
 *               description:
 *                 type: string
 *               url:
 *                 type: string
 *               status:
 *                 type: boolean
 *               image:
 *                 type: string
 *                 format: binary
 *                 description: File gambar baru (opsional)
 *     responses:
 *       200:
 *         description: Dashboard berhasil diupdate
 *       404:
 *         description: Dashboard tidak ditemukan
 *       401:
 *         description: Unauthorized
 */
router.put('/:id', requireAdminAuth, asyncHandler(updateDashboardHandler));

/**
 * @swagger
 * /api/v1/dashboards/{id}:
 *   delete:
 *     summary: Hapus dashboard (Admin)
 *     tags: [Dashboard Management]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID dashboard
 *     responses:
 *       200:
 *         description: Dashboard berhasil dihapus
 *       404:
 *         description: Dashboard tidak ditemukan
 *       401:
 *         description: Unauthorized
 */
router.delete('/:id', requireAdminAuth, asyncHandler(deleteDashboardHandler));

/**
 * @swagger
 * /api/v1/dashboards/{id}/status:
 *   patch:
 *     summary: Toggle status aktif/nonaktif dashboard (Admin)
 *     tags: [Dashboard Management]
 *     security:
 *       - BearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *         description: ID dashboard
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - status
 *             properties:
 *               status:
 *                 type: boolean
 *                 description: true = aktif (tampil di publik), false = nonaktif
 *     responses:
 *       200:
 *         description: Status dashboard berhasil diubah
 *       404:
 *         description: Dashboard tidak ditemukan
 *       401:
 *         description: Unauthorized
 */
router.patch('/:id/status', requireAdminAuth, asyncHandler(toggleDashboardStatusHandler));

export default router;