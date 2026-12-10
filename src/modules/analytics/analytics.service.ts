import { prisma } from '../../lib/prisma';
import type { PageView, PageViewCreateInput, PageViewStats } from './analytics.types';

export async function createPageView(input: PageViewCreateInput): Promise<PageView> {
  const pageView = await prisma.pageView.create({
    data: {
      path: input.path,
      referrer: input.referrer ?? null,
      userAgent: input.userAgent ?? null,
      ipHash: input.ipHash,
      sessionId: input.sessionId,
    },
  });

  return {
    id: pageView.id,
    path: pageView.path,
    referrer: pageView.referrer,
    user_agent: pageView.userAgent,
    ip_hash: pageView.ipHash,
    session_id: pageView.sessionId,
    created_at: pageView.createdAt,
  };
}

export async function getPageViewStats(): Promise<PageViewStats> {
  const [totalViews, uniqueVisitors, viewsByPath, viewsByDate] = await Promise.all([
    prisma.pageView.count(),
    prisma.pageView.groupBy({
      by: ['sessionId'],
      _count: { sessionId: true },
    }),
    prisma.pageView.groupBy({
      by: ['path'],
      _count: { path: true },
      orderBy: { _count: { path: 'desc' } },
      take: 20,
    }),
    prisma.$queryRaw<Array<{ date: string; count: bigint }>>`
      SELECT DATE("created_at") as date, COUNT(*) as count
      FROM "page_views"
      WHERE "created_at" >= NOW() - INTERVAL '30 days'
      GROUP BY DATE("created_at")
      ORDER BY date DESC
    `,
  ]);

  return {
    totalViews,
    uniqueVisitors: uniqueVisitors.length,
    viewsByPath: viewsByPath.map(v => ({ path: v.path, count: v._count.path })),
    viewsByDate: viewsByDate.map(v => ({ date: v.date, count: Number(v.count) })),
  };
}

export async function getPageViewCount(path: string): Promise<number> {
  return prisma.pageView.count({ where: { path } });
}