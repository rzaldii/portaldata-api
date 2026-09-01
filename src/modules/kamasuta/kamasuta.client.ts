import axios, { type AxiosInstance, type InternalAxiosRequestConfig } from 'axios';
import https from 'https';
import { config } from '../../config/env';
import { getToken, invalidateToken } from '../auth/auth.service';

let isRefreshing = false;

/**
 * Kamasuta API client with automatic Bearer Token injection
 * and transparent token refresh on 401 responses.
 */
const kamasutaClient: AxiosInstance = axios.create({
  baseURL: config.KAMASUTA_BASE_URL,
  timeout: 15000,
  httpsAgent: new https.Agent({
    rejectUnauthorized: false,
  }),
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json'
  }
});

// Request interceptor — inject Bearer token on every request
kamasutaClient.interceptors.request.use(
  async (reqConfig: InternalAxiosRequestConfig) => {
    const token = await getToken();
    reqConfig.headers.set('Authorization', `Bearer ${token}`);
    return reqConfig;
  },
  (error) => Promise.reject(error),
);

// Response interceptor — handle 401 by re-authenticating once
kamasutaClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isRefreshing
    ) {
      originalRequest._retry = true;
      isRefreshing = true;

      try {
        invalidateToken();
        const newToken = await getToken();
        originalRequest.headers['Authorization'] = `Bearer ${newToken}`;
        return kamasutaClient(originalRequest);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default kamasutaClient;
