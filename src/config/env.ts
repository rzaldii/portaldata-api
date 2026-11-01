import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  PORT: z
    .string()
    .default('3000')
    .transform((val) => parseInt(val, 10)),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  KAMASUTA_BASE_URL: z.string().url({
    message: 'KAMASUTA_BASE_URL must be a valid URL',
  }),
  KAMASUTA_EMAIL: z.string().min(1, {
    message: 'KAMASUTA_EMAIL is required',
  }),
  KAMASUTA_PASSWORD: z.string().min(1, {
    message: 'KAMASUTA_PASSWORD is required',
  }),
  DATABASE_URL: z.string().min(1, {
    message: 'DATABASE_URL is required',
  }),
  DB_HOST: z.string().default('localhost'),
  DB_PORT: z
    .string()
    .default('5432')
    .transform((val) => parseInt(val, 10)),
  DB_USER: z.string().min(1, { message: 'DB_USER is required' }),
  DB_PASSWORD: z.string().min(1, { message: 'DB_PASSWORD is required' }),
  DB_NAME: z.string().min(1, { message: 'DB_NAME is required' }),

  // Shopee Scraper Configuration
  SHOPEE_SEARCH_QUERIES: z.string().default('UMKM Malang,UMKM Kabupaten Malang,UMKM Jawa Timur'),
  SHOPEE_MAX_PAGES_PER_QUERY: z
    .string()
    .default('50')
    .transform((val) => parseInt(val, 10)),
  SHOPEE_MAX_ITEMS_PER_PAGE: z
    .string()
    .default('20')
    .transform((val) => parseInt(val, 10)),
  SHOPEE_SCRAPE_INTERVAL_HOURS: z
    .string()
    .default('24')
    .transform((val) => parseInt(val, 10)),
  SHOPEE_REQUEST_DELAY_MS: z
    .string()
    .default('2000')
    .transform((val) => parseInt(val, 10)),
  SHOPEE_TIMEOUT_MS: z
    .string()
    .default('60000')
    .transform((val) => parseInt(val, 10)),
  SHOPEE_HEADLESS: z.string().default('true'),
  SHOPEE_STEALTH_MODE: z.string().default('true'),
  SHOPEE_BLOCK_RESOURCES: z.string().default('true'),
  SHOPEE_USER_AGENT: z.string().optional(),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  console.error('Invalid environment variables:');
  console.error(parsedEnv.error.flatten().fieldErrors);
  process.exit(1);
}

export const config = parsedEnv.data;
