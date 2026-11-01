// ============================================================
// Shopee Scraper Module
// Playwright-based web scraper for Shopee UMKM data
// Pattern inspired by kamasuta.client.ts: interceptors, retry, error classification
// ============================================================

import { chromium, type Browser, type BrowserContext, type Page, type Cookie } from 'playwright';
import { config } from '../../config/env';
import { cache, CacheTTL } from '../../config/cache';
import * as path from 'path';
import * as fs from 'fs';
import {
  ShopeeSearchItem,
  ShopeeSearchResponse,
  ShopeeShopInfo,
  ShopeeProductDetail,
  ShopeeScraperConfig,
  ShopeeSearchQuery,
  ShopeeIngestionRun,
  NormalizedShopeeStore,
  NormalizedShopeeProduct,
} from './shopee.types';
import { ShopeeSelectors, SelectorPriority, trySelectors, getTextWithFallback, getAttributeWithFallback, waitForPageReady } from './shopee.selectors';
import { createContext, createPage, ensureLoggedIn, detectCaptcha, waitForManualCaptchaResolution, saveSession, isSessionValid } from './shopee.session';

// ============================================================
// Configuration
// ============================================================

const DEFAULT_CONFIG: ShopeeScraperConfig = {
  maxPagesPerQuery: config.SHOPEE_MAX_PAGES_PER_QUERY ?? 50,
  scrapeIntervalHours: config.SHOPEE_SCRAPE_INTERVAL_HOURS ?? 24,
  concurrencyLimit: 1,
  requestDelayMs: config.SHOPEE_REQUEST_DELAY_MS ?? 8000,
  timeoutMs: config.SHOPEE_TIMEOUT_MS ?? 60000,
  headless: config.SHOPEE_HEADLESS !== 'false',
  stealthMode: config.SHOPEE_STEALTH_MODE !== 'false',
  blockResources: config.SHOPEE_BLOCK_RESOURCES !== 'false',
  maxItemsPerPage: config.SHOPEE_MAX_ITEMS_PER_PAGE ?? 20,
};

const CACHE_KEY_SEARCH = 'shopee:search:';
const CACHE_KEY_SHOP = 'shopee:shop:';
const CACHE_KEY_PRODUCT = 'shopee:product:';
const SNAPSHOT_DIR = path.resolve(process.cwd(), 'data', 'shopee-cache');

export function parseSoldCount(soldText: string | null): number {
  if (!soldText) return 0;
  const match = soldText.toLowerCase().match(/([\d.,]+)\s*(rb|jt|k|m)?/);
  if (!match) return 0;
  const numeric = match[1];
  const amount = numeric.includes(',')
    ? Number.parseFloat(numeric.replace(/\./g, '').replace(',', '.'))
    : Number.parseFloat(match[2] ? numeric : numeric.replace(/\./g, ''));
  const multiplier = match[2] === 'jt' || match[2] === 'm' ? 1_000_000 : match[2] ? 1_000 : 1;
  return Math.floor(amount * multiplier);
}


// ============================================================
// Error Classification
// ============================================================

export class ShopeeScraperError extends Error {
  constructor(
    message: string,
    public readonly code: 'NAVIGATION' | 'SELECTOR' | 'CAPTCHA' | 'RATE_LIMIT' | 'LOGIN_REQUIRED' | 'NETWORK' | 'PARSE' | 'UNKNOWN',
    public readonly retryable: boolean,
    public readonly originalError?: Error
  ) {
    super(message);
    this.name = 'ShopeeScraperError';
  }

  static fromError(error: unknown, context: string): ShopeeScraperError {
    if (error instanceof ShopeeScraperError) return error;

    const msg = error instanceof Error ? error.message : String(error);

    if (msg.includes('CAPTCHA') || msg.includes('captcha')) {
      return new ShopeeScraperError(`${context}: CAPTCHA detected`, 'CAPTCHA', false, error instanceof Error ? error : undefined);
    }
    if (msg.includes('rate limit') || msg.includes('429') || msg.includes('too many requests')) {
      return new ShopeeScraperError(`${context}: Rate limited`, 'RATE_LIMIT', true, error instanceof Error ? error : undefined);
    }
    if (msg.includes('login') || msg.includes('sign in') || msg.includes('authentication')) {
      return new ShopeeScraperError(`${context}: Login required`, 'LOGIN_REQUIRED', false, error instanceof Error ? error : undefined);
    }
    if (msg.includes('selector') || msg.includes('element') || msg.includes('not found')) {
      return new ShopeeScraperError(`${context}: Selector failed`, 'SELECTOR', true, error instanceof Error ? error : undefined);
    }
    if (msg.includes('navigation') || msg.includes('timeout') || msg.includes('net::')) {
      return new ShopeeScraperError(`${context}: Navigation failed`, 'NAVIGATION', true, error instanceof Error ? error : undefined);
    }
    if (msg.includes('parse') || msg.includes('JSON') || msg.includes('unexpected token')) {
      return new ShopeeScraperError(`${context}: Parse failed`, 'PARSE', false, error instanceof Error ? error : undefined);
    }

    return new ShopeeScraperError(`${context}: ${msg}`, 'UNKNOWN', true, error instanceof Error ? error : undefined);
  }
}

// ============================================================
// Scraper Class
// ============================================================

export class ShopeeScraper {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private config: ShopeeScraperConfig;
  private pageCount = 0;
  private maxPagesBeforeRestart = 100;

  constructor(config: Partial<ShopeeScraperConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Initialize browser and context
   */
  async initialize(): Promise<void> {
    if (this.browser && this.context) return;

    console.log('[ShopeeScraper] Launching browser...');
    this.browser = await chromium.launch({
      headless: this.config.headless,
      args: [
        '--disable-blink-features=AutomationControlled',
        '--disable-dev-shm-usage',
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-web-security',
        '--disable-features=IsolateOrigins,site-per-process',
        '--disable-background-networking',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
        '--disable-ipc-flooding-protection',
      ],
    });

    this.context = await createContext(this.browser);

    // Set up route interception for realistic headers on all requests
    await this.setupRequestInterception();

    // Pre-warm session by visiting homepage
    await this.warmUpSession();

    this.pageCount = 0;
    console.log('[ShopeeScraper] Browser initialized and warmed up');
  }

  /**
   * Set up request interception to add realistic headers
   */
  private async setupRequestInterception(): Promise<void> {
    if (!this.context) return;

    await this.context.route('**/*', async (route) => {
      const headers = route.request().headers();
      const newHeaders = {
        ...headers,
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Cache-Control': 'max-age=0',
        'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
        'Sec-Ch-Ua-Mobile': '?0',
        'Sec-Ch-Ua-Platform': '"Windows"',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'same-origin',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1',
      };
      await route.continue({ headers: newHeaders });
    });
  }

  /**
   * Warm up session by visiting Shopee homepage first
   */
  private async warmUpSession(): Promise<void> {
    if (!this.context) return;

    const page = await this.context.newPage();
    try {
      console.log('[ShopeeScraper] Warming up session by visiting homepage...');
      await page.goto('https://shopee.co.id', {
        waitUntil: 'domcontentloaded',
        timeout: this.config.timeoutMs,
      });

      // Human-like behavior: wait, scroll slightly
      await page.waitForTimeout(2000 + Math.random() * 2000);
      await page.mouse.wheel(0, 300);
      await page.waitForTimeout(1000 + Math.random() * 1000);

      // Check for CAPTCHA
      if (await detectCaptcha(page)) {
        console.warn('[ShopeeScraper] CAPTCHA detected during warmup');
        if (this.config.headless) {
          throw new ShopeeScraperError('Shopee traffic verification required during warmup', 'CAPTCHA', false);
        }
        await this.handleCaptcha(page);
      }

      // Save session after warmup
      await saveSession(this.context);
      console.log('[ShopeeScraper] Session warmed up and saved');
    } catch (error) {
      console.warn(`[ShopeeScraper] Warmup failed: ${error instanceof Error ? error.message : error}`);
    } finally {
      await page.close();
    }
  }

  /**
   * Close browser and cleanup
   */
  async close(): Promise<void> {
    if (this.context) {
      await saveSession(this.context);
      await this.context.close();
      this.context = null;
    }
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
    console.log('[ShopeeScraper] Browser closed');
  }

  /**
   * Restart browser context (for memory management)
   */
  async restartContext(): Promise<void> {
    if (this.context) {
      await saveSession(this.context);
      await this.context.close();
    }
    if (this.browser) {
      this.context = await createContext(this.browser);
      this.pageCount = 0;
      console.log('[ShopeeScraper] Context restarted');
    }
  }

  /**
   * Get or create a page
   */
  private async getPage(): Promise<Page> {
    if (!this.context) await this.initialize();
    if (!this.context) throw new ShopeeScraperError('Failed to create context', 'UNKNOWN', false);

    // Restart context periodically to prevent memory leaks
    if (this.pageCount >= this.maxPagesBeforeRestart) {
      await this.restartContext();
    }

    this.pageCount++;
    return createPage(this.context!);
  }

  /**
   * Delay between requests
   */
  private async delay(): Promise<void> {
    const delay = this.config.requestDelayMs + Math.random() * 1000;
    await new Promise(resolve => setTimeout(resolve, delay));
  }

  /**
   * Simulate human-like behavior on page
   */
  private async simulateHumanBehavior(page: Page): Promise<void> {
    // Initial wait
    await page.waitForTimeout(2000 + Math.random() * 3000);

    // Random mouse movements
    for (let i = 0; i < 3; i++) {
      await page.mouse.move(
        100 + Math.random() * 800,
        100 + Math.random() * 500,
        { steps: 5 + Math.floor(Math.random() * 10) }
      );
      await page.waitForTimeout(200 + Math.random() * 500);
    }

    // Scroll down gradually
    const scrollSteps = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < scrollSteps; i++) {
      await page.mouse.wheel(0, 300 + Math.random() * 500);
      await page.waitForTimeout(500 + Math.random() * 1000);
    }

    // Final wait
    await page.waitForTimeout(1000 + Math.random() * 2000);
  }

  /**
   * Navigate with retry and error handling
   */
  private async navigateWithRetry(
    page: Page,
    url: string,
    options: { waitUntil?: 'load' | 'domcontentloaded' | 'networkidle'; timeout?: number } = {}
  ): Promise<void> {
    const maxRetries = 3;
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await page.goto(url, {
          waitUntil: options.waitUntil ?? 'domcontentloaded',
          timeout: options.timeout ?? this.config.timeoutMs,
        });
        await waitForPageReady(page);
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Check for CAPTCHA
        if (await detectCaptcha(page)) {
          await this.handleCaptcha(page);
          return;
        }

        // Check for login requirement
        if (await ensureLoggedIn(page)) {
          continue; // Retry after login
        }

        if (attempt < maxRetries) {
          console.warn(`[ShopeeScraper] Navigation attempt ${attempt} failed, retrying...`);
          await this.delay();
        }
      }
    }

    throw ShopeeScraperError.fromError(lastError!, `Navigate to ${url} after ${maxRetries} attempts`);
  }

  private async handleCaptcha(page: Page): Promise<void> {
    if (!(await detectCaptcha(page))) return;
    if (this.config.headless) {
      throw new ShopeeScraperError('Shopee traffic verification required', 'CAPTCHA', false);
    }

    console.warn('[ShopeeScraper] Complete the Shopee verification in the visible browser (5 minute timeout).');
    if (!(await waitForManualCaptchaResolution(page))) {
      throw new ShopeeScraperError('Manual Shopee verification timed out', 'CAPTCHA', false);
    }
    if (this.context) await saveSession(this.context);
  }

  // ============================================================
  // Search Results Scraping
  // ============================================================

  /**
   * Scrape search results for a query
   */
  async searchProducts(query: ShopeeSearchQuery): Promise<ShopeeSearchResponse> {
    const cacheKey = `${CACHE_KEY_SEARCH}${query.keyword}:${query.page}:${query.limit}:${query.sortBy ?? 'relevancy'}`;
    const cached = cache.get<ShopeeSearchResponse>(cacheKey);
    if (cached) {
      console.log(`[ShopeeScraper] Cache hit for search: ${query.keyword} page ${query.page}`);
      return cached;
    }

    const page = await this.getPage();
    const baseUrl = 'https://shopee.co.id/search';
    const params = new URLSearchParams({
      keyword: query.keyword,
      page: String(query.page),
      limit: String(query.limit),
    });
    if (query.sortBy) params.set('sortBy', query.sortBy);
    if (query.filter?.minPrice) params.set('minPrice', String(query.filter.minPrice));
    if (query.filter?.maxPrice) params.set('maxPrice', String(query.filter.maxPrice));
    if (query.filter?.location) params.set('location', query.filter.location);
    if (query.filter?.shopType) params.set('shopType', query.filter.shopType);

    const url = `${baseUrl}?${params.toString()}`;
    console.log(`[ShopeeScraper] Searching: ${url}`);

    try {
      // Navigate but don't wait for networkidle (triggers bot detection redirect)
      await page.goto(url, {
        waitUntil: 'domcontentloaded',
        timeout: this.config.timeoutMs,
      });

      await this.handleCaptcha(page);

      // Human-like behavior: wait, scroll, move mouse
      await this.simulateHumanBehavior(page);

      await this.handleCaptcha(page);

      const items = await this.extractSearchItems(page);

      const response: ShopeeSearchResponse = {
        items,
        total_count: items.length,
        has_more: items.length >= query.limit,
        next_offset: items.length >= query.limit ? (query.page * query.limit) : undefined,
      };

      // Cache result
      cache.set(cacheKey, response, CacheTTL.DATASET_LIST);
      return response;
    } finally {
      await page.close();
    }
  }

  /**
   * Search products using Shopee's internal API (bypasses anti-bot)
   */
  async searchProductsApi(query: ShopeeSearchQuery): Promise<ShopeeSearchResponse> {
    const cacheKey = `${CACHE_KEY_SEARCH}api:${query.keyword}:${query.page}:${query.limit}:${query.sortBy ?? 'relevancy'}`;
    const cached = cache.get<ShopeeSearchResponse>(cacheKey);
    if (cached) {
      console.log(`[ShopeeScraper] Cache hit for API search: ${query.keyword} page ${query.page}`);
      return cached;
    }

    // First visit the search page to establish session
    const searchUrl = `https://shopee.co.id/search?keyword=${encodeURIComponent(query.keyword)}&page=${query.page}&limit=${query.limit}&sortBy=${query.sortBy ?? 'relevancy'}`;
    console.log(`[ShopeeScraper] Visiting search page first: ${searchUrl}`);

    const page = await this.getPage();
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: this.config.timeoutMs });
    if (await detectCaptcha(page)) {
      await page.close();
      throw new ShopeeScraperError('Shopee traffic verification required', 'CAPTCHA', false);
    }
    await page.waitForTimeout(5000);
    if (await detectCaptcha(page)) {
      await page.close();
      throw new ShopeeScraperError('Shopee traffic verification required', 'CAPTCHA', false);
    }

    // Now make API request using Playwright's request (uses browser cookies)
    const baseUrl = 'https://shopee.co.id/api/v4/search/search_items';
    const params = new URLSearchParams({
      keyword: query.keyword,
      page: String(query.page),
      limit: String(query.limit),
      sort_by: query.sortBy ?? 'relevancy',
    });
    if (query.filter?.minPrice) params.set('min_price', String(query.filter.minPrice * 100000));
    if (query.filter?.maxPrice) params.set('max_price', String(query.filter.maxPrice * 100000));
    if (query.filter?.location) params.set('locations', query.filter.location);
    if (query.filter?.shopType) params.set('shop_type', query.filter.shopType);

    const apiUrl = `${baseUrl}?${params.toString()}`;
    console.log(`[ShopeeScraper] API Searching via Playwright: ${apiUrl}`);

    try {
      // Get cookies from browser context to add to request
      const cookies = await this.context!.cookies();
      const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

      // Try multiple header configurations - use base headers to satisfy TypeScript
      const baseHeaders: Record<string, string> = {
        'Referer': searchUrl,
        'X-Requested-With': 'XMLHttpRequest',
        'Accept': 'application/json',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'X-API-SOURCE': 'pc',
        'X-Shopee-Language': 'id',
        'X-Shopee-Region': 'ID',
        'Cookie': cookieHeader,
      };

      const headerConfigs: Record<string, string>[] = [
        // Config 1: Standard browser headers
        { ...baseHeaders },
        // Config 2: With additional anti-bot headers
        { ...baseHeaders, 'X-Shopee-Client-Info': 'desktop' },
        // Config 3: Minimal headers (sometimes works)
        {
          'Referer': searchUrl,
          'Accept': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Cookie': cookieHeader,
        },
      ];

      let lastError: Error | null = null;
      for (let i = 0; i < headerConfigs.length; i++) {
        const headers = headerConfigs[i];
        console.log(`[ShopeeScraper] Trying API header config ${i + 1}/${headerConfigs.length}`);

        try {
          const response = await page.request.get(apiUrl, { headers });

          if (!response.ok()) {
            lastError = new Error(`API returned ${response.status()}: ${response.statusText()}`);
            console.warn(`[ShopeeScraper] Config ${i + 1} failed: ${lastError.message}`);
            continue;
          }

          const data = await response.json();
          await page.close();
          return this.processApiResponse(data, cacheKey);
        } catch (error) {
          lastError = error instanceof Error ? error : new Error(String(error));
          console.warn(`[ShopeeScraper] Config ${i + 1} error: ${lastError.message}`);
        }
      }

      // All configs failed, throw the last error
      await page.close();
      throw lastError || new ShopeeScraperError('All API header configs failed', 'NAVIGATION', true);
    } catch (error) {
      await page.close();
      throw ShopeeScraperError.fromError(error, `API search for ${query.keyword}`);
    }
  }

  /**
   * Process API response into ShopeeSearchResponse
   */
  private processApiResponse(data: any, cacheKey: string): ShopeeSearchResponse {
    const items: ShopeeSearchItem[] = (data.items || []).map((item: any) => ({
      itemid: item.itemid,
      shopid: item.shopid,
      name: item.name || '',
      shop_name: item.shop_name || undefined,
      price: item.price ? Math.floor(item.price / 100000) : 0, // API returns price in smallest unit (100000 = 1 IDR for display)
      rating_star: item.item_rating?.rating_star || 0,
      shop_location: item.shop_location || undefined,
      image: item.image ? `https://down-id.img.susercontent.com/file/${item.image}` : '',
      images: item.images ? item.images.map((img: string) => `https://down-id.img.susercontent.com/file/${img}`) : [],
      is_official_shop: item.is_official_shop || false,
      historical_sold: item.historical_sold || 0,
    }));

    const apiResponse: ShopeeSearchResponse = {
      items,
      total_count: data.total_count || items.length,
      has_more: data.has_more || false,
      next_offset: data.next_offset,
    };

    cache.set(cacheKey, apiResponse, CacheTTL.DATASET_LIST);
    console.log(`[ShopeeScraper] API search found ${items.length} items`);
    return apiResponse;
  }

  /**
   * Extract search items from page
   */
  private async extractSearchItems(page: Page): Promise<ShopeeSearchItem[]> {
    const items: ShopeeSearchItem[] = [];

    // Try to find item containers - use all available container selectors
    const container = await trySelectors(page, [
      ShopeeSelectors.search.itemContainer,
      ShopeeSelectors.search.itemContainerAlt,
      ShopeeSelectors.search.itemContainerAlt2,
      ShopeeSelectors.search.itemContainerAlt3,
      ShopeeSelectors.search.itemContainerAlt4,
      ShopeeSelectors.search.itemContainerAlt5,
      ShopeeSelectors.search.itemContainerAlt6,
      ShopeeSelectors.search.itemContainerAlt7,
      ShopeeSelectors.search.itemContainerAlt8,
      ShopeeSelectors.search.itemContainerAlt9,
      ShopeeSelectors.search.itemContainerAlt10,
    ]);

    if (!container) {
      console.warn('[ShopeeScraper] No search item container found');
      return items;
    }

    // Get all item cards using SelectorPriority
    const itemCards = await container.locator(SelectorPriority.searchItemCard.join(', ')).all();
    console.log(`[ShopeeScraper] Found ${itemCards.length} item cards`);

    for (const card of itemCards) {
      try {
        const item = await this.extractSearchItem(card);
        if (item) items.push(item);
      } catch (error) {
        console.warn(`[ShopeeScraper] Failed to extract item: ${error instanceof Error ? error.message : error}`);
      }
    }

    return items;
  }

  /**
   * Extract single search item from card element - optimized with single evaluate() call
   */
  private async extractSearchItem(card: import('playwright').Locator): Promise<ShopeeSearchItem | null> {
    // Extract all data in a single evaluate() call for performance
    const data = await card.evaluate((el) => {
      // Find product link
      let link: string | null = null;
      let linkEl: HTMLAnchorElement | null = null;

      const linkSelectors = ['a[href*="-i."]', 'a[href*="/product/"]', 'a[data-sqe="link"]', 'a'];
      for (const sel of linkSelectors) {
        const found = el.querySelector<HTMLAnchorElement>(sel);
        if (found?.href) {
          link = found.href;
          linkEl = found;
          break;
        }
      }
      if (!link) return null;

      // Parse itemid and shopid from URL
      let urlMatch = link.match(/-i\.(\d+)\.(\d+)/);
      let shopid: number, itemid: number;
      if (urlMatch) {
        shopid = parseInt(urlMatch[1], 10);
        itemid = parseInt(urlMatch[2], 10);
      } else {
        urlMatch = link.match(/\/product\/(\d+)\/(\d+)/);
        if (urlMatch) {
          shopid = parseInt(urlMatch[1], 10);
          itemid = parseInt(urlMatch[2], 10);
        } else {
          return null;
        }
      }

      // Get all text content once
      const cardText = (el as HTMLElement).innerText || '';
      const lines = cardText.split('\n').map((l: string) => l.trim()).filter((l: string) => l.length > 0);

      // Name: try selectors first, then aria-label, then URL slug, then card text
      const nameSelectors = [
        '[data-testid="spnSRProdCardName"]',
        '.shopee-search-item-result__item-name',
        '[data-sqe="item-name"]',
        '[class*="item-name"]',
        '[class*="product-name"]',
        'a[href*="-i."] [class*="name"]',
        'div[class*="name"]:not([class*="shop"])',
        '[class*="ProductCard"] [class*="name"]',
        '[class*="item"] [class*="title"]',
        'a[href*="-i."] > div > div:first-child',
        'a[href*="-i."] [class*="text"]',
      ];
      let name: string | null = null;
      for (const sel of nameSelectors) {
        const found = el.querySelector(sel);
        if (found?.textContent?.trim()) {
          name = found.textContent.trim();
          break;
        }
      }
      // Fallback: aria-label from product link
      if (!name && linkEl) {
        const ariaLabel = linkEl.getAttribute('aria-label');
        if (ariaLabel?.startsWith('View product: ')) name = ariaLabel.substring('View product: '.length);
        else if (ariaLabel?.startsWith('Product card: ')) name = ariaLabel.substring('Product card: '.length);
        else name = ariaLabel;
      }
      // Fallback: extract from URL slug
      if (!name) {
        const slug = link.split('?')[0].split('/').pop()?.replace(/-i\.\d+\.\d+$/, '').replace(/-/g, ' ') ?? '';
        try {
          name = decodeURIComponent(slug) || null;
        } catch {
          name = slug || null;
        }
      }
      // Fallback: extract from card text
      if (!name) {
        for (const line of lines) {
          if (line.length > 5 && !line.match(/^Rp\s*[\d.]+/i) && !line.match(/^\d+.*terjual/i) && !line.match(/^Kab\./i) && !line.match(/^Kec\./i)) {
            name = line;
            break;
          }
        }
      }

      // Price: try selectors first, then regex on card text
      const priceSelectors = [
        '[data-testid="spnSRProdCardPrice"]',
        '.shopee-search-item-result__item-price',
        '[data-sqe="item-price"]',
        '[class*="item-price"]',
        '[class*="product-price"]',
        '[class*="price"]:not([class*="original"])',
        '[class*="ProductCard"] [class*="price"]',
        '[class*="item"] [class*="price"]',
        '[data-sqe="price"]',
        'div[class*="price"]:not([class*="original"]):not([class*="discount"])',
      ];
      let priceText: string | null = null;
      for (const sel of priceSelectors) {
        const found = el.querySelector(sel);
        if (found?.textContent?.trim()) {
          priceText = found.textContent.trim();
          break;
        }
      }
      // Fallback: regex on card text
      if (!priceText) {
        priceText = cardText.match(/Rp\s*[\d.]+(?:,[\d]{2})?/i)?.[0] ?? null;
      }

      // Image: first img in card
      const image = el.querySelector('img')?.getAttribute('src') ?? null;

      // Shop name: try selectors first
      const shopNameSelectors = [
        '[data-testid="spnSRProdCardShopName"]',
        '.shopee-search-item-result__item-shop',
        '[data-sqe="item-shop"]',
        '[class*="shop-name"]:not([class*="product"])',
        '[class*="seller-name"]:not([class*="product"])',
        'a[href*="/shop/"] + [class*="name"]',
        '[class*="ShopName"]',
        '[class*="shopName"]',
      ];
      let shopName: string | null = null;
      for (const sel of shopNameSelectors) {
        const found = el.querySelector(sel);
        if (found?.textContent?.trim()) {
          shopName = found.textContent.trim();
          break;
        }
      }
      // Fallback: shop link text or aria-label
      if (!shopName) {
        const shopLink = el.querySelector<HTMLAnchorElement>('a[href*="/shop/"]');
        if (shopLink) {
          shopName = shopLink.textContent?.trim() ?? shopLink.getAttribute('aria-label') ?? null;
        }
      }
      // Fallback: find in card text (skip price, sold, location, discount)
      if (!shopName) {
        for (const line of lines) {
          if (line.match(/^Rp\s*[\d.]+/i)) continue;
          if (line.match(/^[\d.]+$/)) continue;
          if (line.match(/^\d+.*terjual/i)) continue;
          if (line.match(/^Kab\./i)) continue;
          if (line.match(/^Kec\./i)) continue;
          if (line.match(/^[\-\d]+%$/)) continue; // Skip "-65%", "10%", "65%"
          if (line.match(/^Pilih Lokal$/i)) continue;
          if (line.match(/^Produk Serupa$/i)) continue;
          if (line === name) continue;
          if (line.length > 2 && line.length < 50) {
            shopName = line;
            break;
          }
        }
      }
      // Clean up shop name if it looks like full card text
      if (shopName && (shopName.includes('Rp') || shopName.includes('Terjual') || shopName.length > 100)) {
        shopName = null;
      }

      // Shop rating
      let shopRating = 0;
      const ratingEl = el.querySelector('[class*="rating"] [aria-label*="rating"], [class*="shop"] [class*="rating"]');
      if (ratingEl) {
        const ariaLabel = ratingEl.getAttribute('aria-label');
        if (ariaLabel) {
          const match = ariaLabel.match(/[\d.,]+/);
          if (match) shopRating = parseFloat(match[0].replace(',', '.')) || 0;
        }
      }

      // Location
      const locationSelectors = [
        '[data-testid="spnSRProdCardLocation"]',
        '.shopee-search-item-result__item-location',
        '[data-sqe="item-location"]',
        '[class*="location"]:not([class*="shop"])',
        '[class*="shop-location"]',
      ];
      let location: string | null = null;
      for (const sel of locationSelectors) {
        const found = el.querySelector(sel);
        if (found?.textContent?.trim()) {
          location = found.textContent.trim();
          break;
        }
      }

      // Sold count
      const soldSelectors = [
        '[data-testid="spnSRProdCardSoldCount"]',
        '.shopee-search-item-result__item-sold',
        '[data-sqe="item-sold"]',
        '[class*="sold"]',
        '[class*="terjual"]',
      ];
      let soldText: string | null = null;
      for (const sel of soldSelectors) {
        const found = el.querySelector(sel);
        if (found?.textContent?.trim()) {
          soldText = found.textContent.trim();
          break;
        }
      }
      // Fallback: regex on card text
      if (!soldText) {
        soldText = cardText.match(/[\d.,]+\s*(?:rb|jt|k|m)?\+?\s*terjual/i)?.[0] ?? null;
      }

      // Product rating
      let rating = 0;
      const ratingEl2 = el.querySelector('[data-testid="spnSRProdCardRating"], .shopee-search-item-result__item-rating, [data-sqe="item-rating"]');
      if (ratingEl2) {
        const ariaLabel = ratingEl2.getAttribute('aria-label');
        if (ariaLabel) {
          const match = ariaLabel.match(/(\d+\.?\d*)/);
          if (match) rating = parseFloat(match[1]) || 0;
        }
      }

      return {
        itemid,
        shopid,
        name: name ?? '',
        shopName,
        shopRating,
        location,
        priceText,
        soldText,
        image,
        link,
        rating,
      };
    });

    if (!data) {
      console.log(`[ShopeeScraper] extractSearchItem: No data extracted, skipping item`);
      return null;
    }

    console.log(`[ShopeeScraper] extractSearchItem: link = ${data.link}`);
    console.log(`[ShopeeScraper] extractSearchItem: name = "${data.name}"`);
    console.log(`[ShopeeScraper] extractSearchItem: priceText = ${data.priceText}`);
    console.log(`[ShopeeScraper] extractSearchItem: image = ${data.image}`);
    console.log(`[ShopeeScraper] extractSearchItem: shopName = ${data.shopName}`);
    console.log(`[ShopeeScraper] extractSearchItem: soldText = ${data.soldText}`);

    const price = this.parsePrice(data.priceText);
    const sold_count = parseSoldCount(data.soldText);

    console.log(`[ShopeeScraper] extractSearchItem: final item = itemid:${data.itemid}, shopid:${data.shopid}, name:${data.name}, price:${price}, sold:${sold_count}, shop_name:${data.shopName}`);

    return {
      itemid: data.itemid,
      shopid: data.shopid,
      name: data.name ?? '',
      shop_name: data.shopName?.trim() || undefined,
      shop_rating_star: data.shopRating,
      product_url: new URL(data.link, 'https://shopee.co.id').toString(),
      price,
      rating_star: data.rating,
      shop_location: data.location?.trim() || undefined,
      image: data.image ?? '',
      images: data.image ? [data.image] : [],
      is_official_shop: false,
      historical_sold: sold_count,
    };
  }

  /**
   * Parse price string to number (IDR)
   */
  private parsePrice(priceText: string | null): number {
    if (!priceText) return 0;
    // Remove currency symbols, dots, commas
    const cleaned = priceText.replace(/[^\d]/g, '');
    return parseInt(cleaned, 10) || 0;
  }

  // ============================================================
  // Shop Detail Scraping
  // ============================================================

  /**
   * Scrape shop detail page
   */
  async scrapeShop(shopid: number): Promise<ShopeeShopInfo | null> {
    const cacheKey = `${CACHE_KEY_SHOP}${shopid}`;
    const cached = cache.get<ShopeeShopInfo>(cacheKey);
    if (cached) return cached;

    const page = await this.getPage();
    const url = `https://shopee.co.id/shop/${shopid}`;

    try {
      await this.navigateWithRetry(page, url);
      await this.handleCaptcha(page);
      await this.delay();

      const shopInfo = await this.extractShopInfo(page, shopid);

      if (shopInfo) {
        cache.set(cacheKey, shopInfo, CacheTTL.DATASET_DETAIL);
      }

      return shopInfo;
    } finally {
      await page.close();
    }
  }

  /**
   * Extract shop info from page
   */
  private async extractShopInfo(page: Page, shopid: number): Promise<ShopeeShopInfo | null> {
    const name = await getTextWithFallback(page, SelectorPriority.shopName);
    const location = await getTextWithFallback(page, SelectorPriority.shopLocation);
    const ratingText = await getTextWithFallback(page, SelectorPriority.shopRating);
    const rating = ratingText ? parseFloat(ratingText) : 0;

    // Try to get more details from page
    const avatar = await getAttributeWithFallback(page, [
      ShopeeSelectors.shop.avatar,
      ShopeeSelectors.shop.avatarAlt,
      ShopeeSelectors.shop.avatarAlt2,
    ], 'src');

    const description = await getTextWithFallback(page, [
      ShopeeSelectors.shop.description,
      ShopeeSelectors.shop.descriptionAlt,
      ShopeeSelectors.shop.descriptionAlt2,
    ]);

    const responseRate = await getTextWithFallback(page, [
      ShopeeSelectors.shop.responseRate,
      ShopeeSelectors.shop.responseRateAlt,
      ShopeeSelectors.shop.responseRateAlt2,
    ]);

    const responseTime = await getTextWithFallback(page, [
      ShopeeSelectors.shop.responseTime,
      ShopeeSelectors.shop.responseTimeAlt,
      ShopeeSelectors.shop.responseTimeAlt2,
    ]);

    const followerText = await getTextWithFallback(page, [
      ShopeeSelectors.shop.followerCount,
      ShopeeSelectors.shop.followerCountAlt,
      ShopeeSelectors.shop.followerCountAlt2,
    ]);

    const followingText = await getTextWithFallback(page, [
      ShopeeSelectors.shop.followingCount,
      ShopeeSelectors.shop.followingCountAlt,
      ShopeeSelectors.shop.followingCountAlt2,
    ]);

    const itemCountText = await getTextWithFallback(page, [
      ShopeeSelectors.shop.itemCount,
      ShopeeSelectors.shop.itemCountAlt,
      ShopeeSelectors.shop.itemCountAlt2,
    ]);

    if (!name?.trim() || /^Shop \d+$/i.test(name.trim())) return null;

    return {
      shopid,
      name: name ?? `Shop ${shopid}`,
      place: location === null ? undefined : location,
      description: description === null ? undefined : description,
      is_official_shop: false,
      is_shopee_verified: false,
      rating_star: rating,
      response_rate: responseRate === null ? undefined : responseRate,
      response_time: responseTime === null ? undefined : responseTime,
      follower_count: followerText ? this.parseCount(followerText) : undefined,
      following_count: followingText ? this.parseCount(followingText) : undefined,
      item_count: itemCountText ? this.parseCount(itemCountText) : undefined,
      ctime: Date.now(),
      shop_location: location === null ? undefined : location,
    };
  }

  private parseCount(text: string | null): number {
    if (!text) return 0;
    const lower = text.toLowerCase();
    if (lower.includes('rb') || lower.includes('k')) {
      return Math.floor(parseFloat(lower.replace(/[^\d.]/g, '')) * 1000);
    }
    if (lower.includes('jt') || lower.includes('m')) {
      return Math.floor(parseFloat(lower.replace(/[^\d.]/g, '')) * 1000000);
    }
    return parseInt(lower.replace(/[^\d]/g, ''), 10) || 0;
  }

  // ============================================================
  // Product Detail Scraping
  // ============================================================

  /**
   * Scrape product detail page
   */
  async scrapeProduct(itemid: number, shopid: number, productUrl?: string): Promise<ShopeeProductDetail | null> {
    const cacheKey = `${CACHE_KEY_PRODUCT}${shopid}:${itemid}`;
    const cached = cache.get<ShopeeProductDetail>(cacheKey);
    if (cached) return cached;

    const url = productUrl ? new URL(productUrl, 'https://shopee.co.id') : new URL(`https://shopee.co.id/product/${shopid}/${itemid}`);
    if (url.hostname !== 'shopee.co.id') throw new ShopeeScraperError('Product URL is not on shopee.co.id', 'PARSE', false);
    const page = await this.getPage();

    try {
      await this.navigateWithRetry(page, url.toString());
      await this.handleCaptcha(page);
      await this.delay();

      const product = await this.extractProductDetail(page, itemid, shopid);

      if (product) {
        cache.set(cacheKey, product, CacheTTL.DATASET_DETAIL);
      }

      return product;
    } finally {
      await page.close();
    }
  }

  /**
   * Extract product detail from page
   */
  private async extractProductDetail(page: Page, itemid: number, shopid: number): Promise<ShopeeProductDetail | null> {
    const name = await getTextWithFallback(page, [...SelectorPriority.productName, 'h1']);
    const priceText = await getTextWithFallback(page, [...SelectorPriority.productPrice, '.pyzxvq.pw3J3G']);
    const originalPriceText = await getTextWithFallback(page, [
      ShopeeSelectors.product.originalPrice,
      ShopeeSelectors.product.originalPriceAlt,
    ]);
    const discountText = await getTextWithFallback(page, [
      ShopeeSelectors.product.discount,
      ShopeeSelectors.product.discountAlt,
      ShopeeSelectors.product.discountAlt2,
    ]);
    const ratingText = await getTextWithFallback(page, [...SelectorPriority.productRating, '.product-rating-overview__rating-score']);
    const soldText = await getTextWithFallback(page, [
      ...SelectorPriority.productSoldCount,
      'text=/[\\d.,]+\\s*(?:rb|jt|k|m)?\\+?\\s*terjual/i',
    ]);
    const description = await getTextWithFallback(page, SelectorPriority.productDescription);
    const shopName = await getTextWithFallback(page, [...SelectorPriority.productShopName, '.KBEZs0']);

    // Get images
    const images: string[] = [];
    const imageElements = await page.locator(SelectorPriority.productImages.join(', ')).all();
    for (const img of imageElements.slice(0, 10)) {
      const src = await img.getAttribute('src').catch(() => null);
      if (src) images.push(src);
    }

    const price = this.parsePrice(priceText);
    const originalPrice = this.parsePrice(originalPriceText);
    const discount = discountText ? parseInt(discountText.replace(/[^\d]/g, ''), 10) : 0;
    const rating = ratingText ? parseFloat(ratingText) : 0;
    const sold = parseSoldCount(soldText);

    if (!name?.trim()) return null;

    return {
      itemid,
      shopid,
      name: name ?? '',
      description: description ?? '',
      price,
      price_min: price,
      price_max: price,
      price_before_discount: originalPrice || price,
      show_discount: discount > 0,
      discount: `${discount}%`,
      raw_discount: discount,
      price_with_discount: price,
      rating_star: rating,
      rating_star_wide: rating * 2, // Shopee uses 0-10 scale internally
      rating_count: [0, 0, 0, 0, 0],
      liked_count: 0,
      view_count: 0,
      historical_sold: sold,
      stock: 0,
      sold,
      is_adult: false,
      is_official_shop: false,
      is_preferred_plus_seller: false,
      shop_location: '',
      images,
      video_info_list: [],
      label_ids: [],
      ctime: Date.now(),
      item_status: 'normal',
      has_lowest_price_guarantee: false,
      show_free_shipping: false,
      badge: '',
      attributes: [],
      categories: [],
      shop_name: shopName?.trim() || undefined,
    };
  }

  // ============================================================
  // Batch Scraping with Checkpointing
  // ============================================================

  /**
   * Scrape multiple pages for a search query with checkpointing
   * Uses DOM-based search (searchProducts) since API consistently returns 403
   */
  async scrapeSearchQuery(
    query: ShopeeSearchQuery,
    onProgress?: (progress: { page: number; totalPages: number; itemsFound: number }) => void
  ): Promise<ShopeeSearchItem[]> {
    const allItems: ShopeeSearchItem[] = [];
    let currentPage = query.page;
    const maxPages = Math.min(query.page + this.config.maxPagesPerQuery - 1, query.page + 49);

    console.log(`[ShopeeScraper] Starting DOM scrape for "${query.keyword}" from page ${currentPage} to ${maxPages}`);

    for (; currentPage <= maxPages; currentPage++) {
      // Check if we should stop
      if (this.config.concurrencyLimit > 0 && allItems.length > this.config.maxPagesPerQuery * 100) {
        console.log('[ShopeeScraper] Max items reached, stopping');
        break;
      }

      try {
        const queryWithPage = { ...query, page: currentPage };
        const response = await this.searchProducts(queryWithPage);

        if (response.items.length === 0) {
          console.log(`[ShopeeScraper] No more items at page ${currentPage}, stopping`);
          break;
        }

        // Apply maxItemsPerPage limit
        const limitedItems = this.config.maxItemsPerPage
          ? response.items.slice(0, this.config.maxItemsPerPage)
          : response.items;
        allItems.push(...limitedItems);

        if (onProgress) {
          onProgress({ page: currentPage, totalPages: maxPages, itemsFound: allItems.length });
        }

        if (!response.has_more || limitedItems.length < response.items.length) {
          console.log(`[ShopeeScraper] No more pages or limit reached, stopping at page ${currentPage}`);
          break;
        }

        // Respectful delay between pages
        await this.delay();
      } catch (error) {
        const scraperError = ShopeeScraperError.fromError(error, `Scrape page ${currentPage}`);
        console.error(`[ShopeeScraper] Page ${currentPage} failed: ${scraperError.message}`);

        if (!scraperError.retryable) {
          throw scraperError;
        }

        // Retry once
        await this.delay();
        try {
          const queryWithPage = { ...query, page: currentPage };
          const response = await this.searchProducts(queryWithPage);
          const limitedItems = this.config.maxItemsPerPage
            ? response.items.slice(0, this.config.maxItemsPerPage)
            : response.items;
          allItems.push(...limitedItems);
        } catch (retryError) {
          console.error(`[ShopeeScraper] Retry failed for page ${currentPage}`);
          // Continue to next page instead of failing completely
        }
      }
    }

    console.log(`[ShopeeScraper] Completed scrape for "${query.keyword}": ${allItems.length} items from ${currentPage - query.page} pages`);
    return allItems;
  }

  /**
   * Scrape multiple search queries in sequence
   */
  async scrapeMultipleQueries(
    queries: ShopeeSearchQuery[],
    onProgress?: (query: string, progress: { page: number; itemsFound: number }) => void
  ): Promise<Map<string, ShopeeSearchItem[]>> {
    const results = new Map<string, ShopeeSearchItem[]>();

    for (const query of queries) {
      console.log(`[ShopeeScraper] Processing query: ${query.keyword}`);
      const items = await this.scrapeSearchQuery(query, (progress) => {
        if (onProgress) onProgress(query.keyword, progress);
      });
      results.set(query.keyword, items);
    }

    return results;
  }
}

// ============================================================
// Singleton Instance
// ============================================================

let scraperInstance: ShopeeScraper | null = null;

export function getShopeeScraper(config?: Partial<ShopeeScraperConfig>): ShopeeScraper {
  if (!scraperInstance) {
    scraperInstance = new ShopeeScraper(config);
  }
  return scraperInstance;
}

export async function closeShopeeScraper(): Promise<void> {
  if (scraperInstance) {
    await scraperInstance.close();
    scraperInstance = null;
  }
}

// Re-export selectors for convenience (without waitForPageReady to avoid duplicate export)
export { ShopeeSelectors, SelectorPriority } from './shopee.selectors';