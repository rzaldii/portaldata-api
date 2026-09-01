import axios from 'axios';
import https from 'https';
import { config } from '../../config/env';
import type { AuthState, KamasutaLoginResponse } from './auth.types';

// In-memory auth state
const authState: AuthState = {
  token: null,
  expiresAt: null,
};

const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
});

/**
 * Login to Kamasuta API and store token in memory.
 * Credentials are read from environment variables only.
 */
export async function login(): Promise<string> {

  const httpsAgent = new https.Agent({
    rejectUnauthorized: false,
  });

  try {

    const response = await axios.post<KamasutaLoginResponse>(
      `${config.KAMASUTA_BASE_URL}/login`,
      {
        email: config.KAMASUTA_EMAIL,
        password: config.KAMASUTA_PASSWORD,
      },
      {
        httpsAgent,
      }
    );

    const { token, expires_in } = response.data;

    authState.token = token;

    authState.expiresAt =
      Date.now() + (expires_in ?? 50 * 60) * 1000;

    console.log("✅ Kamasuta authentication successful");

    return token;


  } catch (error: any) {

    console.log(error.message);

    throw error;

  }

}

/**
 * Returns a valid Bearer token.
 * Automatically re-authenticates if token is expired or missing.
 */
export async function getToken(): Promise<string> {
  const isExpired =
    authState.expiresAt === null || Date.now() >= authState.expiresAt - 60_000;

  if (!authState.token || isExpired) {
    return login();
  }

  return authState.token;
}

/**
 * Invalidate the current token (force re-login on next request).
 */
export function invalidateToken(): void {
  authState.token = null;
  authState.expiresAt = null;
}
