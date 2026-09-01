import {
  type Request,
  type Response,
  type NextFunction,
  type ErrorRequestHandler,
} from 'express';
import axios from 'axios';
import { ZodError } from 'zod';
import { config } from '../config/env';

interface AppError extends Error {
  statusCode?: number;
}

export const errorHandler: ErrorRequestHandler = (
  err: AppError,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
) => {
  // Zod validation errors
  if (err instanceof ZodError) {
    res.status(400).json({
      success: false,
      message: 'Validation error',
      errors: err.flatten().fieldErrors,
    });
    return;
  }

  // Axios errors (Kamasuta upstream errors)
  if (axios.isAxiosError(err)) {
    const status = err.response?.status ?? 502;
    const upstreamMessage =
      err.response?.data?.message ?? 'Upstream API error';

    res.status(status).json({
      success: false,
      message: upstreamMessage,
      ...(config.NODE_ENV === 'development' && {
        upstream: {
          status: err.response?.status,
          url: err.config?.url,
        },
      }),
    });
    return;
  }

  // Custom app errors
  const statusCode = err.statusCode ?? 500;
  const message =
    statusCode === 500 ? 'Internal server error' : err.message;

  res.status(statusCode).json({
    success: false,
    message,
    ...(config.NODE_ENV === 'development' && { stack: err.stack }),
  });
};
