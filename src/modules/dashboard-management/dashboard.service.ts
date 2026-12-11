import { prisma } from '../../lib/prisma';
import { Prisma } from '@prisma/client';
import type { Dashboard, DashboardQuery, PaginatedResponse, CreateDashboardInput, UpdateDashboardInput } from './dashboard.types';
import { getUploadedFileUrl, deleteUploadedFile } from '../../middleware/upload';

type DashboardRecord = Prisma.DashboardGetPayload<null>;

function mapDashboard(inf: DashboardRecord): Dashboard {
  return {
    id: inf.id,
    title: inf.title,
    description: inf.description,
    imagePath: inf.imagePath,
    imageUrl: getUploadedFileUrl(inf.imagePath) ?? '',
    url: inf.url,
    status: inf.status,
    createdAt: inf.createdAt,
    updatedAt: inf.updatedAt,
  };
}

export async function getDashboards(query: DashboardQuery): Promise<PaginatedResponse<Dashboard>> {
  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const perPage = Math.min(100, Math.max(1, parseInt(query.perPage ?? '15', 10)));

  const where: Prisma.DashboardWhereInput = {};

  if (query.status !== undefined) {
    where.status = query.status === 'true';
  }

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: 'insensitive' } },
      { description: { contains: query.search, mode: 'insensitive' } },
    ];
  }

  const orderBy: Prisma.DashboardOrderByWithRelationInput[] = [{ createdAt: 'desc' }];

  const [total, raw] = await Promise.all([
    prisma.dashboard.count({ where }),
    prisma.dashboard.findMany({ where, orderBy, skip: (page - 1) * perPage, take: perPage }),
  ]);

  const dashboards = raw.map(mapDashboard);

  const totalPages = Math.ceil(total / perPage);
  return { data: dashboards, meta: { total, page, perPage, totalPages } };
}

export async function getDashboardById(id: number): Promise<Dashboard | null> {
  const dash = await prisma.dashboard.findUnique({ where: { id } });
  return dash ? mapDashboard(dash) : null;
}

export async function createDashboard(data: CreateDashboardInput, imagePath: string): Promise<Dashboard> {
  const dash = await prisma.dashboard.create({
    data: {
      ...data,
      imagePath,
      status: data.status ?? false,
    },
  });
  return mapDashboard(dash);
}

export async function updateDashboard(id: number, data: UpdateDashboardInput, imagePath?: string): Promise<Dashboard | null> {
  const existing = await prisma.dashboard.findUnique({ where: { id } });
  if (!existing) return null;

  const updateData: Prisma.DashboardUpdateInput = { ...data };
  if (imagePath !== undefined) {
    updateData.imagePath = imagePath;
  }

  const updated = await prisma.dashboard.update({
    where: { id },
    data: {
      ...updateData,
      updatedAt: new Date(),
    },
  });
  return mapDashboard(updated);
}

export async function deleteDashboard(id: number): Promise<boolean> {
  try {
    const existing = await prisma.dashboard.findUnique({ where: { id } });
    if (!existing) return false;

    if (existing.imagePath) {
      deleteUploadedFile(existing.imagePath);
    }

    await prisma.dashboard.delete({ where: { id } });
    return true;
  } catch {
    return false;
  }
}

export async function toggleDashboardStatus(id: number, status: boolean): Promise<Dashboard | null> {
  const existing = await prisma.dashboard.findUnique({ where: { id } });
  if (!existing) return null;

  const updated = await prisma.dashboard.update({
    where: { id },
    data: {
      status,
      updatedAt: new Date(),
    },
  });
  return mapDashboard(updated);
}