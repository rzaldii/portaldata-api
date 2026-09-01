import { type Request, type Response } from 'express';
import { getMetadataBySlug } from './metadata.service';
import { sendSuccess } from '../../utils/response';

/**
 * GET /api/v1/datasets/:slug/metadata
 * Returns full metadata for a dataset.
 */
export async function getMetadata(req: Request, res: Response): Promise<void> {
  const { slug } = req.params;
  const metadata = await getMetadataBySlug(slug);
  sendSuccess(res, metadata);
}
