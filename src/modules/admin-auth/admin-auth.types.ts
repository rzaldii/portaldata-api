export interface AdminUser {
  id: number;
  email: string;
  name: string | null;
  role: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AdminAuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AdminLoginRequest {
  email: string;
  password: string;
}

export interface AdminRegisterRequest {
  email: string;
  password: string;
  name?: string;
}

export interface AdminAuthResponse {
  success: boolean;
  message?: string;
  data?: {
    user: AdminUser;
    tokens: AdminAuthTokens;
  };
}

export interface JWTPayload {
  sub: number;
  email: string;
  role: string;
  type: 'access' | 'refresh';
}