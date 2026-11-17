import { Request, Response } from 'express';
import {
  getInfographics,
  getInfographicById,
  createInfographic,
  updateInfographic,
  deleteInfographic,
  incrementViewCount,
} from './infographic.service';
import type { InfographicQuery } from './infographic.types';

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

    // Increment view count for public access
    await incrementViewCount(id);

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