// ============================================================
// Auth Types
// ============================================================

export interface KamasutaLoginRequest {
  email: string;
  password: string;
}

export interface KamasutaLoginResponse {
  token: string;
  expires_in?: number;
}

export interface AuthState {
  token: string | null;
  expiresAt: number | null;
}
