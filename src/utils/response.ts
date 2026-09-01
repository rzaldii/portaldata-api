import { type Response } from 'express';

export interface PaginationMeta {
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

/**
 * Send a successful JSON response.
 */
export function sendSuccess<T>(
  res: Response,
  data: T,
  meta?: PaginationMeta,
  statusCode = 200,
): Response {
  return res.status(statusCode).json({
    success: true,
    data,
    ...(meta && { meta }),
  });
}

/**
 * Send an error JSON response.
 */
export function sendError(
  res: Response,
  message: string,
  statusCode = 400,
): Response {
  return res.status(statusCode).json({
    success: false,
    message,
  });
}

/**
 * Create a 404 Not Found error.
 */
export function createNotFoundError(resource: string): Error & { statusCode: number } {
  const err = new Error(`${resource} tidak ditemukan`) as Error & { statusCode: number };
  err.statusCode = 404;
  return err;
}
