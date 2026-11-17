import { Request, Response } from 'express';
import {
  loginAdmin,
  registerAdmin,
  refreshAccessToken,
  verifyAccessToken,
  getAdminById,
} from './admin-auth.service';
import type { AdminLoginRequest, AdminRegisterRequest } from './admin-auth.types';

function setAuthCookies(res: Response, accessToken: string, refreshToken: string): void {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('admin_access_token', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 15 * 60 * 1000, // 15 minutes
  });
  res.cookie('admin_refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
}

function clearAuthCookies(res: Response): void {
  res.clearCookie('admin_access_token');
  res.clearCookie('admin_refresh_token');
}

export async function loginHandler(req: Request, res: Response): Promise<void> {
  try {
    const { email, password }: AdminLoginRequest = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, message: 'Email dan password wajib diisi' });
      return;
    }

    const { user, tokens } = await loginAdmin({ email, password });
    setAuthCookies(res, tokens.accessToken, tokens.refreshToken);

    res.status(200).json({
      success: true,
      message: 'Login berhasil',
      data: { user, tokens },
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(401).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function registerHandler(req: Request, res: Response): Promise<void> {
  try {
    const { email, password, name }: AdminRegisterRequest = req.body;

    if (!email || !password) {
      res.status(400).json({ success: false, message: 'Email dan password wajib diisi' });
      return;
    }

    const user = await registerAdmin({ email, password, name });
    const tokens = { accessToken: '', refreshToken: '' }; // We'll generate after
    // Actually let's use the service to generate tokens
    const { generateTokens } = await import('./admin-auth.service');
    const generatedTokens = generateTokens(user);
    setAuthCookies(res, generatedTokens.accessToken, generatedTokens.refreshToken);

    res.status(201).json({
      success: true,
      message: 'Registrasi admin berhasil',
      data: { user, tokens: generatedTokens },
    });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(400).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function logoutHandler(req: Request, res: Response): Promise<void> {
  clearAuthCookies(res);
  res.status(200).json({ success: true, message: 'Logout berhasil' });
}

export async function refreshHandler(req: Request, res: Response): Promise<void> {
  try {
    const refreshToken = req.cookies?.admin_refresh_token;
    if (!refreshToken) {
      res.status(401).json({ success: false, message: 'Refresh token tidak ditemukan' });
      return;
    }

    const newAccessToken = await refreshAccessToken(refreshToken);
    if (!newAccessToken) {
      res.status(401).json({ success: false, message: 'Refresh token tidak valid atau kedaluwarsa' });
      return;
    }

    // Set new access token cookie
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('admin_access_token', newAccessToken, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'lax',
      maxAge: 15 * 60 * 1000,
    });

    res.status(200).json({ success: true, accessToken: newAccessToken });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

export async function meHandler(req: Request, res: Response): Promise<void> {
  try {
    const accessToken = req.cookies?.admin_access_token ?? req.headers.authorization?.replace('Bearer ', '');
    if (!accessToken) {
      res.status(401).json({ success: false, message: 'Tidak terautentikasi' });
      return;
    }

    const payload = verifyAccessToken(accessToken);
    if (!payload || payload.type !== 'access') {
      res.status(401).json({ success: false, message: 'Token tidak valid' });
      return;
    }

    const user = await getAdminById(payload.sub);
    if (!user) {
      res.status(401).json({ success: false, message: 'User tidak ditemukan' });
      return;
    }

    res.status(200).json({ success: true, data: { user } });
  } catch (error: unknown) {
    const errMessage = error instanceof Error ? error.message : 'Internal Server Error';
    res.status(500).json({
      success: false,
      message: errMessage,
    });
  }
}

// Middleware to protect admin routes
export function requireAdminAuth(req: Request, res: Response, next: Function): void {
  const accessToken = req.cookies?.admin_access_token ?? req.headers.authorization?.replace('Bearer ', '');
  if (!accessToken) {
    res.status(401).json({ success: false, message: 'Unauthorized: Token tidak ditemukan' });
    return;
  }

  const payload = verifyAccessToken(accessToken);
  if (!payload || payload.type !== 'access') {
    res.status(401).json({ success: false, message: 'Unauthorized: Token tidak valid' });
    return;
  }

  // Attach user info to request for use in handlers
  (req as any).adminUser = { id: payload.sub, email: payload.email, role: payload.role };
  next();
}