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
        UmkmStore: {
          type: 'object',
          properties: {
            id: { type: 'integer', example: 42 },
            store_url: { type: 'string', format: 'uri' },
            store_name: { type: 'string' },
            image_url: { type: 'string', nullable: true },
            marketplace: { type: 'string', example: 'shopee' },
            umkm_status: { type: 'string', enum: ['candidate', 'verified', 'rejected', 'needs_review'] },
            location_text: { type: 'string', nullable: true },
            kabupaten: { type: 'string', nullable: true },
            kecamatan: { type: 'string', nullable: true },
            business_category: { type: 'string', nullable: true },
            verification_method: { type: 'string', nullable: true },
            verified_at: { type: 'string', format: 'date-time', nullable: true },
            verification_source: { type: 'string', nullable: true },
            source_first_seen_at: { type: 'string', format: 'date-time', nullable: true },
            source_last_seen_at: { type: 'string', format: 'date-time', nullable: true },
            last_checked_at: { type: 'string', format: 'date-time', nullable: true },
            is_active: { type: 'boolean' },
          },
        },
        UmkmProduct: {
          type: 'object',
          properties: {
            id: { type: 'integer' },
            product_url: { type: 'string', format: 'uri' },
            product_name: { type: 'string' },
            price: { type: 'integer' },
            image_url: { type: 'string', nullable: true },
            marketplace: { type: 'string' },
            store_id: { type: 'integer', nullable: true },
            store_name: { type: 'string', nullable: true },
            business_category: { type: 'string', nullable: true },
            kabupaten: { type: 'string', nullable: true },
            kecamatan: { type: 'string', nullable: true },
            umkm_status: { type: 'string', enum: ['candidate', 'verified', 'rejected', 'needs_review'], nullable: true },
          },
        },
        UmkmSourceStatus: {
          type: 'object',
          properties: {
            source: { type: 'string', example: 'shopee' },
            status: { type: 'string', enum: ['not_configured', 'running', 'succeeded', 'partial', 'failed', 'cancelled'] },
            lastRunAt: { type: 'string', format: 'date-time', nullable: true },
            lastCompletedAt: { type: 'string', format: 'date-time', nullable: true },
            dataAsOf: { type: 'string', format: 'date-time', nullable: true },
          },
        },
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
