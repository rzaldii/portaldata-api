// ============================================================
// Shopee Session Management
// Handles cookie persistence, browser context reuse, and login flow
// ============================================================

import fs from 'fs';
import path from 'path';
import type { Browser, BrowserContext, Cookie, Page } from 'playwright';
import { config } from '../../config/env';
import { injectCookiesFromEnv, injectCookiesFromFile } from './shopee.cookie-inject';

const SESSION_DIR = path.resolve(process.cwd(), 'data', 'shopee-session');
const COOKIES_FILE = path.join(SESSION_DIR, 'cookies.json');
const LOCAL_STORAGE_FILE = path.join(SESSION_DIR, 'localStorage.json');

export interface ShopeeSessionData {
  cookies: Cookie[];
  localStorage: Record<string, string>;
  lastUpdated: string;
  userAgent: string;
}

let cachedSession: ShopeeSessionData | null = null;

/**
 * Ensure session directory exists
 */
function ensureSessionDir(): void {
  if (!fs.existsSync(SESSION_DIR)) {
    fs.mkdirSync(SESSION_DIR, { recursive: true });
  }
}

/**
 * Save session data to disk
 */
export async function saveSession(context: BrowserContext): Promise<void> {
  try {
    ensureSessionDir();

    const cookies = await context.cookies();

    // Create a temporary page to evaluate localStorage and userAgent
    // BrowserContext doesn't have evaluate() method
    const tempPage = await context.newPage();
    try {
      const localStorage = await tempPage.evaluate(() => {
        const ls: Record<string, string> = {};
        try {
          for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (key) {
              ls[key] = window.localStorage.getItem(key) || '';
            }
          }
        } catch {
          // about:blank has an opaque origin; cookies can still be saved.
        }
        return ls;
      });

      const userAgent = await tempPage.evaluate(() => navigator.userAgent);

      const sessionData: ShopeeSessionData = {
        cookies,
        localStorage,
        lastUpdated: new Date().toISOString(),
        userAgent,
      };

      fs.writeFileSync(COOKIES_FILE, JSON.stringify(sessionData, null, 2), 'utf8');
      cachedSession = sessionData;
      console.log(`[ShopeeSession] Session saved: ${cookies.length} cookies, ${Object.keys(localStorage).length} localStorage items`);
    } finally {
      await tempPage.close();
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[ShopeeSession] Failed to save session: ${msg}`);
  }
}

/**
 * Load session data from disk
 */
export function loadSession(): ShopeeSessionData | null {
  if (cachedSession) {
    return cachedSession;
  }

  try {
    if (fs.existsSync(COOKIES_FILE)) {
      const raw = fs.readFileSync(COOKIES_FILE, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed.cookies && Array.isArray(parsed.cookies)) {
        cachedSession = parsed as ShopeeSessionData;
        console.log(`[ShopeeSession] Session loaded from disk: ${parsed.cookies.length} cookies`);
        return cachedSession;
      }
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[ShopeeSession] Failed to load session: ${msg}`);
  }
  return null;
}

/**
 * Apply saved session to a new browser context
 */
export async function applySession(context: BrowserContext): Promise<boolean> {
  const session = loadSession();
  if (!session || !session.cookies.length) {
    console.log('[ShopeeSession] No saved session found, starting fresh');
    return false;
  }

  try {
    // Add cookies
    await context.addCookies(session.cookies);

    // Restore localStorage
    if (session.localStorage && Object.keys(session.localStorage).length > 0) {
      await context.addInitScript((storage) => {
        for (const [key, value] of Object.entries(storage)) {
          localStorage.setItem(key, value);
        }
      }, session.localStorage);
    }

    console.log(`[ShopeeSession] Applied session: ${session.cookies.length} cookies restored`);
    return true;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[ShopeeSession] Failed to apply session: ${msg}`);
    return false;
  }
}

/**
 * Clear session data (logout)
 */
export function clearSession(): void {
  try {
    if (fs.existsSync(COOKIES_FILE)) {
      fs.unlinkSync(COOKIES_FILE);
    }
    if (fs.existsSync(LOCAL_STORAGE_FILE)) {
      fs.unlinkSync(LOCAL_STORAGE_FILE);
    }
    cachedSession = null;
    console.log('[ShopeeSession] Session cleared');
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.warn(`[ShopeeSession] Failed to clear session: ${msg}`);
  }
}

/**
 * Check if session appears valid (has essential cookies)
 */
export function isSessionValid(): boolean {
  const session = loadSession();
  if (!session || !session.cookies.length) {
    return false;
  }

  // Check for essential Shopee cookies
  const essentialCookies = ['SPC_EC', 'SPC_F', 'SPC_R_T_ID', 'SPC_R_T_IV'];
  const hasEssential = essentialCookies.some(name =>
    session.cookies.some(c => c.name === name)
  );

  // Check session age (max 7 days)
  const sessionAge = Date.now() - new Date(session.lastUpdated).getTime();
  const maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days

  return hasEssential && sessionAge < maxAge;
}

/**
 * Create a new browser context with stealth settings and session restoration
 */
export async function createContext(browser: Browser): Promise<BrowserContext> {
  const context = await browser.newContext({
    userAgent: config.SHOPEE_USER_AGENT || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    viewport: { width: 1366, height: 768 },
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    // Stealth settings
    bypassCSP: true,
    ignoreHTTPSErrors: true,
    javaScriptEnabled: true,
    // Reduce fingerprinting
    colorScheme: 'light',
    reducedMotion: 'reduce',
    forcedColors: 'none',
    // Screen properties
    screen: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    hasTouch: false,
    isMobile: false,
  });

  // Inject cookies from environment or file (for CI/manual injection)
  injectCookiesFromEnv();
  // Also check for a local cookie file (gitignored)
  const localCookieFile = path.resolve(process.cwd(), 'data', 'shopee-cookies.json');
  injectCookiesFromFile(localCookieFile);

  // Apply saved session (includes any injected cookies)
  await applySession(context);

  // Add stealth scripts to all pages in this context
  await context.addInitScript(() => {
    // Remove navigator.webdriver flag
    Object.defineProperty(navigator, 'webdriver', {
      get: () => false,
    });

    // Mock chrome.runtime
    if (typeof (window as any).chrome === 'undefined') {
      (window as any).chrome = {};
    }
    (window as any).chrome.runtime = {
      onConnect: null,
      onMessage: null,
    };

    // Mock permissions
    const originalQuery = window.navigator.permissions?.query;
    if (originalQuery) {
      window.navigator.permissions.query = (parameters: any) =>
        originalQuery(parameters).then((result) => {
          if (parameters.name === 'notifications') {
            return Object.assign({}, result, { state: 'denied' });
          }
          return result;
        });
    }

    // Mock plugins
    Object.defineProperty(navigator, 'plugins', {
      get: () => [
        { name: 'Chrome PDF Plugin', filename: 'internal-pdf-viewer', description: 'Portable Document Format' },
        { name: 'Chrome PDF Viewer', filename: 'mhjfbmdgcfkbbpaeojofohoefgiehjai', description: '' },
        { name: 'Native Client', filename: 'internal-nacl-plugin', description: '' },
      ],
    });

    // Mock languages
    Object.defineProperty(navigator, 'languages', {
      get: () => ['id-ID', 'id', 'en-US', 'en'],
    });

    // Mock hardware concurrency
    Object.defineProperty(navigator, 'hardwareConcurrency', {
      get: () => 8,
    });

    // Mock device memory
    Object.defineProperty(navigator, 'deviceMemory', {
      get: () => 8,
    });

    // Mock platform
    Object.defineProperty(navigator, 'platform', {
      get: () => 'Win32',
    });

    // Canvas fingerprinting noise
    const originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
    HTMLCanvasElement.prototype.toDataURL = function(type, ...args) {
      if (type === 'image/png') {
        const ctx = this.getContext('2d');
        if (ctx) {
          // Add subtle noise
          const imageData = ctx.getImageData(0, 0, this.width, this.height);
          for (let i = 0; i < imageData.data.length; i += 4) {
            imageData.data[i] = imageData.data[i] + Math.floor(Math.random() * 2) - 1;
            imageData.data[i + 1] = imageData.data[i + 1] + Math.floor(Math.random() * 2) - 1;
            imageData.data[i + 2] = imageData.data[i + 2] + Math.floor(Math.random() * 2) - 1;
          }
          ctx.putImageData(imageData, 0, 0);
        }
      }
      return originalToDataURL.apply(this, [type, ...args]);
    };
  });

  return context;
}

/**
 * Create a new page with common settings
 */
export async function createPage(context: BrowserContext): Promise<Page> {
  const page = await context.newPage();

  // Set default timeout
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(60000);

  // Add console/error listeners for debugging
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      console.debug(`[ShopeeBrowser] Console error: ${msg.text()}`);
    }
  });

  page.on('pageerror', (error) => {
    console.debug(`[ShopeeBrowser] Page error: ${error.message}`);
  });

  return page;
}

/**
 * Handle Shopee login if needed
 * Returns true if login was performed, false if already logged in or login not required
 */
export async function ensureLoggedIn(page: Page): Promise<boolean> {
  // Check if we're on a login page
  const isLoginPage = page.url().includes('login') || page.url().includes('account.shopee.co.id');

  if (isLoginPage) {
    console.log('[ShopeeSession] Login page detected, waiting for manual login...');
    // Wait for navigation away from login page (manual login)
    try {
      await page.waitForURL(url => !url.toString().includes('login') && !url.toString().includes('account.shopee.co.id'), {
        timeout: 5 * 60 * 1000, // 5 minutes for manual login
      });
      console.log('[ShopeeSession] Login completed, saving session...');
      return true;
    } catch {
      throw new Error('Login timeout - manual login required');
    }
  }

  // Check for login modal
  try {
    const loginModal = page.locator('.shopee-modal__container, [data-testid="login-modal"], .auth-modal').first();
    if (await loginModal.isVisible({ timeout: 3000 })) {
      console.log('[ShopeeSession] Login modal detected, waiting for manual login...');
      await page.waitForFunction(() => {
        const modal = document.querySelector('.shopee-modal__container, [data-testid="login-modal"], .auth-modal');
        return !modal || !modal.checkVisibility();
      }, { timeout: 5 * 60 * 1000 });
      return true;
    }
  } catch {
    // No login modal, continue
  }

  return false;
}

/**
 * Detect CAPTCHA or challenge page
 */
export async function detectCaptcha(page: Page): Promise<boolean> {
  if (page.url().includes('/verify/traffic/error')) return true;
  if (page.url().includes('/verify/captcha')) return true;
  if (page.url().includes('/verify/v2')) return true;

  const captchaSelectors = [
    '#captcha',
    '.captcha-container',
    '[data-testid="captcha"]',
    '.geetest_canvas_bg',
    '.geetest_slider_button',
    '.verify-captcha',
    '[class*="captcha"]',
    '[class*="verify"]',
    'iframe[src*="captcha"]',
    'iframe[src*="verify"]',
  ];

  for (const selector of captchaSelectors) {
    try {
      const element = page.locator(selector).first();
      if (await element.isVisible({ timeout: 2000 })) {
        console.warn(`[ShopeeSession] CAPTCHA detected: ${selector}`);
        return true;
      }
    } catch {
      // Not found, continue
    }
  }
  return false;
}

export async function waitForManualCaptchaResolution(page: Page, timeoutMs = 5 * 60 * 1000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (await detectCaptcha(page)) {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return false;
    await page.waitForTimeout(Math.min(1000, remaining));
  }
  return true;
}

