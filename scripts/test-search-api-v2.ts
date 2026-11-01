#!/usr/bin/env node
// ============================================================
// Test Shopee Search API - visit page first, then call API
// ============================================================

import { chromium } from 'playwright';
import { config } from '../src/config/env';

async function testSearchAPI(): Promise<void> {
  console.log('[Test] Launching browser...');
  const browser = await chromium.launch({
    headless: config.SHOPEE_HEADLESS !== 'false',
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-dev-shm-usage',
      '--no-sandbox',
      '--disable-setuid-sandbox',
    ],
  });

  try {
    const context = await browser.newContext({
      userAgent: config.SHOPEE_USER_AGENT || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      viewport: { width: 1366, height: 768 },
      locale: 'id-ID',
      timezoneId: 'Asia/Jakarta',
      bypassCSP: true,
      ignoreHTTPSErrors: true,
      javaScriptEnabled: true,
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
    const apiResponses: any[] = [];
    page.on('response', async resp => {
      const url = resp.url();
      if (url.includes('api/v4/search/search_items')) {
        try {
          const data = await resp.json();
          apiResponses.push({ url, status: resp.status(), data });
          console.log(`[Network] ${resp.status()} ${url}`);
        } catch {}
      }
    });

    // Navigate to search page first
    const searchUrl = 'https://shopee.co.id/search?keyword=UMKM%20Malang&page=0';
    console.log(`[Test] Navigating to search page: ${searchUrl}`);
    await page.goto(searchUrl, { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForTimeout(10000);

    const title = await page.title();
    const url = page.url();
    console.log(`[Test] Page title: ${title}`);
    console.log(`[Test] Final URL: ${url}`);

    // Check API responses captured
    console.log(`\n[Test] Captured ${apiResponses.length} search API responses`);
    for (const r of apiResponses) {
      console.log(`  Status: ${r.status}`);
      if (r.data && r.data.items) {
        console.log(`  Items found: ${r.data.items.length}`);
        for (let i = 0; i < Math.min(r.data.items.length, 3); i++) {
          const item = r.data.items[i];
          console.log(`    ${i}: ${item.name} - ${item.itemid}/${item.shopid} - ${item.price ? (item.price/100000).toFixed(2) : 'N/A'}`);
        }
      } else {
        console.log(`  Data: ${JSON.stringify(r.data).substring(0, 300)}`);
      }
    }

    // If we got API responses, we're done
    if (apiResponses.length > 0 && apiResponses[0].data?.items) {
      return;
    }

    // Otherwise try to call API after page load
    console.log('\n[Test] Trying to call API from page context...');
    const apiUrl = 'https://shopee.co.id/api/v4/search/search_items?by=relevancy&keyword=UMKM%20Malang&limit=60&newest=0&order=desc&page_type=search&scenario=PAGE_GLOBAL_SEARCH&source=SRP&version=2';

    const response = await page.evaluate(async (url: string) => {
      const resp = await fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
          'Referer': 'https://shopee.co.id/search?keyword=UMKM%20Malang',
          'X-Requested-With': 'XMLHttpRequest',
          'X-API-SOURCE': 'pc',
        },
        credentials: 'include',
      });
      return { status: resp.status, data: await resp.json() };
    }, apiUrl);

    console.log(`[Test] API Response Status: ${response.status}`);
    if (response.data && response.data.items) {
      console.log(`[Test] Found ${response.data.items.length} items in API response`);
      for (let i = 0; i < Math.min(response.data.items.length, 5); i++) {
        const item = response.data.items[i];
        console.log(`\n  Item ${i}:`);
        console.log(`    itemid: ${item.itemid}`);
        console.log(`    shopid: ${item.shopid}`);
        console.log(`    name: ${item.name}`);
        console.log(`    price: ${item.price ? (item.price / 100000).toFixed(2) : 'N/A'}`);
        console.log(`    sold: ${item.sold || item.historical_sold || 'N/A'}`);
        console.log(`    image: ${item.image ? `https://cf.shopee.co.id/file/${item.image}` : 'N/A'}`);
        console.log(`    shop_name: ${item.shop_name || 'N/A'}`);
        console.log(`    shop_location: ${item.shop_location || 'N/A'}`);
        console.log(`    rating: ${item.item_rating ? item.item_rating.rating_star : 'N/A'}`);
        console.log(`    discount: ${item.discount || 'N/A'}%`);
      }
    } else {
      console.log('[Test] No items in response:', JSON.stringify(response.data).substring(0, 500));
    }

  } finally {
    await browser.close();
    console.log('\n[Test] Browser closed');
  }
}

testSearchAPI().catch(console.error);