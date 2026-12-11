import { Request, Response } from 'express';
import {
  getDashboards,
  getDashboardById,
  createDashboard,
  updateDashboard,
  deleteDashboard,
  toggleDashboardStatus,
} from './dashboard.service';
import type { DashboardQuery, CreateDashboardInput, UpdateDashboardInput, ToggleStatusInput, UploadImageResponse } from './dashboard.types';
import { deleteUploadedFile, getUploadedFileUrl } from '../../middleware/upload';

export async function listDashboardsHandler(req: Request, res: Response): Promise<void> {
  try {
    const query: DashboardQuery = req.query as DashboardQuery;
    const result = await getDashboards(query);

    res.status(200).json({
      success: true,
      message: 'Dashboards retrieved successfully',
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

export async function getDashboardHandler(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    const dashboard = await getDashboardById(id);

    if (!dashboard) {
      res.status(404).json({ success: false, message: 'Dashboard not found' });
      return;
    }

    res.status(200).json({
      success: true,
      data: dashboard,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function createDashboardHandler(req: Request, res: Response): Promise<void> {
  try {
    const { title, description, url, status, imagePath } = req.body as CreateDashboardInput & { imagePath?: string };

    if (!title || !description || !url || !imagePath) {
      res.status(400).json({ success: false, message: 'Title, description, URL, and imagePath are required' });
      return;
    }

    const dashboard = await createDashboard(
      {
        title,
        description,
        url,
        status,
      },
      imagePath
    );

    res.status(201).json({
      success: true,
      message: 'Dashboard created successfully',
      data: dashboard,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function uploadImageHandler(req: Request, res: Response): Promise<void> {
  try {
    if (!req.file) {
      res.status(400).json({ success: false, message: 'Image file is required' });
      return;
    }

    const imagePath = `uploads/dashboards/${req.file.filename}`;
    const imageUrl = getUploadedFileUrl(imagePath) ?? '';

    const response: UploadImageResponse = { imagePath, imageUrl };

    res.status(200).json({
      success: true,
      message: 'Image uploaded successfully',
      data: response,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function updateDashboardHandler(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    const { title, description, url, status, imagePath } = req.body as UpdateDashboardInput & { imagePath?: string };

    const existing = await getDashboardById(id);
    if (!existing) {
      res.status(404).json({ success: false, message: 'Dashboard not found' });
      return;
    }

    const hasChanges = title !== undefined || description !== undefined || url !== undefined || status !== undefined || imagePath !== undefined;
    if (!hasChanges) {
      res.status(400).json({ success: false, message: 'No changes provided' });
      return;
    }

    const dashboard = await updateDashboard(id, { title, description, url, status }, imagePath);

    if (imagePath && existing.imagePath && existing.imagePath !== imagePath) {
      deleteUploadedFile(existing.imagePath);
    }

    if (!dashboard) {
      res.status(404).json({ success: false, message: 'Dashboard not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Dashboard updated successfully',
      data: dashboard,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function deleteDashboardHandler(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    const deleted = await deleteDashboard(id);

    if (!deleted) {
      res.status(404).json({ success: false, message: 'Dashboard not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: 'Dashboard deleted successfully',
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function toggleDashboardStatusHandler(req: Request, res: Response): Promise<void> {
  try {
    const id = parseInt(req.params.id, 10);
    const { status } = req.body as ToggleStatusInput;

    if (status === undefined || typeof status !== 'boolean') {
      res.status(400).json({ success: false, message: 'Status (boolean) is required' });
      return;
    }

    const dashboard = await toggleDashboardStatus(id, status);

    if (!dashboard) {
      res.status(404).json({ success: false, message: 'Dashboard not found' });
      return;
    }

    res.status(200).json({
      success: true,
      message: `Dashboard ${status ? 'activated' : 'deactivated'} successfully`,
      data: dashboard,
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}