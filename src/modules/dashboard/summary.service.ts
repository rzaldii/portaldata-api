import { prisma } from '../../lib/prisma';
import { getAllDatasets, getKategoriList } from '../dataset/dataset.service';
import { getPageViewStats } from '../analytics/analytics.service';
import type { DatasetListItem } from '../dataset/dataset.types';

export interface SummaryStats {
  totalVisitors: number;
  totalDatasets: number;
  totalPublications: number;
  totalCategories: number;
}

export async function getSummaryStats(): Promise<SummaryStats> {
  const [visitorStats, datasets, categories, publications] = await Promise.all([
    getPageViewStats(),
    getAllDatasets(),
    getKategoriList(),
    prisma.publication.count(),
  ]);

  return {
    totalVisitors: visitorStats.uniqueVisitors,
    totalDatasets: datasets.length,
    totalPublications: publications,
    totalCategories: categories.length,
  };
}

export interface LatestDatasetItem {
  id: number;
  slug: string;
  judul: string;
  opd: string;
  tahun: string;
  kategori: string;
  kategoriId: number | null;
  sumberData: string;
}

export async function getLatestDatasets(limit: number = 5): Promise<LatestDatasetItem[]> {
  const datasets = await getAllDatasets();

  // Sort by latest (tahun desc, id desc)
  const sorted = [...datasets].sort((a: DatasetListItem, b: DatasetListItem) => {
    const tahunA = Number(a.tahun) || 0;
    const tahunB = Number(b.tahun) || 0;
    if (tahunA !== tahunB) return tahunB - tahunA;
    return Number(b.id) - Number(a.id);
  });

  return sorted.slice(0, limit).map(item => ({
    id: item.id,
    slug: item.slug,
    judul: item.judul,
    opd: item.opd,
    tahun: String(item.tahun),
    kategori: item.kategori,
    kategoriId: item.kategoriId,
    sumberData: item.sumberData,
  }));
}