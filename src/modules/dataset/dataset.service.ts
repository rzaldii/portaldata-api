import fs from 'fs';
import path from 'path';
import type { AxiosResponse } from 'axios';
import kamasutaClient from '../kamasuta/kamasuta.client';
import { cache, CacheTTL } from '../../config/cache';
import { mapJudulToListItem, mapJudulToDetail, mapNilaiToTable } from './dataset.mapper';
import { createNotFoundError } from '../../utils/response';
import { extractIdFromSlug } from '../../utils/slugify';
import type {
  KamasutaJudulListResponse,
  KamasutaJudulDetail,
  KamasutaNilaiPerJudulResponse,
  KamasutaJudulItem,
  KamasutaJenisDataResponse,
  KamasutaJenisDataItem,
} from '../kamasuta/kamasuta.types';
import type {
  DatasetListItem,
  DatasetDetailResponse,
  TableResponse,
  DatasetListQuery,
} from './dataset.types';

const CACHE_KEY_ALL_DATASETS = 'dataset:all_datasets';
const CACHE_KEY_KATEGORI = 'dataset:kategori';
const SNAPSHOT_FILE_PATH = path.resolve(process.cwd(), 'data', 'datasets-cache.json');
const KATEGORI_SNAPSHOT_PATH = path.resolve(process.cwd(), 'data', 'kategori-cache.json');
const KAMASUTA_BATCH_SIZE = 5000;

let syncPromise: Promise<DatasetListItem[]> | null = null;

// ============================================================
// Snapshot & Cache Helpers
// ============================================================

function loadSnapshotFromDisk(): DatasetListItem[] | null {
  try {
    if (fs.existsSync(SNAPSHOT_FILE_PATH)) {
      const raw = fs.readFileSync(SNAPSHOT_FILE_PATH, 'utf8');
      const parsed: DatasetListItem[] = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        cache.set(CACHE_KEY_ALL_DATASETS, parsed, CacheTTL.DATASET_ALL);
        return parsed;
      }
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Dataset] Gagal membaca snapshot cache: ${msg}`);
  }
  return null;
}

function saveSnapshotToDisk(items: DatasetListItem[]): void {
  try {
    const dir = path.dirname(SNAPSHOT_FILE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(SNAPSHOT_FILE_PATH, JSON.stringify(items), 'utf8');
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(`[Dataset] Gagal menyimpan snapshot cache ke disk: ${msg}`);
  }
}

// ============================================================
// Kategori Helpers
// ============================================================

export async function getKategoriList(): Promise<KamasutaJenisDataItem[]> {
  const cached = cache.get<KamasutaJenisDataItem[]>(CACHE_KEY_KATEGORI);
  if (cached) return cached;

  if (fs.existsSync(KATEGORI_SNAPSHOT_PATH)) {
    try {
      const raw = fs.readFileSync(KATEGORI_SNAPSHOT_PATH, 'utf8');
      const parsed = JSON.parse(raw);
      cache.set(CACHE_KEY_KATEGORI, parsed, CacheTTL.DATASET_ALL);
      return parsed;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[Dataset] Gagal baca snapshot kategori: ${msg}`);
    }
  }

  return syncKategori();
}

export async function syncKategori(): Promise<KamasutaJenisDataItem[]> {
  try {
    const res = await kamasutaClient.get<KamasutaJenisDataResponse>('/jenis-data');
    const items = res.data.data ?? [];
    cache.set(CACHE_KEY_KATEGORI, items, CacheTTL.DATASET_ALL);
    fs.writeFileSync(KATEGORI_SNAPSHOT_PATH, JSON.stringify(items), 'utf8');
    return items;
  } catch (err) {
    console.error(`[Dataset] Gagal sinkronisasi kategori: ${err}`);
    return [];
  }
}

/**
 * Fetch all datasets from Kamasuta API in parallel batches.
 * Synchronizes with NodeCache and saves a snapshot file.
 */
export async function syncDatasetsFromKamasuta(): Promise<DatasetListItem[]> {
  if (syncPromise) {
    return syncPromise;
  }

  syncPromise = (async () => {
    try {
      // Sync kategori dulu untuk mapping nama
      const kategoriList = await syncKategori();
      const kategoriMap = new Map(kategoriList.map((k) => [k.id, k.nama]));

      const firstRes = await kamasutaClient.get<KamasutaJudulListResponse>('/judul-list', {
        params: { page: 1, per_page: KAMASUTA_BATCH_SIZE },
      });

      const total = firstRes.data.total ?? 0;
      const totalPages = Math.ceil(total / KAMASUTA_BATCH_SIZE);
      const rawItems: KamasutaJudulItem[] = [...(firstRes.data.data ?? [])];

      if (totalPages > 1) {
        const fetchPromises: Promise<AxiosResponse<KamasutaJudulListResponse>>[] = [];
        for (let p = 2; p <= totalPages; p++) {
          fetchPromises.push(
            kamasutaClient.get<KamasutaJudulListResponse>('/judul-list', {
              params: { page: p, per_page: KAMASUTA_BATCH_SIZE },
            })
          );
        }

        const results = await Promise.all(fetchPromises);
        for (const res of results) {
          if (res.data?.data) {
            rawItems.push(...res.data.data);
          }
        }
      }

      const mapped = rawItems.map((item) => mapJudulToListItem(item, undefined, [], kategoriMap));
      cache.set(CACHE_KEY_ALL_DATASETS, mapped, CacheTTL.DATASET_ALL);
      saveSnapshotToDisk(mapped);
      return mapped;
    } finally {
      syncPromise = null;
    }
  })();

  return syncPromise;
}

/**
 * Get the complete list of datasets from memory cache,
 * disk snapshot, or fresh sync from Kamasuta.
 */
export async function getAllDatasets(): Promise<DatasetListItem[]> {
  // 1. Check in-memory cache
  const cached = cache.get<DatasetListItem[]>(CACHE_KEY_ALL_DATASETS);
  if (cached && cached.length > 0) {
    return cached;
  }

  // 2. Check disk snapshot
  const snapshot = loadSnapshotFromDisk();
  if (snapshot && snapshot.length > 0) {
    // Silently revalidate in background if not already syncing
    syncDatasetsFromKamasuta().catch((err) =>
      console.warn(`[Dataset] Background sync warning: ${err.message}`)
    );
    return snapshot;
  }

  // 3. Fallback: Fetch directly from Kamasuta
  return syncDatasetsFromKamasuta();
}

/**
 * Preload dataset cache on server startup.
 */
export async function preloadDatasets(): Promise<void> {
  const fromDisk = loadSnapshotFromDisk();
  if (fromDisk && fromDisk.length > 0) {
    console.log(`[Dataset] Berhasil memuat ${fromDisk.length} dataset dari snapshot.`);
  }

  syncDatasetsFromKamasuta()
    .then((items) => console.log(`[Dataset] Sinkronisasi sukses: ${items.length} dataset.`))
    .catch((err) => console.warn(`[Dataset] Background sync notice: ${err.message}`));
}

// ============================================================
// Dataset List
// ============================================================
export async function getDatasetList(query: DatasetListQuery): Promise<{
  data: DatasetListItem[];
  meta: {
    total: number;
    page: number;
    perPage: number;
    totalPages: number;
  };
}> {
  const page = Math.max(1, parseInt(query.page ?? '1', 10));
  const perPage = Math.min(100, Math.max(1, parseInt(query.perPage ?? '15', 10)));
  const sort = query.sort ?? 'latest';
  const cacheKey = `dataset:list:${page}:${perPage}:${query.search ?? ''}:${query.opd ?? ''}:${query.tahun ?? ''}:${query.kategoriId ?? ''}:${sort}`;

  const cached = cache.get<{
    data: DatasetListItem[];
    meta: {
      total: number;
      page: number;
      perPage: number;
      totalPages: number;
    };
  }>(cacheKey);

  if (cached) {
    return cached;
  }

  try {
    const allDatasets = await getAllDatasets();

    let items = allDatasets;

    // FILTER SEARCH: mencakup Judul, OPD, dan Sumber Data
    if (query.search) {
      const keyword = query.search.toLowerCase().trim();
      items = items.filter(
        (item) =>
          item.judul.toLowerCase().includes(keyword) ||
          item.opd.toLowerCase().includes(keyword) ||
          item.sumberData.toLowerCase().includes(keyword)
      );
    }

    // FILTER OPD
    if (query.opd) {
      const opd = query.opd.toLowerCase().trim();
      items = items.filter(
        (item) =>
          item.opd.toLowerCase().includes(opd) ||
          item.sumberData.toLowerCase().includes(opd)
      );
    }

    // FILTER TAHUN
    if (query.tahun) {
      const tahun = String(query.tahun).trim();
      items = items.filter((item) => String(item.tahun) === tahun);
    }

    // FILTER KATEGORI
    if (query.kategoriId) {
      const kid = parseInt(query.kategoriId, 10);
      items = items.filter((item) => item.kategoriId === kid);
    }

    // SORTING
    items = [...items];
    if (sort === 'oldest') {
      items.sort((a, b) => {
        const tahunA = Number(a.tahun) || 0;
        const tahunB = Number(b.tahun) || 0;
        if (tahunA !== tahunB) return tahunA - tahunB;
        return Number(a.id) - Number(b.id);
      });
    } else if (sort === 'az') {
      items.sort((a, b) => a.judul.localeCompare(b.judul, 'id'));
    } else if (sort === 'za') {
      items.sort((a, b) => b.judul.localeCompare(a.judul, 'id'));
    } else {
      // 'latest' (default)
      items.sort((a, b) => {
        const tahunA = Number(a.tahun) || 0;
        const tahunB = Number(b.tahun) || 0;
        if (tahunA !== tahunB) return tahunB - tahunA;
        return Number(b.id) - Number(a.id);
      });
    }

    const total = items.length;
    const totalPages = Math.ceil(total / perPage);
    const startIndex = (page - 1) * perPage;
    const paginatedItems = items.slice(startIndex, startIndex + perPage);

    const result = {
      data: paginatedItems,
      meta: {
        total,
        page,
        perPage,
        totalPages,
      },
    };

    cache.set(cacheKey, result, CacheTTL.DATASET_LIST);
    return result;
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : String(error);
    console.error(`[Dataset] Error saat memproses dataset list: ${errorMsg}`);

    // Graceful fallback: Panggil Kamasuta langsung per halaman
    const response = await kamasutaClient.get<KamasutaJudulListResponse>('/judul-list', {
      params: {
        page,
        per_page: perPage,
      },
    });

    const rawItems = response.data.data ?? [];
    let fallbackItems = Array.isArray(rawItems) ? rawItems.map(mapJudulToListItem) : [];

    if (query.search) {
      const keyword = query.search.toLowerCase().trim();
      fallbackItems = fallbackItems.filter(
        (item) =>
          item.judul.toLowerCase().includes(keyword) ||
          item.opd.toLowerCase().includes(keyword) ||
          item.sumberData.toLowerCase().includes(keyword)
      );
    }

    if (sort === 'oldest') {
      fallbackItems.sort((a, b) => {
        const tahunA = Number(a.tahun) || 0;
        const tahunB = Number(b.tahun) || 0;
        if (tahunA !== tahunB) return tahunA - tahunB;
        return Number(a.id) - Number(b.id);
      });
    } else if (sort === 'az') {
      fallbackItems.sort((a, b) => a.judul.localeCompare(b.judul, 'id'));
    } else if (sort === 'za') {
      fallbackItems.sort((a, b) => b.judul.localeCompare(a.judul, 'id'));
    } else {
      fallbackItems.sort((a, b) => {
        const tahunA = Number(a.tahun) || 0;
        const tahunB = Number(b.tahun) || 0;
        if (tahunA !== tahunB) return tahunB - tahunA;
        return Number(b.id) - Number(a.id);
      });
    }

    return {
      data: fallbackItems,
      meta: {
        total: response.data.total ?? fallbackItems.length,
        page: response.data.current_page ?? page,
        perPage: response.data.per_page ?? perPage,
        totalPages:
          response.data.last_page ??
          Math.ceil((response.data.total ?? fallbackItems.length) / perPage),
      },
    };
  }
}

// ============================================================
// Dataset Detail
// ============================================================

export async function getDatasetBySlug(slug: string): Promise<DatasetDetailResponse> {
  const cacheKey = `dataset:detail:${slug}`;
  const cached = cache.get<DatasetDetailResponse>(cacheKey);
  if (cached) return cached;

  // Resolve ID from slug
  const id = await resolveDatasetId(slug);
  if (!id) throw createNotFoundError('Dataset');

  const response = await kamasutaClient.get<{ data: KamasutaJudulDetail }>(`/judul/${id}`);
  const raw = response.data.data;

  if (!raw || !raw.data_id) throw createNotFoundError('Dataset');

  const kategoriList = await getKategoriList();
  const kategoriMap = new Map(kategoriList.map((k) => [k.id, k.nama]));
  const detail = mapJudulToDetail(raw, kategoriMap);
  cache.set(cacheKey, detail, CacheTTL.DATASET_DETAIL);
  return detail;
}

// ============================================================
// Dataset Table
// ============================================================

export async function getDatasetTable(slug: string): Promise<TableResponse> {
  const cacheKey = `dataset:table:${slug}`;
  const cached = cache.get<TableResponse>(cacheKey);
  if (cached) return cached;

  const id = await resolveDatasetId(slug);
  if (!id) throw createNotFoundError('Dataset');

  const response = await kamasutaClient.get<{ data: KamasutaNilaiPerJudulResponse }>(
    `/nilai-per-judul/${id}`
  );
  const rawItems = response.data.data;
  const items = Array.isArray(rawItems) ? rawItems : [];

  const table = mapNilaiToTable(items);
  cache.set(cacheKey, table, CacheTTL.DATASET_DETAIL);
  return table;
}

// ============================================================
// Internal: Resolve slug -> ID
// ============================================================

async function resolveDatasetId(slug: string): Promise<number | null> {
  const idFromSlug = extractIdFromSlug(slug);

  if (idFromSlug !== null) {
    return idFromSlug;
  }

  return null;
}
