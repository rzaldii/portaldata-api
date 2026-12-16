import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import path from 'path';
// import swaggerUi from 'swagger-ui-express';

import { config } from './config/env';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import { swaggerSpec } from './docs/swagger';

import datasetRoutes from './modules/dataset/dataset.routes';
import chartRoutes from './modules/chart/chart.routes';
import dashboardRoutes from './modules/dashboard/dashboard.routes';
import dashboardManagementRoutes from './modules/dashboard-management/dashboard.routes';
import publicationRoutes from './modules/publication/publication.routes';
import infographicRoutes from './modules/infographic/infographic.routes';
import adminAuthRoutes from './modules/admin-auth/admin-auth.routes';
import analyticsRoutes from './modules/analytics/analytics.routes';

const app = express();

// Vercel forwards the original client IP through one trusted proxy hop in production.
app.set('trust proxy', config.NODE_ENV === 'production' ? 1 : false);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: false,
  })
);

app.use(
  cors({
    origin: [
      'http://localhost:5173',
      'http://localhost:4173',
      'https://portaldata-ex.vercel.app',
    ],
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
  })
);

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(requestLogger);

// Serve static images
app.use('/static', express.static(path.join(process.cwd(), 'static')));

app.get('/api-docs', (_req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>PortalData API Docs</title>
      <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist/swagger-ui.css" />
    </head>

    <body>
      <div id="swagger-ui"></div>

      <script src="https://unpkg.com/swagger-ui-dist/swagger-ui-bundle.js"></script>
      <script>
        window.onload = () => {
          SwaggerUIBundle({
            url: '/api-docs.json',
            dom_id: '#swagger-ui',
            presets: [
              SwaggerUIBundle.presets.apis
            ],
            layout: "BaseLayout"
          })
        }
      </script>

    </body>
    </html>
  `);
});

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

/**
 * @swagger
 * /health:
 *   get:
 *     summary: Health check
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Service status ok
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 timestamp:
 *                   type: string
 *                 environment:
 *                   type: string
 */

app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: config.NODE_ENV,
  });
});

app.use('/api/v1/publications', publicationRoutes);
app.use('/api/v1/datasets', datasetRoutes);
app.use('/api/v1/charts', chartRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/dashboards', dashboardManagementRoutes);
app.use('/api/v1/infographics', infographicRoutes);
app.use('/api/v1/admin/auth', adminAuthRoutes);
app.use('/api/v1/analytics', analyticsRoutes);

app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint tidak ditemukan',
  });
});

app.use(errorHandler);

export default app;
