import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { asyncHandler } from '../../middleware/asyncHandler';
import {
  uploadInfographicImageHandler,
  getInfographicImageHandler,
  deleteInfographicImagesHandler,
  getInfographicsHandler,
  getInfographicByIdHandler,
  incrementInfographicViewHandler,
  createInfographicHandler,
  updateInfographicHandler,
  deleteInfographicHandler,
} from './infographic.controller';
import { requireAdminAuth } from '../admin-auth/admin-auth.controller';

const router = Router();
const parseImageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024, files: 1 },
}).single('image');

const handleImageUpload: RequestHandler = (req, res, next) => {
  parseImageUpload(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    const tooLarge = error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE';
    res.status(tooLarge ? 413 : 400).json({
      success: false,
      message: tooLarge ? 'Ukuran gambar maksimal 4 MB.' : 'Upload gambar tidak valid.',
    });
  });
};

/**
 * @swagger
 * /api/v1/infographics/images:
 *   post:
 *     summary: Unggah gambar infografis
 *     tags: [Infographics]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [image]
 *             properties:
 *               image:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Gambar tersimpan di database dan URL publik dikembalikan
 *       413:
 *         description: Ukuran file melebihi 4 MB
 */
router.post('/images', requireAdminAuth, handleImageUpload, asyncHandler(uploadInfographicImageHandler));

/**
 * @swagger
 * /api/v1/infographics/images/{id}:
 *   get:
 *     summary: Ambil gambar infografis tersimpan
 *     tags: [Infographics]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *           format: uuid
 *     responses:
 *       200:
 *         description: Konten gambar
 *       404:
 *         description: Gambar tidak ditemukan
 */
router.get('/images/:id', asyncHandler(getInfographicImageHandler));
router.delete('/images', requireAdminAuth, asyncHandler(deleteInfographicImagesHandler));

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
 *         description: Filter berdasarkan status publikasi. Nilai false hanya dapat diakses admin terautentikasi; tanpa filter hanya infografis publik yang dikembalikan.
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
router.get('/', (req, res, next) => {
  if (req.query.isPublished === 'false') {
    return requireAdminAuth(req, res, next);
  }
  next();
}, asyncHandler(getInfographicsHandler));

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
 * /api/v1/infographics/{id}/view:
 *   post:
 *     summary: Catat satu kali kunjungan detail infografis
 *     tags: [Infographics]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: integer
 *     responses:
 *       200:
 *         description: Jumlah view terbaru
 *       404:
 *         description: Infografis tidak ditemukan atau tidak dipublikasikan
 */
router.post('/:id/view', asyncHandler(incrementInfographicViewHandler));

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
router.post('/', requireAdminAuth, asyncHandler(createInfographicHandler));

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
router.put('/:id', requireAdminAuth, asyncHandler(updateInfographicHandler));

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
router.delete('/:id', requireAdminAuth, asyncHandler(deleteInfographicHandler));

export default router;
