import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import {
  loginHandler,
  registerHandler,
  logoutHandler,
  refreshHandler,
  meHandler,
  requireAdminAuth,
} from './admin-auth.controller';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Admin Auth
 *   description: Autentikasi admin
 */

/**
 * @swagger
 * /api/v1/admin/auth/login:
 *   post:
 *     summary: Login admin
 *     tags: [Admin Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *     responses:
 *       200:
 *         description: Login berhasil
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 data:
 *                   type: object
 *                   properties:
 *                     user:
 *                       $ref: '#/components/schemas/AdminUser'
 *                     tokens:
 *                       $ref: '#/components/schemas/AdminAuthTokens'
 *       401:
 *         description: Email atau password salah
 */
router.post('/login', asyncHandler(loginHandler));

/**
 * @swagger
 * /api/v1/admin/auth/register:
 *   post:
 *     summary: Registrasi admin baru (hanya untuk setup awal)
 *     tags: [Admin Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *               name:
 *                 type: string
 *     responses:
 *       201:
 *         description: Registrasi berhasil
 *       400:
 *         description: Email sudah terdaftar
 */
router.post('/register', asyncHandler(registerHandler));

/**
 * @swagger
 * /api/v1/admin/auth/logout:
 *   post:
 *     summary: Logout admin
 *     tags: [Admin Auth]
 *     responses:
 *       200:
 *         description: Logout berhasil
 */
router.post('/logout', asyncHandler(logoutHandler));

/**
 * @swagger
 * /api/v1/admin/auth/refresh:
 *   post:
 *     summary: Refresh access token
 *     tags: [Admin Auth]
 *     responses:
 *       200:
 *         description: Token baru dibuat
 *       401:
 *         description: Refresh token tidak valid
 */
router.post('/refresh', asyncHandler(refreshHandler));

/**
 * @swagger
 * /api/v1/admin/auth/me:
 *   get:
 *     summary: Get current admin user
 *     tags: [Admin Auth]
 *     security:
 *       - BearerAuth: []
 *     responses:
 *       200:
 *         description: User info
 *       401:
 *         description: Tidak terautentikasi
 */
router.get('/me', asyncHandler(meHandler));

// Protected route example - requires admin auth
router.get('/protected', requireAdminAuth, (req, res) => {
  res.json({ success: true, message: 'Access granted', user: (req as any).adminUser });
});

export default router;