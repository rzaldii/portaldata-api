import { prisma } from '../../../lib/prisma';
import { getImageUrl } from '../../../utils/image';
import type { UmkmProduct, UmkmStore, UmkmProductQuery, UmkmStoreQuery, UmkmProductInsights, UmkmProductInsightsQuery } from './umkm.types';
import { Prisma } from '@prisma/client';

function buildProductWhere(query: UmkmProductQuery | UmkmProductInsightsQuery): Prisma.UmkmProductWhereInput {
  const where: Prisma.UmkmProductWhereInput = {};
  if (query.marketplace && query.marketplace.toLowerCase() !== 'semua') {
    where.marketplace = { equals: query.marketplace, mode: 'insensitive' };
  }
  if (query.search?.trim()) {
    where.OR = [
      { productName: { contains: query.search.trim(), mode: 'insensitive' } },
      { storeName: { contains: query.search.trim(), mode: 'insensitive' } },
    ];
  }
  return where;
}

interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
  };
}

/**
 * Get paginated list of UMKM products with filters using Prisma
 */
export async function getUmkmProducts(query: UmkmProductQuery): Promise<PaginatedResponse<UmkmProduct>> {
  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const perPage = Math.min(100, Math.max(1, parseInt(query.perPage ?? '20', 10)));
  const sort = query.sort ?? 'rating_desc';

  const where = buildProductWhere(query);

  let orderBy: Prisma.UmkmProductOrderByWithRelationInput[] = [{ rating: 'desc' }, { soldCount: 'desc' }];
  switch (sort) {
    case 'rating_asc':
      orderBy = [{ rating: 'asc' }, { soldCount: 'desc' }];
      break;
    case 'rating_desc':
      orderBy = [{ rating: 'desc' }, { soldCount: 'desc' }];
      break;
    case 'sold_asc':
      orderBy = [{ soldCount: 'asc' }, { rating: 'desc' }];
      break;
    case 'sold_desc':
      orderBy = [{ soldCount: 'desc' }, { rating: 'desc' }];
      break;
  }

  const [total, rawProducts] = await Promise.all([
    prisma.umkmProduct.count({ where }),
    prisma.umkmProduct.findMany({
      where,
      orderBy,
      skip: (page - 1) * perPage,
      take: perPage,
    }),
  ]);

  const products: UmkmProduct[] = rawProducts.map((p) => ({
    id: p.id,
    product_url: p.productUrl,
    image_url: getImageUrl(p.imageUrl),
    product_name: p.productName,
    price: Number(p.price ?? 0),
    rating: p.rating ? Number(p.rating) : 0,
    sold_count: Number(p.soldCount ?? 0),
    location: p.location ?? null,
    store_name: p.storeName ?? null,
    marketplace: p.marketplace ?? 'Tokopedia',
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  }));

  const totalPages = Math.ceil(total / perPage);

  return {
    data: products,
    meta: {
      total,
      page,
      perPage,
      totalPages,
    },
  };
}

/** Aggregate the full filtered catalog for the product dashboard charts. */
export async function getUmkmProductInsights(
  query: UmkmProductInsightsQuery,
): Promise<UmkmProductInsights> {
  const where = buildProductWhere(query);
  const ratedWhere: Prisma.UmkmProductWhereInput = { ...where, rating: { gt: 0 } };
  const pricedWhere: Prisma.UmkmProductWhereInput = { ...where, price: { gt: 0 } };
  const storeWhere: Prisma.UmkmStoreWhereInput = {};
  if (query.marketplace && query.marketplace.toLowerCase() !== 'semua') {
    storeWhere.marketplace = { equals: query.marketplace, mode: 'insensitive' };
  }

  const [productCount, sales, ratings, prices, marketplaceGroups, topRows, storeCount, matchingStores, catalogValues] = await Promise.all([
    prisma.umkmProduct.count({ where }),
    prisma.umkmProduct.aggregate({ where, _sum: { soldCount: true } }),
    prisma.umkmProduct.aggregate({ where: ratedWhere, _avg: { rating: true } }),
    prisma.umkmProduct.aggregate({ where: pricedWhere, _avg: { price: true } }),
    prisma.umkmProduct.groupBy({
      by: ['marketplace'],
      where,
      _count: { _all: true },
      _sum: { soldCount: true },
      _avg: { rating: true },
    }),
    prisma.umkmProduct.findMany({
      where,
      orderBy: [{ soldCount: 'desc' }, { rating: 'desc' }],
      take: 5,
      select: { id: true, productName: true, soldCount: true, marketplace: true },
    }),
    query.search?.trim() ? Promise.resolve(null) : prisma.umkmStore.count({ where: storeWhere }),
    query.search?.trim()
      ? prisma.umkmProduct.findMany({ where, distinct: ['storeName'], select: { storeName: true } })
      : Promise.resolve(null),
    prisma.umkmProduct.findMany({
      where,
      select: { price: true, rating: true },
    }),
  ]);

  // Price and rating snapshots are used for the fixed-range distributions.
  const priceRanges = [
    { label: '< Rp50 rb', count: 0 },
    { label: 'Rp50–100 rb', count: 0 },
    { label: 'Rp100–250 rb', count: 0 },
    { label: 'Rp250–500 rb', count: 0 },
    { label: '≥ Rp500 rb', count: 0 },
  ];
  const ratingRanges = [
    { label: '1–2,9', count: 0 },
    { label: '3–3,9', count: 0 },
    { label: '4–4,4', count: 0 },
    { label: '4,5–4,9', count: 0 },
    { label: '5,0', count: 0 },
  ];

  for (const row of catalogValues) {
    const price = Number(row.price ?? 0);
    if (price > 0) {
      const index = price < 50_000 ? 0 : price < 100_000 ? 1 : price < 250_000 ? 2 : price < 500_000 ? 3 : 4;
      priceRanges[index].count += 1;
    }
    const rating = Number(row.rating ?? 0);
    if (rating > 0) {
      const index = rating < 3 ? 0 : rating < 4 ? 1 : rating < 4.5 ? 2 : rating < 5 ? 3 : 4;
      ratingRanges[index].count += 1;
    }
  }

  return {
    totals: {
      products: productCount,
      stores: matchingStores
        ? matchingStores.filter((row) => row.storeName?.trim()).length
        : storeCount ?? 0,
      soldCount: Number(sales._sum.soldCount ?? 0),
      averageRating: Number(ratings._avg.rating ?? 0),
      averagePrice: Number(prices._avg.price ?? 0),
    },
    marketplaces: marketplaceGroups.map((row) => ({
      name: row.marketplace ?? 'Tidak diketahui',
      productCount: row._count._all,
      soldCount: Number(row._sum.soldCount ?? 0),
      averageRating: Number(row._avg.rating ?? 0),
    })),
    priceRanges,
    ratingRanges,
    topProducts: topRows.map((row) => ({
      id: row.id,
      name: row.productName,
      soldCount: Number(row.soldCount ?? 0),
      marketplace: row.marketplace ?? 'Tidak diketahui',
    })),
  };
}

/**
 * Get paginated list of UMKM stores with filters using Prisma
 */
export async function getUmkmStores(query: UmkmStoreQuery): Promise<PaginatedResponse<UmkmStore>> {
  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const perPage = Math.min(100, Math.max(1, parseInt(query.perPage ?? '20', 10)));
  const sort = query.sort ?? 'rating_desc';

  const where: Prisma.UmkmStoreWhereInput = {};

  if (query.marketplace && query.marketplace !== 'semua') {
    where.marketplace = {
      equals: query.marketplace,
      mode: 'insensitive',
    };
  }

  if (query.search) {
    where.storeName = {
      contains: query.search,
      mode: 'insensitive',
    };
  }

  let orderBy: Prisma.UmkmStoreOrderByWithRelationInput[] = [{ rating: 'desc' }, { soldCount: 'desc' }];
  switch (sort) {
    case 'rating_asc':
      orderBy = [{ rating: 'asc' }, { soldCount: 'desc' }];
      break;
    case 'rating_desc':
      orderBy = [{ rating: 'desc' }, { soldCount: 'desc' }];
      break;
    case 'sold_asc':
      orderBy = [{ soldCount: 'asc' }, { rating: 'desc' }];
      break;
    case 'sold_desc':
      orderBy = [{ soldCount: 'desc' }, { rating: 'desc' }];
      break;
  }

  const [total, rawStores] = await Promise.all([
    prisma.umkmStore.count({ where }),
    prisma.umkmStore.findMany({
      where,
      orderBy,
      skip: (page - 1) * perPage,
      take: perPage,
    }),
  ]);

  const stores: UmkmStore[] = rawStores.map((s) => ({
    id: s.id,
    store_url: s.storeUrl,
    image_url: getImageUrl(s.imageUrl),
    store_name: s.storeName,
    rating: s.rating ? Number(s.rating) : 0,
    sold_count: Number(s.soldCount ?? 0),
    marketplace: s.marketplace ?? 'Tokopedia',
    created_at: s.createdAt,
    updated_at: s.updatedAt,
  }));

  const totalPages = Math.ceil(total / perPage);

  return {
    data: stores,
    meta: {
      total,
      page,
      perPage,
      totalPages,
    },
  };
}
