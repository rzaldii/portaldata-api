import { createHmac } from 'node:crypto';
import type { Request } from 'express';
import { config } from '../config/env';

export function getClientIp(req: Request): string {
  const address = req.ip || req.socket.remoteAddress || 'unknown';
  return address.toLowerCase().startsWith('::ffff:') ? address.slice(7) : address;
}

export function hashClientIp(ip: string): string {
  const secret = config.ANALYTICS_IP_HASH_SECRET ?? config.JWT_ACCESS_SECRET ?? config.DATABASE_URL;
  return createHmac('sha256', secret).update(ip.trim().toLowerCase()).digest('hex');
}
