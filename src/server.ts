import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';

import { config } from './config/env';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import { swaggerSpec } from './docs/swagger';

import datasetRoutes from './modules/dataset/dataset.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';

const app = express();

// ============================================================
// Security & Parsing Middleware
// ============================================================
app.use(helmet());
app.use(
  cors({
    origin: config.NODE_ENV === 'production' ? ['https://portaldata-ex.vercel.app'] : '*',
    methods: ['GET', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(requestLogger);

// ============================================================
// Swagger Documentation
// ============================================================
app.use(
  '/api-docs',
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec, {
    customSiteTitle: 'PortalData API Docs',
    customCss: '.swagger-ui .topbar { background-color: #1e40af; }',
  })
);

// Expose swagger spec as JSON
app.get('/api-docs.json', (_req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});

app.get('/', (_req, res) => {
  res.json({
    name: 'PortalData Kabupaten Malang API',
    version: '1.0.0',
    status: 'running',
    docs: '/api-docs',
  });
});

// ============================================================
// Health Check
// ============================================================

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check endpoint
 *     tags: [Health]
 *     description: Mengecek status server dan waktu berjalan.
 *     responses:
 *       200:
 *         description: Server berjalan normal
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 uptime:
 *                   type: number
 *                   description: Waktu server berjalan dalam detik
 *                 timestamp:
 *                   type: string
 *                   format: date-time
 *                 environment:
 *                   type: string
 *                   example: development
 */
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    environment: config.NODE_ENV,
  });
});

// ============================================================
// API Routes
// ============================================================
app.use('/api/v1/datasets', datasetRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);

// ============================================================
// 404 Handler
// ============================================================
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint tidak ditemukan',
  });
});

// ============================================================
// Global Error Handler
// ============================================================
app.use(errorHandler);

// ============================================================
// Start Server
// ============================================================
app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`\n🚀 PortalData API berjalan di http://localhost:${config.PORT}`);
  console.log(`📄 Dokumentasi Swagger: http://localhost:${config.PORT}/api-docs`);
  console.log(`💡 Environment: ${config.NODE_ENV}\n`);
});
export default app;
