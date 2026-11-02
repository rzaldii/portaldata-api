import { Request, Response } from 'express';
import { getPublications } from './publication.service';
import type { PublicationQuery } from './publication.types';

export async function getPublicationsHandler(req: Request, res: Response): Promise<void> {
  try { 
    const query: PublicationQuery = req.query as PublicationQuery;
    const result = await getPublications(query);

    res.status(200).json({
      success: true,
      message: 'Publications retrieved successfully',
      ...result,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}
