import kamasutaClient from '../kamasuta/kamasuta.client';
import { cache, CacheTTL } from '../../config/cache';
import { mapJudulToListItem, mapJudulToDetail, mapNilaiToTable } from './dataset.mapper';
import { createNotFoundError } from '../../utils/response';
import { extractIdFromSlug } from '../../utils/slugify';
import type { KamasutaJudulListResponse, KamasutaJudulDetail, KamasutaNilaiPerJudulResponse } from '../kamasuta/kamasuta.types';
import type { DatasetListItem, DatasetDetailResponse, TableResponse, DatasetListQuery } from './dataset.types';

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

  const page = Math.max(
    1,
    parseInt(query.page ?? '1', 10)
  );

  const perPage = Math.min(
    100,
    Math.max(
      1,
      parseInt(query.perPage ?? '15', 10)
    )
  );


  const cacheKey =
    `dataset:list:${page}:${perPage}:${query.search ?? ''}:${query.opd ?? ''}:${query.tahun ?? ''}`;


  const cached =
    cache.get<{
      data: DatasetListItem[];
      meta: {
        total: number;
        page: number;
        perPage: number;
        totalPages: number;
      }
    }>(cacheKey);


  if (cached) {
    return cached;
  }



  const response =
    await kamasutaClient.get<KamasutaJudulListResponse>(
      '/judul-list',
      {
        params: {
          page,
          per_page: perPage
        }
      }
    );



  const rawItems =
    response.data.data ?? [];



  let items =
    Array.isArray(rawItems)
      ? rawItems.map(mapJudulToListItem)
      : [];



  // FILTER SEARCH

  if (query.search) {

    const keyword =
      query.search.toLowerCase();


    items =
      items.filter(item =>
        item.judul
          .toLowerCase()
          .includes(keyword)
      );

  }



  if (query.opd) {

    const opd =
      query.opd.toLowerCase();


    items =
      items.filter(item =>
        item.opd
          .toLowerCase()
          .includes(opd)
      );

  }



  if (query.tahun) {

    items =
      items.filter(item =>
        String(item.tahun)
        === String(query.tahun)
      );

  }



  const result = {

    data: items,

    meta: {

      total:
        response.data.total ?? items.length,


      page:
        response.data.current_page ?? page,


      perPage:
        response.data.per_page ?? perPage,


      totalPages:
        response.data.last_page ??
        Math.ceil(
          (
            response.data.total ??
            items.length
          )
          /
          perPage
        )

    }

  };



  cache.set(
    cacheKey,
    result,
    CacheTTL.DATASET_LIST
  );


  return result;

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

  const response =
    await kamasutaClient.get<{ data: KamasutaJudulDetail }>(
      `/judul/${id}`
    );
  const raw = response.data.data;

  if (!raw || !raw.data_id) throw createNotFoundError('Dataset');

  const detail = mapJudulToDetail(raw);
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

  const response =
    await kamasutaClient.get<{ data: KamasutaNilaiPerJudulResponse }>(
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