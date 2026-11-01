// ============================================================
// UMKM Ingestion Types
// ============================================================

export interface IngestionRun {
  id?: number;
  source: 'tokopedia' | 'shopee' | 'manual';
  search_query?: string;
  status: 'running' | 'succeeded' | 'partial' | 'failed' | 'cancelled';
  started_at: Date;
  finished_at: Date | null;
  pages_scraped: number;
  stores_found: number;
  products_found: number;
  stores_upserted: number;
  products_upserted: number;
  stores_updated: number;
  products_updated: number;
  error_message: string | null;
  last_scraped_page: number;
  checkpoint_data: Record<string, unknown> | null;
}

export interface IngestionCheckpoint {
  search_query: string;
  last_page: number;
  last_scraped_at: Date;
  stores_processed: string[]; // source_store_ids
  products_processed: string[]; // source_product_ids
  [key: string]: unknown; // Index signature for Record<string, unknown> compatibility
}

export interface IngestionStats {
  total_runs: number;
  successful_runs: number;
  failed_runs: number;
  last_run: IngestionRun | null;
  last_successful_run: IngestionRun | null;
  total_stores_upserted: number;
  total_products_upserted: number;
  avg_duration_ms: number;
}

export interface IngestionConfig {
  maxPagesPerQuery: number;
  scrapeIntervalHours: number;
  concurrencyLimit: number;
  requestDelayMs: number;
  timeoutMs: number;
  headless: boolean;
  stealthMode: boolean;
  blockResources: boolean;
}

import { config } from '../../../../config/env';

export const DEFAULT_INGESTION_CONFIG: IngestionConfig = {
  maxPagesPerQuery: 50,
  scrapeIntervalHours: 24,
  concurrencyLimit: 1,
  requestDelayMs: 2000,
  timeoutMs: 60000,
  headless: config.SHOPEE_HEADLESS !== 'false',
  stealthMode: true,
  blockResources: true,
};