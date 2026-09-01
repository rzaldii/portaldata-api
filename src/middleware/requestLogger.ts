import morgan from 'morgan';
import { config } from '../config/env';

/**
 * Request logger using Morgan.
 * Uses 'dev' format in development, 'combined' in production.
 */
export const requestLogger = morgan(
  config.NODE_ENV === 'production' ? 'combined' : 'dev',
);
