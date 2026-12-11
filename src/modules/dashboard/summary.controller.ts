import { Request, Response } from 'express';
import { getSummaryStats, getLatestDatasets } from './summary.service';

export async function getSummaryHandler(req: Request, res: Response): Promise<void> {
  try {
    const stats = await getSummaryStats();
    res.json({ success: true, data: stats });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({ success: false, message: errMessage });
  }
}

export async function getLatestDatasetsHandler(req: Request, res: Response): Promise<void> {
  try {
    const limitParam = req.query.limit as string;
    const limit = Math.min(50, Math.max(1, parseInt(limitParam || '5', 10)));
    const datasets = await getLatestDatasets(limit);
    res.json({ success: true, data: datasets });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({ success: false, message: errMessage });
  }
}