import { prisma } from '../../lib/prisma';
import { Prisma } from '@prisma/client';
import type { Publication, PublicationQuery } from './publication.types';

interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
  };
}

export async function getPublications(query: PublicationQuery): Promise<PaginatedResponse<Publication>> {
  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const perPage = Math.min(100, Math.max(1, parseInt(query.perPage ?? '20', 10)));
  const sort = query.sort ?? 'date_desc';

  const where: Prisma.PublicationWhereInput = {};

  if (query.search) {
    where.fileName = { contains: query.search, mode: 'insensitive' };
  }

  let orderBy: Prisma.PublicationOrderByWithRelationInput[] = [{ createdAt: 'desc' }];
  switch (sort) {
    case 'name_asc':
      orderBy = [{ fileName: 'asc' }];
      break;
    case 'name_desc':
      orderBy = [{ fileName: 'desc' }];
      break;
    case 'date_asc':
      orderBy = [{ createdAt: 'asc' }];
      break;
    case 'date_desc':
      orderBy = [{ createdAt: 'desc' }];
      break;
  }

  const [total, raw] = await Promise.all([
    prisma.publication.count({ where }),
    prisma.publication.findMany({ where, orderBy, skip: (page - 1) * perPage, take: perPage }),
  ]);

  const publications = raw.map(p => ({
    id: p.id,
    file_name: p.fileName,
    file_url: p.fileUrl,
    created_at: p.createdAt,
    updated_at: p.updatedAt,
  }));

  const totalPages = Math.ceil(total / perPage);
  return { data: publications, meta: { total, page, perPage, totalPages } };
}
