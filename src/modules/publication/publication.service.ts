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

  const where: Prisma.PublicationWhereInput = {};

  // Search by fileName
  if (query.search) {
    where.fileName = { contains: query.search, mode: 'insensitive' };
  }

  // Sort options
  let orderBy: Prisma.PublicationOrderByWithRelationInput[] = [{ fileName: 'asc' }];
  switch (query.sort) {
    case 'latest':
      orderBy = [{ createdAt: 'desc' }];
      break;
    case 'oldest':
      orderBy = [{ createdAt: 'asc' }];
      break;
    case 'az':
      orderBy = [{ fileName: 'asc' }];
      break;
    case 'za':
      orderBy = [{ fileName: 'desc' }];
      break;
    default:
      orderBy = [{ createdAt: 'desc' }];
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
  