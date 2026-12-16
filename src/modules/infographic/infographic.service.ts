import { Buffer } from 'node:buffer';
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

function getStoredImageIds(urls: string[]): string[] {
  return [...new Set(urls.flatMap((url) => {
    const match = url.match(/\/infographics\/images\/([0-9a-f-]{36})(?:[?#]|$)/i);
    return match ? [match[1]] : [];
  }))];
}

async function deleteUnreferencedImageIds(client: Prisma.TransactionClient, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const infographics = await client.infographic.findMany({ select: { imageUrls: true } });
  const referencedIds = new Set(getStoredImageIds(infographics.flatMap((infographic) => infographic.imageUrls)));
  const unreferencedIds = ids.filter((id) => !referencedIds.has(id));
  if (unreferencedIds.length) {
    await client.infographicImage.deleteMany({ where: { id: { in: unreferencedIds } } });
  }
}

export async function createInfographicImage(image: {
  id: string;
  fileName: string;
  mimeType: string;
  data: Buffer;
}): Promise<void> {
  await prisma.infographicImage.create({ data: image });
}

export async function getInfographicImage(id: string) {
  return prisma.infographicImage.findUnique({ where: { id } });
}

export async function deleteInfographicImagesByUrls(urls: string[]): Promise<void> {
  const ids = getStoredImageIds(urls);
  await deleteUnreferencedImageIds(prisma, ids);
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
  const inf = await prisma.infographic.findFirst({ where: { id, isPublished: true } });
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

  const updated = await prisma.$transaction(async (transaction) => {
    const next = await transaction.infographic.update({
      where: { id },
      data: {
        ...data,
        updatedAt: new Date(),
      },
    });

    const oldImageIds = getStoredImageIds(inf.imageUrls);
    const retainedImageIds = new Set(getStoredImageIds(next.imageUrls));
    const removedImageIds = oldImageIds.filter((imageId) => !retainedImageIds.has(imageId));
    await deleteUnreferencedImageIds(transaction, removedImageIds);

    return next;
  });
  return mapInfographic(updated);
}

export async function deleteInfographic(id: number): Promise<boolean> {
  try {
    const infographic = await prisma.infographic.findUnique({ where: { id } });
    if (!infographic) return false;
    const imageIds = getStoredImageIds(infographic.imageUrls);
    await prisma.$transaction(async (transaction) => {
      await transaction.infographic.delete({ where: { id } });
      await deleteUnreferencedImageIds(transaction, imageIds);
    });
    return true;
  } catch {
    return false;
  }
}

export async function incrementViewCount(id: number, ipHash: string): Promise<number | null> {
  return prisma.$transaction(async (transaction) => {
    const published = await transaction.infographic.findFirst({
      where: { id, isPublished: true },
      select: { id: true },
    });
    if (!published) return null;

    const inserted = await transaction.infographicView.createMany({
      data: { infographicId: id, ipHash },
      skipDuplicates: true,
    });

    if (inserted.count === 1) {
      const updated = await transaction.infographic.update({
        where: { id },
        data: { viewCount: { increment: 1 } },
        select: { viewCount: true },
      });
      return updated.viewCount;
    }

    const current = await transaction.infographic.findUnique({
      where: { id },
      select: { viewCount: true },
    });
    return current?.viewCount ?? null;
  });
}
