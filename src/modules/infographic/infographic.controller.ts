import { Request, Response } from 'express';
import { randomUUID } from 'node:crypto';
import {
  getInfographics,
  getInfographicById,
  createInfographic,
  updateInfographic,
  deleteInfographic,
  incrementViewCount,
  createInfographicImage,
  getInfographicImage,
  deleteInfographicImagesByUrls,
} from './infographic.service';
import type { InfographicQuery } from './infographic.types';
import { getClientIp, hashClientIp } from '../../utils/clientIp';

function detectImageMimeType(buffer: Buffer): string | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export async function uploadInfographicImageHandler(req: Request, res: Response): Promise<void> {
  const file = req.file;
  if (!file) {
    res.status(400).json({ success: false, message: 'Pilih satu gambar untuk diunggah.' });
    return;
  }

  const mimeType = detectImageMimeType(file.buffer);
  if (!mimeType) {
    res.status(400).json({ success: false, message: 'Format gambar harus JPEG, PNG, atau WebP.' });
    return;
  }

  try {
    const id = randomUUID();
    await createInfographicImage({
      id,
      fileName: file.originalname.replace(/[\\/]/g, '_').slice(0, 255),
      mimeType,
      data: file.buffer,
    });

    res.status(201).json({
      success: true,
      data: { url: `${req.baseUrl}/images/${id}` },
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Gagal menyimpan gambar';
    res.status(500).json({ success: false, message: errMessage });
  }
}

export async function getInfographicImageHandler(req: Request, res: Response): Promise<void> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(req.params.id)) {
    res.status(404).json({ success: false, message: 'Gambar tidak ditemukan' });
    return;
  }

  try {
    const image = await getInfographicImage(req.params.id);
    if (!image) {
      res.status(404).json({ success: false, message: 'Gambar tidak ditemukan' });
      return;
    }

    res
      .set('Content-Type', image.mimeType)
      .set('Cache-Control', 'public, max-age=31536000, immutable')
      .set('X-Content-Type-Options', 'nosniff')
      .send(Buffer.from(image.data));
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Gagal mengambil gambar';
    res.status(500).json({ success: false, message: errMessage });
  }
}

export async function deleteInfographicImagesHandler(req: Request, res: Response): Promise<void> {
  const urls = req.body?.urls;
  if (!Array.isArray(urls) || urls.some((url: unknown) => typeof url !== 'string')) {
    res.status(400).json({ success: false, message: 'Daftar URL gambar tidak valid.' });
    return;
  }

  try {
    await deleteInfographicImagesByUrls(urls);
    res.status(200).json({ success: true });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Gagal menghapus gambar';
    res.status(500).json({ success: false, message: errMessage });
  }
}

export async function getInfographicsHandler(req: Request, res: Response): Promise<void> {
  try {
    const query: InfographicQuery = req.query as InfographicQuery;
    const result = await getInfographics(query);

    res.status(200).json({
      success: true,
      message: 'Infographics retrieved successfully',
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

export async function getInfographicByIdHandler(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    const infographic = await getInfographicById(id);

    if (!infographic) {
      res.status(404).json({ success: false, message: 'Infographic not found' });
      return;
    }

    res.status(200).json({
      success: true,
      data: infographic,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function incrementInfographicViewHandler(req: Request, res: Response): Promise<void> {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    res.status(400).json({ success: false, message: 'ID infografis tidak valid.' });
    return;
  }

  try {
    const viewCount = await incrementViewCount(id, hashClientIp(getClientIp(req)));
    if (viewCount === null) {
      res.status(404).json({ success: false, message: 'Infografis tidak ditemukan.' });
      return;
    }

    res.status(200).json({ success: true, data: { viewCount } });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({ success: false, message: errMessage });
  }
}

export async function createInfographicHandler(req: Request, res: Response): Promise<void> {
  try {
    const { title, description, imageUrls, category, tags, isPublished } = req.body;

    if (!title || !imageUrls || !category) {
      res.status(400).json({ success: false, message: 'Missing required fields: title, imageUrls, category' });
      return;
    }

    const infographic = await createInfographic({
      title,
      description,
      imageUrls,
      category,
      tags: tags ?? [],
      isPublished: isPublished ?? false,
    });

    res.status(201).json({
      success: true,
      message: 'Infographic created successfully',
      data: infographic,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function updateInfographicHandler(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    const { title, description, imageUrls, category, tags, isPublished } = req.body;

    const infographic = await updateInfographic(id, {
      title,
      description,
      imageUrls,
      category,
      tags,
      isPublished,
    });

    if (!infographic) {
      res.status(404).json({ success: false, message: 'Infographic not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Infographic updated successfully',
      data: infographic,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function deleteInfographicHandler(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    const deleted = await deleteInfographic(id);

    if (!deleted) {
      res.status(404).json({ success: false, message: 'Infographic not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Infographic deleted successfully',
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}
