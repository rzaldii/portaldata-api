import kamasutaClient from '../kamasuta/kamasuta.client';
import { cache, CacheTTL } from '../../config/cache';
import { buildChartOption, detectChartType } from './visualization.mapper';
import { createNotFoundError } from '../../utils/response';
import { getDatasetBySlug } from '../dataset/dataset.service';
import { extractIdFromSlug } from '../../utils/slugify';
import type { KamasutaNilaiPerJudulResponse } from '../kamasuta/kamasuta.types';
import type { ChartResponse, ChartType } from './visualization.types';

/**
 * Get chart data for a dataset identified by slug.
 * Optionally, the caller can request a specific chart type.
 */
export async function getChartBySlug(
  slug: string,
  requestedType?: ChartType,
): Promise<ChartResponse> {
  const cacheKey = `chart:${slug}:${requestedType ?? 'auto'}`;
  const cached = cache.get<ChartResponse>(cacheKey);
  if (cached) return cached;

  // Get dataset info for title
  const dataset = await getDatasetBySlug(slug);
  if (!dataset) throw createNotFoundError('Dataset');

  // Resolve dataset ID
  const id = extractIdFromSlug(slug) ?? dataset.id;

  // Fetch nilai data from Kamasuta
  const response = await kamasutaClient.get<KamasutaNilaiPerJudulResponse>(`/nilai-per-judul/${id}`);
  const rawItems = response.data?.data ?? (response.data as unknown as KamasutaNilaiPerJudulResponse['data']);
  const items = Array.isArray(rawItems) ? rawItems : [];

  if (items.length === 0) {
    throw createNotFoundError('Data visualisasi');
  }

  // Determine chart type
  const chartType: ChartType = requestedType ?? detectChartType(items);

  // Build ECharts option
  const option = buildChartOption(items, chartType, dataset.judul);

  const result: ChartResponse = { chartType, option };
  cache.set(cacheKey, result, CacheTTL.DATASET_DETAIL);
  return result;
}
