import { Request, Response } from 'express';
import { createPageView, getPageViewStats, getPageViewCount } from './analytics.service';

export async function trackPageView(req: Request, res: Response): Promise<void> {
  try {
    const { path, referrer, userAgent } = req.body;

    // Get IP hash (simple hash for privacy)
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const ipHash = hashString(ip);

    // Get or create session ID from cookie
    let sessionId = req.cookies?.analytics_session;
    if (!sessionId) {
      sessionId = generateSessionId();
      res.cookie('analytics_session', sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
      });
    }

    const pageView = await createPageView({
      path,
      referrer,
      userAgent,
      ipHash,
      sessionId,
    });

    res.status(201).json({ success: true, data: pageView });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({ success: false, message: errMessage });
  }
}

export async function getStatsHandler(req: Request, res: Response): Promise<void> {
  try {
    const stats = await getPageViewStats();
    res.json({ success: true, data: stats });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({ success: false, message: errMessage });
  }
}

export async function getPathCountHandler(req: Request, res: Response): Promise<void> {
  try {
    const { path } = req.params;
    const count = await getPageViewCount(path);
    res.json({ success: true, data: { path, count } });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({ success: false, message: errMessage });
  }
}

function hashString(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
}

function generateSessionId(): string {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}