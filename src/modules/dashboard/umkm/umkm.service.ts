import { prisma } from '../../../lib/prisma';
import { getImageUrl } from '../../../utils/image';
import type { UmkmProduct, UmkmStore, UmkmProductQuery, UmkmStoreQuery } from './umkm.types';
import { Prisma } from '@prisma/client';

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

  const where: Prisma.UmkmProductWhereInput = {};

  if (query.marketplace && query.marketplace !== 'semua') {
    where.marketplace = {
      equals: query.marketplace,
      mode: 'insensitive',
    };
  }

  if (query.search) {
    where.OR = [
      { productName: { contains: query.search, mode: 'insensitive' } },
      { storeName: { contains: query.search, mode: 'insensitive' } },
    ];
  }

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
