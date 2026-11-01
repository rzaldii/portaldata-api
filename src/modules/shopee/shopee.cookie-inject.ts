// ============================================================
// Shopee Cookie Injection Utility
// Safely inject cookies from environment/config into session storage
// ============================================================

import fs from 'fs';
import path from 'path';
import type { Cookie } from 'playwright';
import { config } from '../../config/env';

const SESSION_DIR = path.resolve(process.cwd(), 'data', 'shopee-session');
const COOKIES_FILE = path.join(SESSION_DIR, 'cookies.json');

/**
 * Cookie format from browser export (e.g., EditThisCookie, Cookie-Editor)
 * This matches the format the user provided
 */
export interface BrowserCookie {
  domain: string;
  hostOnly?: boolean;
  httpOnly?: boolean;
  name: string;
  path: string;
  sameSite?: 'strict' | 'lax' | 'no_restriction' | 'unspecified';
  secure?: boolean;
  session?: boolean;
  storeId?: string;
  value: string;
  expirationDate?: number;
}

/**
 * Convert browser cookie format to Playwright cookie format
 */
export function convertBrowserCookieToPlaywright(bc: BrowserCookie): Cookie {
  const cookie: Cookie = {
    name: bc.name,
    value: bc.value,
    domain: bc.domain.startsWith('.') ? bc.domain.slice(1) : bc.domain, // Playwright doesn't want leading dot
    path: bc.path,
    secure: bc.secure ?? true,
    httpOnly: bc.httpOnly ?? false,
    sameSite: mapSameSite(bc.sameSite),
    expires: bc.expirationDate ?? -1, // -1 for session cookies
  };

  return cookie;
}

/**
 * Map browser sameSite values to Playwright's expected values
 */
function mapSameSite(sameSite?: string): 'None' | 'Lax' | 'Strict' {
  if (!sameSite || sameSite === 'unspecified') return 'Lax';
  const lower = sameSite.toLowerCase();
  if (lower === 'strict') return 'Strict';
  if (lower === 'none' || lower === 'no_restriction') return 'None';
  return 'Lax'; // default for 'lax' or any other value
}

/**
 * Filter cookies to only keep Shopee-relevant ones
 */
export function filterShopeeCookies(cookies: BrowserCookie[]): BrowserCookie[] {
  const shopeeDomains = ['shopee.co.id', '.shopee.co.id', 'seller.shopee.co.id', 'help.shopee.co.id'];

  return cookies.filter(c =>
    shopeeDomains.some(d => c.domain === d || c.domain.endsWith(d))
  );
}

/**
 * Save cookies directly to session file (bypassing browser context)
 * Useful for injecting cookies from external source
 */
export function injectCookiesToSession(cookies: BrowserCookie[]): boolean {
  try {
    // Ensure directory exists
    if (!fs.existsSync(SESSION_DIR)) {
      fs.mkdirSync(SESSION_DIR, { recursive: true });
    }

    // Filter to Shopee cookies only
    const shopeeCookies = filterShopeeCookies(cookies);

    if (shopeeCookies.length === 0) {
      console.warn('[ShopeeCookieInject] No Shopee cookies found in provided list');
      return false;
    }

    // Convert to Playwright format
    const playwrightCookies = shopeeCookies.map(convertBrowserCookieToPlaywright);

    // Load existing session or create new
    let sessionData: any = { cookies: [], localStorage: {}, lastUpdated: '', userAgent: '' };
    if (fs.existsSync(COOKIES_FILE)) {
      try {
        const raw = fs.readFileSync(COOKIES_FILE, 'utf8');
        sessionData = JSON.parse(raw);
      } catch {
        // Ignore parse errors, start fresh
      }
    }

    // Merge cookies (replace existing with same name+domain)
    const existingCookies = sessionData.cookies || [];
    const cookieMap = new Map<string, Cookie>();

    for (const c of existingCookies) {
      cookieMap.set(`${c.name}@${c.domain}`, c);
    }
    for (const c of playwrightCookies) {
      cookieMap.set(`${c.name}@${c.domain}`, c);
    }

    sessionData.cookies = Array.from(cookieMap.values());
    sessionData.lastUpdated = new Date().toISOString();

    // Use a realistic user agent if not set
    if (!sessionData.userAgent) {
      sessionData.userAgent = config.SHOPEE_USER_AGENT || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    }

    // Write to file
    fs.writeFileSync(COOKIES_FILE, JSON.stringify(sessionData, null, 2), 'utf8');

    console.log(`[ShopeeCookieInject] Injected ${playwrightCookies.length} Shopee cookies into session`);
    console.log(`[ShopeeCookieInject] Session saved to: ${COOKIES_FILE}`);

    // Log key cookies for verification
    const keyCookies = ['SPC_ST', 'SPC_EC', 'SPC_U', 'SPC_SI', 'SPC_SEC_SI', 'SPC_T_ID', 'SPC_F', 'REC_T_ID', 'csrftoken', 'ds'];
    for (const name of keyCookies) {
      const found = sessionData.cookies.find((c: Cookie) => c.name === name);
      if (found) {
        console.log(`[ShopeeCookieInject] ✓ ${name} present (domain: ${found.domain})`);
      } else {
        console.log(`[ShopeeCookieInject] ✗ ${name} MISSING`);
      }
    }

    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[ShopeeCookieInject] Failed to inject cookies: ${msg}`);
    return false;
  }
}

/**
 * Load cookies from a JSON file (for secure loading from gitignored file)
 * Expected format: array of BrowserCookie objects
 */
export function injectCookiesFromFile(filePath: string): boolean {
  try {
    if (!fs.existsSync(filePath)) {
      console.error(`[ShopeeCookieInject] Cookie file not found: ${filePath}`);
      return false;
    }

    const raw = fs.readFileSync(filePath, 'utf8');
    const cookies = JSON.parse(raw) as BrowserCookie[];

    if (!Array.isArray(cookies)) {
      console.error('[ShopeeCookieInject] Cookie file must contain an array of cookies');
      return false;
    }

    return injectCookiesToSession(cookies);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[ShopeeCookieInject] Failed to load cookies from file: ${msg}`);
    return false;
  }
}

/**
 * Load cookies from environment variable (for CI/CD)
 * Expected: SHOPEE_COOKIES_JSON - JSON string of cookie array
 */
export function injectCookiesFromEnv(): boolean {
  const cookiesJson = process.env.SHOPEE_COOKIES_JSON;
  if (!cookiesJson) {
    console.log('[ShopeeCookieInject] SHOPEE_COOKIES_JSON not set, skipping env injection');
    return false;
  }

  try {
    const cookies = JSON.parse(cookiesJson) as BrowserCookie[];
    return injectCookiesToSession(cookies);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[ShopeeCookieInject] Failed to parse SHOPEE_COOKIES_JSON: ${msg}`);
    return false;
  }
}

/**
 * Quick test function to verify cookies work
 * Creates a test context and checks if we can access Shopee
 */
export async function testCookieInjection(page: any): Promise<boolean> {
  try {
    await page.goto('https://shopee.co.id', { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Check if we're logged in by looking for user-specific elements
    const isLoggedIn = await page.evaluate(() => {
      // Check for user avatar, username, or absence of login button
      const loginBtn = document.querySelector('a[href*="login"], button:has-text("Login"), button:has-text("Masuk")');
      const userAvatar = document.querySelector('[data-sqe="avatar"], .navbar__avatar, .shopee-avatar');
      return !loginBtn && !!userAvatar;
    });

    console.log(`[ShopeeCookieInject] Cookie test - Logged in: ${isLoggedIn}`);
    return isLoggedIn;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`[ShopeeCookieInject] Cookie test failed: ${msg}`);
    return false;
  }
}