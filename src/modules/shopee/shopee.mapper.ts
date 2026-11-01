// ============================================================
// Shopee Data Mapper
// Normalizes raw scraped Shopee data to UmkmStore/UmkmProduct types
// Pattern inspired by dataset.mapper.ts
// ============================================================

import {
  ShopeeSearchItem,
  ShopeeShopInfo,
  ShopeeProductDetail,
  NormalizedShopeeStore,
  NormalizedShopeeProduct,
} from './shopee.types';
import type { UmkmStore, UmkmProduct } from '../dashboard/umkm/umkm.types';

// ============================================================
// Geography Helpers
// ============================================================

/**
 * Extract kabupaten/kecamatan from location string
 * Shopee location format: "Kabupaten Malang, Jawa Timur" or "Kecamatan Lowokwaru, Malang"
 */
export function parseLocation(location: string | null | undefined): { kabupaten: string | null; kecamatan: string | null } {
  if (!location) return { kabupaten: null, kecamatan: null };

  const lower = location.toLowerCase();
  const parts = location.split(',').map(p => p.trim());

  let kabupaten: string | null = null;
  let kecamatan: string | null = null;

  // Common patterns for Kabupaten Malang area
  const kabupatenKeywords = ['kabupaten malang', 'kab. malang', 'malang raya'];
  const kecamatanKeywords = [
    'kecamatan lowokwaru', 'kecamatan blimbing', 'kecamatan kedungkandang',
    'kecamatan sukun', 'kecamatan klojen', 'kecamatan pakis', 'kecamatan jabung',
    'kecamatan lawang', 'kecamatan singosari', 'kecamatan karangploso',
    'kecamatan dau', 'kecamatan pujon', 'kecamatan tutur', 'kecamatan ngantang',
    'kecamatan kasembon', 'kecamatan kepanjen', 'kecamatan sondong',
    'kecamatan wajak', 'kecamatan tajinan', 'kecamatan turen', 'kecamatan kalipare',
    'kecamatan pagak', 'kecamatan bantur', 'kecamatan gedangan', 'kecamatan pagelaran',
    'kecamatan donomulyo', 'kecamatan kalipare', 'kecamatan bantur', 'kecamatan gedangan',
  ];

  // Check for kabupaten
  for (const part of parts) {
    const lowerPart = part.toLowerCase();
    if (kabupatenKeywords.some(k => lowerPart.includes(k))) {
      kabupaten = 'Malang';
      break;
    }
    if (lowerPart.startsWith('kabupaten ') || lowerPart.startsWith('kab. ')) {
      kabupaten = part.replace(/^kabupaten\s+/i, '').replace(/^kab\.\s+/i, '').trim();
      break;
    }
  }

  // Check for kecamatan
  for (const part of parts) {
    const lowerPart = part.toLowerCase();
    if (kecamatanKeywords.some(k => lowerPart.includes(k))) {
      kecamatan = part.replace(/^kecamatan\s+/i, '').trim();
      break;
    }
    if (lowerPart.startsWith('kecamatan ')) {
      kecamatan = part.replace(/^kecamatan\s+/i, '').trim();
      break;
    }
  }

  // If we have "Malang" as location but no specific kabupaten, assume Kabupaten Malang
  if (!kabupaten && (lower.includes('malang') || lower.includes('jawa timur'))) {
    kabupaten = 'Malang';
  }

  return { kabupaten, kecamatan };
}

/**
 * Categorize business based on product/shop name and category
 */
export function categorizeBusiness(productName: string, shopName: string, shopeeCategory?: string): string {
  const text = `${productName} ${shopName} ${shopeeCategory ?? ''}`.toLowerCase();

  // UMKM categories based on common Indonesian classifications
  const categories: Record<string, string[]> = {
    'Makanan & Minuman': ['makanan', 'minuman', 'snack', 'kue', 'roti', 'kopi', 'teh', 'jus', 'makanan ringan', 'cemilan', 'bakso', 'soto', 'nasi', 'ayam', 'ikan', 'seafood', 'kuliner', 'catering', 'rumah makan', 'warung'],
    'Fashion & Aksesoris': ['fashion', 'pakaian', 'baju', 'celana', 'rok', 'dress', 'kaos', 'kemeja', 'jaket', 'sepatu', 'tas', 'dompet', 'aksesoris', 'kalung', 'cincin', 'gelang', 'anting', 'hijab', 'kerudung', 'busana', 'muslim', 'batik', 'tenun'],
    'Kesehatan & Kecantikan': ['kesehatan', 'kecantikan', 'skincare', 'kosmetik', 'makeup', 'sabun', 'shampoo', 'body lotion', 'parfum', 'minyak', 'herbal', 'jamu', 'suplemen', 'vitamin', 'obat', 'apotek', 'klinik', 'rumah sakit'],
    'Rumah Tangga': ['rumah tangga', 'perlengkapan', 'alat', 'masak', 'dapur', 'furniture', 'meja', 'kursi', 'lemari', 'tempat tidur', 'kasur', 'sprei', 'handuk', 'sapu', 'pel', 'ember', 'deterjen', 'pembersih'],
    'Elektronik & Gadget': ['elektronik', 'gadget', 'hp', 'handphone', 'smartphone', 'laptop', 'komputer', 'tablet', 'headset', 'speaker', 'charger', 'kabel', 'powerbank', 'kamera', 'tv', 'ac', 'kulkas', 'mesin cuci'],
    'Olahraga & Hobi': ['olahraga', 'sport', 'fitness', 'gym', 'yoga', 'sepeda', 'bola', 'raket', 'badminton', 'renang', 'hobi', 'mainan', 'game', 'koleksi', 'figure', 'model', 'rc', 'drone'],
    'Otomotif': ['otomotif', 'motor', 'mobil', 'sparepart', 'oli', 'ban', 'aki', 'helm', 'jaket racing', 'racing', 'bengkel', 'servis', 'cuci mobil'],
    'Pendidikan & Buku': ['pendidikan', 'buku', 'novel', 'komik', 'majelah', 'koran', 'majalah', 'belajar', 'kursus', 'les', 'bimbel', 'sekolah', 'universitas', 'akademik', 'jurnal', 'skripsi', 'thesis'],
    'Hewan Peliharaan': ['hewan', 'peliharaan', 'anjing', 'kucing', 'burung', 'ikan hias', 'aquarium', 'pakan', 'kandang', 'aksesoris hewan', 'vet', 'klinik hewan', 'grooming'],
    'Jasa & Layanan': ['jasa', 'layanan', 'service', 'servis', 'repair', 'perbaikan', 'instalasi', 'pemasangan', 'desain', 'grafis', 'foto', 'video', 'edit', 'terjemah', 'content', 'marketing', 'iklan', 'website', 'aplikasi', 'software', 'programming', 'coding', 'konsultasi', 'hukum', 'akuntan', 'notaris', 'arsip', 'surat', 'legal'],
    'Pertanian & Peternakan': ['pertanian', 'peternakan', 'perikanan', 'hutan', 'tanaman', 'padi', 'jagung', 'kelapa', 'kelapa sawit', 'karet', 'tebu', 'sayur', 'buah', 'herbal', 'organik', 'pupuk', 'bibit', 'benih', 'tani', 'petani', 'ternak', 'sapi', 'kambing', 'domba', 'ayam', 'bebek', 'itik'],
    'Kerajinan & Seni': ['kerajinan', 'seni', 'ukir', 'anyaman', 'batik', 'tenun', 'gerabah', 'keramik', 'kayu', 'bambu', 'rotan', 'pandai besi', 'perak', 'emas', 'permata', 'souvenir', 'oleh-oleh', 'khas', 'daerah', 'tradisional', 'budaya'],
  };

  for (const [category, keywords] of Object.entries(categories)) {
    if (keywords.some(k => text.includes(k))) {
      return category;
    }
  }

  return 'Lainnya';
}

// ============================================================
// Store Mapper
// ============================================================

/**
 * Map Shopee search item + shop info to NormalizedShopeeStore
 */
export function mapSearchItemToStore(
  item: ShopeeSearchItem,
  shopInfo?: ShopeeShopInfo | null
): NormalizedShopeeStore {
  const location = shopInfo?.place ?? item.shop_location ?? null;
  const { kabupaten, kecamatan } = parseLocation(location);

  const shopName = shopInfo?.name && !/^Shop \d+$/.test(shopInfo.name)
    ? shopInfo.name
    : item.shop_name;
  const businessCategory = categorizeBusiness(item.name, shopName ?? '', shopInfo?.description);

  return {
    source_store_id: `shopee:${item.shopid}`,
    store_url: `https://shopee.co.id/shop/${item.shopid}`,
    image_url: item.image || null,
    store_name: shopName ?? '',
    rating: shopInfo?.rating_star ?? item.shop_rating_star ?? 0,
    sold_count: 0,
    location_text: location,
    kabupaten,
    kecamatan,
    business_category: businessCategory,
    umkm_status: 'candidate' as const,
    marketplace: 'shopee' as const,
    source_first_seen_at: new Date(),
    source_last_seen_at: new Date(),
    last_checked_at: new Date(),
    is_active: true,
  };
}

/**
 * Map ShopeeShopInfo to NormalizedShopeeStore (more detailed)
 */
export function mapShopInfoToStore(shopInfo: ShopeeShopInfo): NormalizedShopeeStore {
  const location = shopInfo.shop_location ?? shopInfo.place ?? null;
  const { kabupaten, kecamatan } = parseLocation(location);

  const businessCategory = categorizeBusiness('', shopInfo.name, shopInfo.description);

  return {
    source_store_id: `shopee:${shopInfo.shopid}`,
    store_url: `https://shopee.co.id/shop/${shopInfo.shopid}`,
    image_url: shopInfo.account?.portrait ?? null,
    store_name: shopInfo.name,
    rating: shopInfo.rating_star ?? 0,
    sold_count: shopInfo.item_count ?? 0,
    location_text: location,
    kabupaten,
    kecamatan,
    business_category: businessCategory,
    umkm_status: 'candidate' as const,
    marketplace: 'shopee' as const,
    source_first_seen_at: shopInfo.ctime ? new Date(shopInfo.ctime * 1000) : new Date(),
    source_last_seen_at: new Date(),
    last_checked_at: new Date(),
    is_active: true,
  };
}

/**
 * Convert NormalizedShopeeStore to database UmkmStore (for upsert)
 */
export function toUmkmStore(normalized: NormalizedShopeeStore): Partial<UmkmStore> {
  return {
    store_url: normalized.store_url,
    image_url: normalized.image_url,
    store_name: normalized.store_name,
    rating: normalized.rating,
    sold_count: normalized.sold_count,
    location_text: normalized.location_text,
    kabupaten: normalized.kabupaten,
    kecamatan: normalized.kecamatan,
    business_category: normalized.business_category,
    umkm_status: normalized.umkm_status,
    marketplace: normalized.marketplace,
    source_first_seen_at: normalized.source_first_seen_at,
    source_last_seen_at: normalized.source_last_seen_at,
    last_checked_at: normalized.last_checked_at,
    is_active: normalized.is_active,
  };
}

// ============================================================
// Product Mapper
// ============================================================

/**
 * Map Shopee search item to NormalizedShopeeProduct
 */
export function mapSearchItemToProduct(
  item: ShopeeSearchItem,
  storeSourceId: string
): NormalizedShopeeProduct {
  const location = item.shop_location ?? null;
  const { kabupaten, kecamatan } = parseLocation(location);

  const businessCategory = categorizeBusiness(item.name, '', '');

  return {
    source_product_id: `shopee:${item.itemid}`,
    store_source_id: storeSourceId,
    product_url: item.product_url ?? `https://shopee.co.id/product/${item.shopid}/${item.itemid}`,
    image_url: item.image || null,
    product_name: item.name,
    price: item.price, // Already in IDR from scraper
    rating: item.rating_star ?? 0,
    sold_count: item.historical_sold ?? item.sold ?? 0,
    location,
    kabupaten,
    kecamatan,
    business_category: businessCategory,
    umkm_status: 'candidate' as const,
    marketplace: 'shopee' as const,
    source_first_seen_at: new Date(),
    source_last_seen_at: new Date(),
  };
}

/**
 * Map ShopeeProductDetail to NormalizedShopeeProduct (more detailed)
 */
export function mapProductDetailToProduct(
  product: ShopeeProductDetail,
  storeSourceId: string
): NormalizedShopeeProduct {
  const location = product.shop_location ?? null;
  const { kabupaten, kecamatan } = parseLocation(location);

  // Get category from Shopee categories
  const shopeeCategory = product.categories?.[0]?.display_name ?? '';
  const businessCategory = categorizeBusiness(product.name, '', shopeeCategory);

  return {
    source_product_id: `shopee:${product.itemid}`,
    store_source_id: storeSourceId,
    product_url: `https://shopee.co.id/product/${product.shopid}/${product.itemid}`,
    image_url: product.images?.[0] ?? null,
    product_name: product.name,
    price: product.price,
    rating: product.rating_star ?? 0,
    sold_count: product.sold ?? product.historical_sold ?? 0,
    location,
    kabupaten,
    kecamatan,
    business_category: businessCategory,
    umkm_status: 'candidate' as const,
    marketplace: 'shopee' as const,
    source_first_seen_at: product.ctime ? new Date(product.ctime * 1000) : new Date(),
    source_last_seen_at: new Date(),
  };
}

/**
 * Convert NormalizedShopeeProduct to database UmkmProduct (for upsert)
 */
export function toUmkmProduct(normalized: NormalizedShopeeProduct): Partial<UmkmProduct> {
  return {
    product_url: normalized.product_url,
    image_url: normalized.image_url,
    product_name: normalized.product_name,
    price: normalized.price,
    rating: normalized.rating,
    sold_count: normalized.sold_count,
    location: normalized.location,
    kabupaten: normalized.kabupaten,
    kecamatan: normalized.kecamatan,
    business_category: normalized.business_category,
    umkm_status: normalized.umkm_status,
    marketplace: normalized.marketplace,
    source_first_seen_at: normalized.source_first_seen_at,
    source_last_seen_at: normalized.source_last_seen_at,
  };
}

// ============================================================
// Batch Mappers
// ============================================================

/**
 * Map array of search items to stores (deduplicated by shopid)
 */
export function mapSearchItemsToStores(items: ShopeeSearchItem[]): NormalizedShopeeStore[] {
  const storeMap = new Map<number, ShopeeSearchItem>();

  // Keep first occurrence of each shop
  for (const item of items) {
    if (!storeMap.has(item.shopid)) {
      storeMap.set(item.shopid, item);
    }
  }

  return Array.from(storeMap.values()).map(item => mapSearchItemToStore(item));
}

/**
 * Map array of search items to products
 */
export function mapSearchItemsToProducts(
  items: ShopeeSearchItem[],
  storeSourceIdMap: Map<number, string> // shopid -> source_store_id
): NormalizedShopeeProduct[] {
  return items.map(item => {
    const storeSourceId = storeSourceIdMap.get(item.shopid) ?? `shopee:${item.shopid}`;
    return mapSearchItemToProduct(item, storeSourceId);
  });
}

// ============================================================
// Validation
// ============================================================

/**
 * Validate normalized store has required fields
 */
export function validateStore(store: NormalizedShopeeStore): string[] {
  const errors: string[] = [];
  if (!store.source_store_id) errors.push('Missing source_store_id');
  if (!store.store_name || /^Shop \d+$/.test(store.store_name)) errors.push('Missing store_name');
  if (!store.store_url) errors.push('Missing store_url');
  return errors;
}

/**
 * Validate normalized product has required fields
 */
export function validateProduct(product: NormalizedShopeeProduct): string[] {
  const errors: string[] = [];
  if (!product.source_product_id) errors.push('Missing source_product_id');
  if (!product.store_source_id) errors.push('Missing store_source_id');
  if (!product.product_name) errors.push('Missing product_name');
  if (!product.product_url) errors.push('Missing product_url');
  if (product.price < 0) errors.push('Invalid price');
  return errors;
}