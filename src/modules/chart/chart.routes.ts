import { Router } from 'express';
import { asyncHandler } from '../../middleware/asyncHandler';
import {
  getStatsSummary,
  getStatsByCategory,
  getStatsByYear,
  getStatsTopOpd,
  getStatsYears,
  getStatsSources,
  getStatsNarrative,
} from './chart.controller';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Chart
 *   description: Agregasi dan narasi analytics untuk menu Chart
 */

/**
 * @swagger
 * /api/v1/charts/summary:
 *   get:
 *     summary: Ringkasan statistik dataset
 *     tags: [Chart]
 *     responses:
 *       200:
 *         description: Ringkasan berhasil diambil
 */
router.get('/summary', asyncHandler(getStatsSummary));

/**
 * @swagger
 * /api/v1/charts/by-category:
 *   get:
 *     summary: Jumlah dataset per kategori
 *     tags: [Chart]
 *     parameters:
 *       - in: query
 *         name: tahun
 *         schema:
 *           type: string
 *         description: Filter berdasarkan tahun
 *     responses:
 *       200:
 *         description: Data berhasil diambil
 */
router.get('/by-category', asyncHandler(getStatsByCategory));

/**
 * @swagger
 * /api/v1/charts/by-year:
 *   get:
 *     summary: Pergerakan jumlah dataset per tahun
 *     tags: [Chart]
 *     parameters:
 *       - in: query
 *         name: kategoriId
 *         schema:
 *           type: string
 *         description: Filter berdasarkan ID kategori
 *     responses:
 *       200:
 *         description: Data berhasil diambil
 */
router.get('/by-year', asyncHandler(getStatsByYear));

/**
 * @swagger
 * /api/v1/charts/top-opd:
 *   get:
 *     summary: Top OPD/sumber data dengan dataset terbanyak
 *     tags: [Chart]
 *     parameters:
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: tahun
 *         schema:
 *           type: string
 *         description: Filter berdasarkan tahun
 *     responses:
 *       200:
 *         description: Data berhasil diambil
 */
router.get('/top-opd', asyncHandler(getStatsTopOpd));

/**
 * @swagger
 * /api/v1/charts/years:
 *   get:
 *     summary: Daftar tahun tersedia
 *     tags: [Chart]
 *     responses:
 *       200:
 *         description: Data berhasil diambil
 */
router.get('/years', asyncHandler(getStatsYears));

/**
 * @swagger
 * /api/v1/charts/sources:
 *   get:
 *     summary: Jumlah dataset per sumber data
 *     tags: [Chart]
 *     responses:
 *       200:
 *         description: Data berhasil diambil
 */
router.get('/sources', asyncHandler(getStatsSources));
router.get('/by-source', asyncHandler(getStatsSources));

/**
 * @swagger
 * /api/v1/charts/narrative:
 *   get:
 *     summary: Narasi analytics dinamis berdasarkan filter
 *     tags: [Chart]
 *     parameters:
 *       - in: query
 *         name: tahun
 *         schema:
 *           type: string
 *       - in: query
 *         name: kategoriId
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Narasi berhasil diambil
 */
router.get('/narrative', asyncHandler(getStatsNarrative));

export default router;
