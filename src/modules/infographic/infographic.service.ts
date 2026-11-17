import { prisma } from '../../lib/prisma';
import { Prisma } from '@prisma/client';
import type { Infographic, InfographicQuery, PaginatedResponse } from './infographic.types';

function mapInfographic(inf: any): Infographic {
  return {
    id: inf.id,
    title: inf.title,
    description: inf.description,
    imageUrls: inf.imageUrls,
    category: inf.category,
    tags: inf.tags,
    viewCount: inf.viewCount,
    isPublished: inf.isPublished,
    createdAt: inf.createdAt,
    updatedAt: inf.updatedAt,
  };
}

export async function getInfographics(query: InfographicQuery): Promise<PaginatedResponse<Infographic>> {
  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const perPage = Math.min(100, Math.max(1, parseInt(query.perPage ?? '12', 10)));

  const where: Prisma.InfographicWhereInput = {};

  if (query.isPublished !== undefined) {
    where.isPublished = query.isPublished === 'true';
  } else {
    // Default to only published for public API
    where.isPublished = true;
  }

  if (query.category) {
    where.category = query.category;
  }

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
      { tags: { hasSome: [query.search] } },
    ];
  }

  const orderBy: Prisma.InfographicOrderByWithRelationInput[] = [{ createdAt: 'desc' }];

  const [total, raw] = await Promise.all([
    prisma.infographic.count({ where }),
    prisma.infographic.findMany({ where, orderBy, skip: (page - 1) * perPage, take: perPage }),
  ]);

  const infographics = raw.map(mapInfographic);

  const totalPages = Math.ceil(total / perPage);
  return { data: infographics, meta: { total, page, perPage, totalPages } };
}

export async function getInfographicById(id: number): Promise<Infographic | null> {
  const inf = await prisma.infographic.findUnique({ where: { id } });
  return inf ? mapInfographic(inf) : null;
}

export async function createInfographic(data: Omit<Infographic, 'id' | 'createdAt' | 'updatedAt' | 'viewCount'>): Promise<Infographic> {
  const inf = await prisma.infographic.create({
    data: {
      ...data,
      viewCount: 0,
    },
  });
  return mapInfographic(inf);
}

export async function updateInfographic(id: number, data: Partial<Omit<Infographic, 'id' | 'createdAt'>>): Promise<Infographic | null> {
  const inf = await prisma.infographic.findUnique({ where: { id } });
  if (!inf) return null;

  const updated = await prisma.infographic.update({
    where: { id },
    data: {
      ...data,
      updatedAt: new Date(),
    },
  });
  return mapInfographic(updated);
}

export async function deleteInfographic(id: number): Promise<boolean> {
  try {
    await prisma.infographic.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}

export async function incrementViewCount(id: number): Promise<void> {
  await prisma.infographic.update({
    where: { id },
    data: { viewCount: { increment: 1 } },
  });
}