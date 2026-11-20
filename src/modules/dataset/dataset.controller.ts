import { type Request, type Response } from 'express';
import {
  getDatasetList,
  getDatasetBySlug,
  getDatasetTable,
  getKategoriList,
} from './dataset.service';
import { sendSuccess } from '../../utils/response';
import type { DatasetListQuery } from './dataset.types';

export async function listCategories(req: Request, res: Response): Promise<void> {
  const categories = await getKategoriList();
  sendSuccess(res, categories);
}

export async function listDatasets(req: Request, res: Response): Promise<void> {
  const query: DatasetListQuery = req.query as DatasetListQuery;
  const result = await getDatasetList(query);
  sendSuccess(res, result.data, result.meta);
}

export async function getDataset(req: Request, res: Response): Promise<void> {
  const { slug } = req.params;
  const detail = await getDatasetBySlug(slug);
  sendSuccess(res, detail);
}

export async function getDatasetTableData(req: Request, res: Response): Promise<void> {
  const { slug } = req.params;
  const table = await getDatasetTable(slug);
  sendSuccess(res, table);
}