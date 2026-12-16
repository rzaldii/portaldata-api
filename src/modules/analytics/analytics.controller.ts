import { Request, Response } from 'express';
import { createPageView, getPageViewStats, getPageViewCount } from './analytics.service';
import { getClientIp, hashClientIp } from '../../utils/clientIp';

export async function trackPageView(req: Request, res: Response): Promise<void> {
  try {
    const { path, referrer, userAgent } = req.body;
    if (typeof path !== 'string' || !path.trim()) {
      res.status(400).json({ success: false, message: 'Path halaman wajib diisi.' });
      return;
    }
    const normalizedPath = path.trim().split(/[?#]/, 1)[0] || '/';
    const ipHash = hashClientIp(getClientIp(req));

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

    const result = await createPageView({
      path: normalizedPath,
      referrer,
      userAgent,
      ipHash,
      sessionId,
    });

    res.status(result.created ? 201 : 200).json({ success: true, data: result.pageView, created: result.created });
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

function generateSessionId(): string {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}
