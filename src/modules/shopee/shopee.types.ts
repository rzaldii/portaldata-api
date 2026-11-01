// ============================================================
// Raw Shopee Scraped Data Types
// ============================================================

// Search results page item
export interface ShopeeSearchItem {
  itemid: number;
  shopid: number;
  name: string;
  shop_name?: string;
  shop_rating_star?: number;
  product_url?: string;
  price: number; // in raw units (100000 = Rp 100.000)
  price_min?: number;
  price_max?: number;
  price_before_discount?: number;
  show_discount?: boolean;
  discount?: string;
  rating_star?: number;
  rating_star_wide?: number;
  rating_count?: number[];
  liked_count?: number;
  item_status?: string;
  is_adult?: boolean;
  is_official_shop?: boolean;
  is_preferred_plus_seller?: boolean;
  shop_location?: string;
  image: string;
  images?: string[];
  video_info_list?: unknown[];
  label_ids?: number[];
  is_cc_installment_payment_eligible?: boolean;
  is_non_cc_installment_payment_eligible?: boolean;
  show_official_shop_label_in_title?: boolean;
  show_free_shipping?: boolean;
  badge?: string;
  flags?: number;
  raw_discount?: number;
  price_with_discount?: number;
  historical_sold?: number;
  sold?: number;
}

// Search results response
export interface ShopeeSearchResponse {
  items: ShopeeSearchItem[];
  total_count: number;
  has_more: boolean;
  next_offset?: number;
}

// Shop/Store detail from search or shop page
export interface ShopeeShopInfo {
  shopid: number;
  name: string;
  account?: {
    username: string;
    portrait: string;
  };
  place?: string;
  description?: string;
  is_official_shop?: boolean;
  is_shopee_verified?: boolean;
  rating_star?: number;
  rating_normal?: number;
  rating_bad?: number;
  rating_good?: number;
  response_rate?: string;
  response_time?: string;
  follower_count?: number;
  following_count?: number;
  item_count?: number;
  ctime?: number;
  status?: number;
  is_vacation?: boolean;
  vacation?: {
    is_vacation: boolean;
    vacation_text: string;
  };
  shop_location?: string;
  username?: string;
}

// Product detail from API
export interface ShopeeProductDetail {
  itemid: number;
  shopid: number;
  name: string;
  description: string;
  price: number;
  price_min: number;
  price_max: number;
  price_before_discount: number;
  show_discount: boolean;
  discount: string;
  raw_discount: number;
  price_with_discount: number;
  rating_star: number;
  rating_star_wide: number;
  rating_count: number[];
  liked_count: number;
  view_count: number;
  historical_sold: number;
  stock: number;
  sold: number;
  is_adult: boolean;
  is_official_shop: boolean;
  is_preferred_plus_seller: boolean;
  shop_location: string;
  images: string[];
  video_info_list: unknown[];
  label_ids: number[];
  ctime: number;
  item_status: string;
  has_lowest_price_guarantee: boolean;
  show_free_shipping: boolean;
  badge: string;
  attributes: ShopeeAttribute[];
  categories: ShopeeCategory[];
  brand?: ShopeeBrand;
  shop_name?: string;
}

export interface ShopeeAttribute {
  attribute_id: number;
  name: string;
  value: string;
}

export interface ShopeeCategory {
  catid: number;
  display_name: string;
}

export interface ShopeeBrand {
  brandid: number;
  name: string;
  origin: string;
}

// Normalized types matching our database schema
export interface NormalizedShopeeStore {
  source_store_id: string; // shopee:{shopid}
  store_url: string;
  image_url: string | null;
  store_name: string;
  rating: number;
  sold_count: number;
  location_text: string | null;
  kabupaten: string | null;
  kecamatan: string | null;
  business_category: string | null;
  umkm_status: 'candidate' | 'verified' | 'rejected';
  marketplace: 'shopee';
  source_first_seen_at: Date;
  source_last_seen_at: Date;
  last_checked_at: Date;
  is_active: boolean;
}

export interface NormalizedShopeeProduct {
  source_product_id: string; // shopee:{itemid}
  store_source_id: string; // shopee:{shopid}
  product_url: string;
  image_url: string | null;
  product_name: string;
  price: number; // in IDR
  rating: number;
  sold_count: number;
  location: string | null;
  kabupaten: string | null;
  kecamatan: string | null;
  business_category: string | null;
  umkm_status: 'candidate' | 'verified' | 'rejected';
  marketplace: 'shopee';
  source_first_seen_at: Date;
  source_last_seen_at: Date;
}

// Scraper configuration types
export interface ShopeeScraperConfig {
  maxPagesPerQuery: number;
  scrapeIntervalHours: number;
  concurrencyLimit: number;
  requestDelayMs: number;
  timeoutMs: number;
  headless: boolean;
  stealthMode: boolean;
  blockResources: boolean;
  maxItemsPerPage?: number;
}

export interface ShopeeSearchQuery {
  keyword: string;
  page: number;
  limit: number;
  sortBy?: 'relevancy' | 'sales' | 'price_asc' | 'price_desc' | 'ctime' | 'rating';
  filter?: {
    minPrice?: number;
    maxPrice?: number;
    location?: string;
    shopType?: 'all' | 'official' | 'preferred';
  };
}

// Ingestion run tracking
export interface ShopeeIngestionRun {
  id?: number;
  source: 'shopee';
  search_query: string;
  status: 'running' | 'succeeded' | 'partial' | 'failed' | 'cancelled';
  started_at: Date;
  finished_at: Date | null;
  pages_scraped: number;
  stores_found: number;
  products_found: number;
  stores_upserted: number;
  products_upserted: number;
  error_message: string | null;
  last_scraped_page: number;
  checkpoint_data: Record<string, unknown> | null;
}