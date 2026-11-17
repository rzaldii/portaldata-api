import { prisma } from '../../lib/prisma';
import bcrypt from 'bcryptjs';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { config } from '../../config/env';
import type { AdminUser, AdminAuthTokens, AdminLoginRequest, AdminRegisterRequest, JWTPayload } from './admin-auth.types';

const ACCESS_TOKEN_SECRET = config.JWT_ACCESS_SECRET ?? 'your-access-secret-change-in-production';
const REFRESH_TOKEN_SECRET = config.JWT_REFRESH_SECRET ?? 'your-refresh-secret-change-in-production';
const ACCESS_TOKEN_EXPIRY = '15m';
const REFRESH_TOKEN_EXPIRY = '7d';

function generateAccessToken(payload: Omit<JWTPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'access' }, ACCESS_TOKEN_SECRET, { expiresIn: ACCESS_TOKEN_EXPIRY });
}

function generateRefreshToken(payload: Omit<JWTPayload, 'type'>): string {
  return jwt.sign({ ...payload, type: 'refresh' }, REFRESH_TOKEN_SECRET, { expiresIn: REFRESH_TOKEN_EXPIRY });
}

export function generateTokens(user: Pick<AdminUser, 'id' | 'email' | 'role'>): AdminAuthTokens {
  const payload = { sub: user.id, email: user.email, role: user.role };
  return {
    accessToken: generateAccessToken(payload),
    refreshToken: generateRefreshToken(payload),
  };
}

function isJWTPayload(payload: unknown): payload is JWTPayload {
  return (
    typeof payload === 'object' &&
    payload !== null &&
    'sub' in payload &&
    'email' in payload &&
    'role' in payload &&
    'type' in payload
  );
}

export function verifyAccessToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, ACCESS_TOKEN_SECRET);
    if (typeof decoded === 'string') return null;
    return isJWTPayload(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export function verifyRefreshToken(token: string): JWTPayload | null {
  try {
    const decoded = jwt.verify(token, REFRESH_TOKEN_SECRET);
    if (typeof decoded === 'string') return null;
    return isJWTPayload(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function registerAdmin(data: AdminRegisterRequest): Promise<AdminUser> {
  const existing = await prisma.adminUser.findUnique({ where: { email: data.email } });
  if (existing) {
    throw new Error('Email sudah terdaftar');
  }

  const passwordHash = await hashPassword(data.password);
  const user = await prisma.adminUser.create({
    data: {
      email: data.email,
      password: passwordHash,
      name: data.name ?? null,
      role: 'admin',
    },
  });

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function loginAdmin(data: AdminLoginRequest): Promise<{ user: AdminUser; tokens: AdminAuthTokens }> {
  const user = await prisma.adminUser.findUnique({ where: { email: data.email } });
  if (!user) {
    throw new Error('Email atau password salah');
  }

  const isValid = await verifyPassword(data.password, user.password);
  if (!isValid) {
    throw new Error('Email atau password salah');
  }

  const userData: AdminUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };

  const tokens = generateTokens(userData);
  return { user: userData, tokens };
}

export async function getAdminById(id: number): Promise<AdminUser | null> {
  const user = await prisma.adminUser.findUnique({ where: { id } });
  if (!user) return null;

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

export async function refreshAccessToken(refreshToken: string): Promise<string | null> {
  const payload = verifyRefreshToken(refreshToken);
  if (!payload || payload.type !== 'refresh') return null;

  const user = await getAdminById(payload.sub);
  if (!user) return null;

  return generateAccessToken({ sub: user.id, email: user.email, role: user.role });
}