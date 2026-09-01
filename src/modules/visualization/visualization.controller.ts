import { type Request, type Response } from 'express';
import { getChartBySlug } from './visualization.service';
import { sendSuccess } from '../../utils/response';
import type { ChartType } from './visualization.types';

/**
 * GET /api/v1/datasets/:slug/chart
 * Returns Apache ECharts configuration for a dataset.
 */
export async function getChart(req: Request, res: Response): Promise<void> {
  const { slug } = req.params;
  const requestedType = req.query.type as ChartType | undefined;

  const chart = await getChartBySlug(slug, requestedType);
  sendSuccess(res, chart);
}
