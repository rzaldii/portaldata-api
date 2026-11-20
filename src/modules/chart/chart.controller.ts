import { type Request, type Response } from 'express';
import {
  getDatasetStatsSummary,
  getDatasetCountByCategory,
  getDatasetCountByYear,
  getTopOpd,
  getAvailableYears,
  getCountBySource,
  getDatasetNarrative,
} from './chart.service';
import { sendSuccess } from '../../utils/response';

export async function getStatsSummary(req: Request, res: Response): Promise<void> {
  const data = await getDatasetStatsSummary();
  sendSuccess(res, data);
}

export async function getStatsByCategory(req: Request, res: Response): Promise<void> {
  const tahun = (req.query.tahun as string) || undefined;
  const data = await getDatasetCountByCategory(tahun);
  const narrative = await getDatasetNarrative(tahun, undefined);
  sendSuccess(res, { data, narrative });
}

export async function getStatsByYear(req: Request, res: Response): Promise<void> {
  const kategoriId = (req.query.kategoriId as string) || undefined;
  const data = await getDatasetCountByYear(kategoriId);
  const narrative = await getDatasetNarrative(undefined, kategoriId);
  sendSuccess(res, { data, narrative });
}

export async function getStatsTopOpd(req: Request, res: Response): Promise<void> {
  const limit = parseInt((req.query.limit as string) || '10', 10);
  const tahun = (req.query.tahun as string) || undefined;
  const data = await getTopOpd(limit, tahun);
  sendSuccess(res, data);
}

export async function getStatsYears(req: Request, res: Response): Promise<void> {
  const data = await getAvailableYears();
  sendSuccess(res, data);
}

export async function getStatsSources(req: Request, res: Response): Promise<void> {
  const data = await getCountBySource();
  sendSuccess(res, data);
}

export async function getStatsNarrative(req: Request, res: Response): Promise<void> {
  const tahun = (req.query.tahun as string) || undefined;
  const kategoriId = (req.query.kategoriId as string) || undefined;
  const data = await getDatasetNarrative(tahun, kategoriId);
  sendSuccess(res, { narrative: data });
}
