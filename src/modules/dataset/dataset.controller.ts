import { type Request, type Response } from 'express';
import {
  getDatasetList,
  getDatasetBySlug,
  getDatasetTable,
  getKategoriList,
} from './dataset.service';
import { sendSuccess } from '../../utils/response';
import type { DatasetListQuery } from './dataset.types';

/**
 * GET /api/v1/datasets/categories
 * Returns list of dataset categories (jenis-data).
 */
export async function listCategories(req: Request, res: Response): Promise<void> {
  const categories = await getKategoriList();
  sendSuccess(res, categories);
}

/**
 * GET /api/v1/datasets
 * Returns paginated list of datasets with optional filters.
 */
export async function listDatasets(req: Request, res: Response): Promise<void> {
  const query: DatasetListQuery = req.query as DatasetListQuery;
  const result = await getDatasetList(query);
  sendSuccess(res, result.data, result.meta);
}

/**
 * GET /api/v1/datasets/:slug
 * Returns detail of a single dataset.
 */
export async function getDataset(req: Request, res: Response): Promise<void> {
  const { slug } = req.params;
  const detail = await getDatasetBySlug(slug);
  sendSuccess(res, detail);
}

/**
 * GET /api/v1/datasets/:slug/table
 * Returns the dataset in a generic table format (columns + rows).
 */
export async function getDatasetTableData(req: Request, res: Response): Promise<void> {
  const { slug } = req.params;
  const table = await getDatasetTable(slug);
  sendSuccess(res, table);
}
