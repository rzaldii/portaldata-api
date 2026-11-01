export const UMKM_STATUSES = ['candidate', 'verified', 'rejected', 'needs_review'] as const;
export type UmkmStatus = (typeof UMKM_STATUSES)[number];

export const UMKM_SORTS = ['rating_desc', 'rating_asc', 'sold_desc', 'sold_asc'] as const;

export interface UmkmProduct {
  id: number;
  product_url: string;
  image_url: string | null;
  product_name: string;
  price: number;
  rating: number;
  sold_count: number;
  location: string | null;
  store_name: string | null;
  store_id: number | null;
  business_category: string | null;
  kabupaten: string | null;
  kecamatan: string | null;
  umkm_status: UmkmStatus | null;
  marketplace: string;
  source_first_seen_at: Date | null;
  source_last_seen_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface UmkmStore {
  id: number;
  store_url: string;
  image_url: string | null;
  store_name: string;
  rating: number;
  sold_count: number;
  location_text: string | null;
  kabupaten: string | null;
  kecamatan: string | null;
  business_category: string | null;
  umkm_status: UmkmStatus;
  verification_method: string | null;
  verified_at: Date | null;
  verification_source: string | null;
  source_first_seen_at: Date | null;
  source_last_seen_at: Date | null;
  last_checked_at: Date | null;
  is_active: boolean;
  marketplace: string;
  created_at: Date;
  updated_at: Date;
}

export interface UmkmProductQuery {
  page: number;
  perPage: number;
  search?: string;
  marketplace?: string;
  sort: (typeof UMKM_SORTS)[number];
  kabupaten?: string;
  kecamatan?: string;
  category?: string;
  umkmStatus?: UmkmStatus;
}

export interface UmkmStoreQuery {
  page: number;
  perPage: number;
  search?: string;
  marketplace?: string;
  sort: (typeof UMKM_SORTS)[number];
  kabupaten?: string;
  kecamatan?: string;
  category?: string;
  umkmStatus?: UmkmStatus;
}

export interface UmkmSourceStatus {
  source: string;
  status: 'not_configured' | 'running' | 'succeeded' | 'partial' | 'failed' | 'cancelled';
  lastRunAt: string | null;
  lastCompletedAt: string | null;
  dataAsOf: string | null;
}
