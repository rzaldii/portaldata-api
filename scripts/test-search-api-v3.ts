#!/usr/bin/env node
// ============================================================
// Test Shopee Search API - intercept API response before redirect
// ============================================================

import { chromium } from 'playwright';
import { config } from '../src/config/env';

async function testSearchAPI(): Promise<void> {
  console.log('[Test] Launching browser with stealth...');
  const browser = await chromium.launch({
    headless: config.SHOPEE_HEADLESS !== 'false',
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-dev-shm-usage',
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-web-security',
      '--disable-features=IsolateOrigins,site-per-process',
      '--disable-site-isolation-trials',
    ],
  });

  try {
    const context = await browser.newContext({
      userAgent: config.SHOPEE_USER_AGENT || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1366, height: 768 },
      locale: 'id-ID',
      timezoneId: 'Asia/Jakarta',
      bypassCSP: true,
      ignoreHTTPSErrors: true,
      javaScriptEnabled: true,
      colorScheme: 'light',
      reducedMotion: 'reduce',
      forcedColors: 'none',
    });

    // Add stealth scripts
    await context.addInitScript(() => {
      // Remove webdriver property
      Object.defineProperty(navigator, 'webdriver', {
        get: () => false,
      });
      // Mock chrome
      (window as any).chrome = {
        runtime: {},
      };
      // Mock permissions
      const originalQuery = window.navigator.permissions.query;
      window.navigator.permissions.query = (parameters: any) => (
        parameters.name === 'notifications' ?
          Promise.resolve({ state: Notification.permission } as any) :
          originalQuery(parameters)
      );
    });

    const fs = await import('fs');
    const path = await import('path');
    const cookieFile = path.resolve(process.cwd(), 'data', 'shopee-session', 'cookies.json');
    if (fs.existsSync(cookieFile)) {
      const sessionData = JSON.parse(fs.readFileSync(cookieFile, 'utf8'));
      if (sessionData.cookies && Array.isArray(sessionData.cookies)) {
        await context.addCookies(sessionData.cookies);
        console.log('[Test] Loaded cookies from session');
      }
    }

    const page = await context.newPage();

    // Track API responses
    let searchApiData: any = null;
    page.on('response', async resp => {
      const url = resp.url();
      if (url.includes('api/v4/search/search_items') && !searchApiData) {
        try {
          const data = await resp.json();
          searchApiData = { url, status: resp.status(), data };
          console.log(`[Network] ${resp.status()} ${url}`);
        } catch {}
      }
    });

    // Navigate to search page - wait only for DOM content, not network idle
    const searchUrl = 'https://shopee.co.id/search?keyword=UMKM%20Malang&page=0';
    console.log(`[Test] Navigating to search page...`);
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 30000 });

    // Wait a bit for API to respond but before redirect
    await page.waitForTimeout(5000);

    const title = await page.title();
    const url = page.url();
    console.log(`[Test] Page title: ${title}`);
    console.log(`[Test] Current URL: ${url}`);

    // Check captured API data
    if (searchApiData) {
      console.log(`\n[Test] Captured API Response:`);
      console.log(`  Status: ${searchApiData.status}`);
      if (searchApiData.data && searchApiData.data.items) {
        console.log(`  Items found: ${searchApiData.data.items.length}`);
        for (let i = 0; i < Math.min(searchApiData.data.items.length, 10); i++) {
          const item = searchApiData.data.items[i];
          console.log(`    ${i}: ${item.name}`);
          console.log(`       itemid: ${item.itemid}, shopid: ${item.shopid}`);
          console.log(`       price: ${item.price ? (item.price/100000).toFixed(2) : 'N/A'}`);
          console.log(`       sold: ${item.sold || item.historical_sold || 'N/A'}`);
          console.log(`       image: ${item.image ? `https://cf.shopee.co.id/file/${item.image}` : 'N/A'}`);
          console.log(`       shop_name: ${item.shop_name || 'N/A'}`);
          console.log(`       shop_location: ${item.shop_location || 'N/A'}`);
          console.log(`       rating: ${item.item_rating ? item.item_rating.rating_star : 'N/A'}`);
          console.log(`       discount: ${item.discount || 'N/A'}%`);
        }

        // Save the API response
        const debugDir = path.resolve(process.cwd(), 'data', 'debug');
        if (!fs.existsSync(debugDir)) {
          fs.mkdirSync(debugDir, { recursive: true });
        }
        const jsonFile = path.join(debugDir, `shopee-api-captured-${Date.now()}.json`);
        fs.writeFileSync(jsonFile, JSON.stringify(searchApiData.data, null, 2), 'utf8');
        console.log(`\n[Test] Full API response saved to: ${jsonFile}`);

        // Also test extracting from DOM
        console.log('\n[Test] Extracting from DOM...');
        const links = await page.locator('a[href*="-i."]').all();
        console.log(`  Found ${links.length} product links in DOM`);

        for (let i = 0; i < Math.min(links.length, 5); i++) {
          const link = links[i];
          const href = await link.getAttribute('href').catch(() => 'N/A');
          console.log(`  Link ${i}: ${href}`);
        }
      } else {
        console.log(`  Data: ${JSON.stringify(searchApiData.data).substring(0, 500)}`);
      }
    } else {
      console.log('[Test] No API response captured');
    }

  } finally {
    await browser.close();
    console.log('\n[Test] Browser closed');
  }
}

testSearchAPI().catch(console.error);