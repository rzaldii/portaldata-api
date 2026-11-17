import swaggerJsdoc from 'swagger-jsdoc';
import { config } from '../config/env';
import path from 'path';

function normalizePath(filePath: string): string {
  return filePath.replace(/\\/g, '/');
}

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'PortalData Kabupaten Malang API',
      version: '1.0.0',
      description:
        'Backend for Frontend (BFF) yang menghubungkan PortalData Kabupaten Malang dengan API Kamasuta (Malang Satu Data). Menyediakan endpoint terstruktur untuk dataset, metadata, visualisasi, dan dashboard.',
      contact: {
        name: 'Tim Pengembang PortalData',
      },
    },
    servers: [
      {
        url:
          config.NODE_ENV === 'production'
            ? 'https://portaldata-api.vercel.app'
            : `http://localhost:${config.PORT}`,
        description: config.NODE_ENV === 'production' ? 'Production Server' : 'Development Server',
      },
    ],
    components: {
      schemas: {
        // ── Common ──────────────────────────────────────
        PaginationMeta: {
          type: 'object',
          properties: {
            total: { type: 'integer', example: 100 },
            page: { type: 'integer', example: 1 },
            perPage: { type: 'integer', example: 20 },
            totalPages: { type: 'integer', example: 5 },
          },
        },
        // ── Dataset ─────────────────────────────────────
        DatasetListItem: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            slug: { type: 'string', example: 'jumlah-penduduk-2023-1' },
            judul: { type: 'string', example: 'Jumlah Penduduk Kabupaten Malang 2023' },
            tahun: { type: 'string', example: '2023' },
            sumberData: { type: 'string', example: 'Dinas Kependudukan' },
            opd: { type: 'string', example: 'Dinas Kependudukan dan Pencatatan Sipil' },
          },
        },
        DatasetDetail: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            slug: { type: 'string', example: 'jumlah-penduduk-2023-1' },
            judul: { type: 'string', example: 'Jumlah Penduduk Kabupaten Malang 2023' },
            tahun: { type: 'string', example: '2023' },
            opd: { type: 'string', example: 'Dinas Kependudukan dan Pencatatan Sipil' },
            sumberData: { type: 'string', example: 'Dinas Kependudukan' },
            deskripsi: { type: 'string', example: 'Dataset jumlah penduduk berdasarkan kecamatan' },
            indikator: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  nama: { type: 'string' },
                  satuan: { type: 'string' },
                },
              },
            },
          },
        },
        TableColumn: {
          type: 'object',
          properties: {
            key: { type: 'string', example: 'parameter' },
            label: { type: 'string', example: 'Parameter' },
          },
        },
        TableResponse: {
          type: 'object',
          properties: {
            columns: {
              type: 'array',
              items: { $ref: '#/components/schemas/TableColumn' },
            },
            rows: {
              type: 'array',
              items: { type: 'object' },
              example: [{ no: 1, parameter: 'Kepanjen', nilai: '45000', satuan: 'jiwa' }],
            },
            total: { type: 'integer', example: 33 },
          },
        },
        // ── Metadata ────────────────────────────────────
        MetadataResponse: {
          type: 'object',
          properties: {
            dataset: {
              type: 'object',
              properties: {
                id: { type: 'integer' },
                judul: { type: 'string' },
                tahun: { type: 'string' },
                opd: { type: 'string' },
                sumberData: { type: 'string' },
                deskripsi: { type: 'string' },
              },
            },
            indikator: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  nama: { type: 'string' },
                  satuan: { type: 'string' },
                  deskripsi: { type: 'string' },
                },
              },
            },
            sumberData: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  nama: { type: 'string' },
                  url: { type: 'string' },
                  keterangan: { type: 'string' },
                },
              },
            },
            parameter: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'integer' },
                  nama: { type: 'string' },
                  satuan: { type: 'string' },
                  deskripsi: { type: 'string' },
                },
              },
            },
          },
        },
        // ── Visualization ────────────────────────────────
        ChartResponse: {
          type: 'object',
          properties: {
            chartType: {
              type: 'string',
              enum: ['bar', 'line', 'pie', 'ranking'],
              example: 'bar',
            },
            option: {
              type: 'object',
              description: 'Apache ECharts option object siap digunakan di frontend',
            },
          },
        },
        // ── Error ────────────────────────────────────────
        ErrorResponse: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            message: { type: 'string', example: 'Dataset tidak ditemukan' },
          },
        },
        // ── Infographic ───────────────────────────────────
        Infographic: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            title: { type: 'string', example: 'Infografis Data Kesehatan Kabupaten Malang' },
            description: { type: 'string', example: 'Visualisasi data kesehatan...' },
            imageUrls: {
              type: 'array',
              items: { type: 'string', format: 'uri' },
              example: ['https://example.com/img1.jpg', 'https://example.com/img2.jpg'],
            },
            category: { type: 'string', example: 'Kesehatan' },
            tags: {
              type: 'array',
              items: { type: 'string' },
              example: ['RSUD', 'Puskesmas', 'Tenaga Medis'],
            },
            viewCount: { type: 'integer', example: 1250 },
            isPublished: { type: 'boolean', example: true },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        // ── Admin Auth ────────────────────────────────────
        AdminUser: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 1 },
            email: { type: 'string', format: 'email', example: 'admin@malangkab.go.id' },
            name: { type: 'string', nullable: true, example: 'Admin User' },
            role: { type: 'string', example: 'admin' },
            createdAt: { type: 'string', format: 'date-time' },
            updatedAt: { type: 'string', format: 'date-time' },
          },
        },
        AdminAuthTokens: {
          type: 'object',
          properties: {
            accessToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' },
            refreshToken: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIs...' },
          },
        },
      },
    },
  },
  apis: [
    normalizePath(path.resolve(process.cwd(), 'src/**/*.routes.ts')),

    normalizePath(path.resolve(process.cwd(), 'src/app.ts')),

    normalizePath(path.resolve(process.cwd(), 'src/server.ts')),

    normalizePath(path.resolve(process.cwd(), 'dist/**/*.routes.js')),

    normalizePath(path.resolve(process.cwd(), 'dist/app.js')),

    normalizePath(path.resolve(process.cwd(), 'dist/server.js')),
  ],
};

export const swaggerSpec = swaggerJsdoc(options);
