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
  marketplace: string;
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
  marketplace: string;
  created_at: Date;
  updated_at: Date;
}

export interface UmkmProductQuery {
  page?: string;
  perPage?: string;
  search?: string;
  marketplace?: string;
  sort?: string; // rating_desc, rating_asc, sold_desc, sold_asc
}

export interface UmkmStoreQuery {
  page?: string;
  perPage?: string;
  search?: string;
  marketplace?: string;
  sort?: string; // rating_desc, rating_asc, sold_desc, sold_asc
}

export interface UmkmProductInsightsQuery {
  search?: string;
  marketplace?: string;
}

export interface UmkmProductInsights {
  totals: {
    products: number;
    stores: number;
    soldCount: number;
    averageRating: number;
    averagePrice: number;
  };
  marketplaces: Array<{
    name: string;
    productCount: number;
    soldCount: number;
    averageRating: number;
  }>;
  priceRanges: Array<{ label: string; count: number }>;
  ratingRanges: Array<{ label: string; count: number }>;
  topProducts: Array<{
    id: number;
    name: string;
    soldCount: number;
    marketplace: string;
  }>;
}
