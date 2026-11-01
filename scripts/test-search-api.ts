#!/usr/bin/env node
// ============================================================
// Test Shopee Search API directly with cookies
// ============================================================

import { chromium } from 'playwright';
import { config } from '../src/config/env';

interface SearchResponse {
  status: number;
  data: any;
}

async function testSearchAPI(): Promise<void> {
  console.log('[Test] Launching browser to get cookies...');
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

    // Navigate to a simple page first to establish session
    await page.goto('https://shopee.co.id', { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForTimeout(3000);

    // Get all cookies from context
    const cookies = await context.cookies();
    console.log(`[Test] Got ${cookies.length} cookies from context`);

    // Build cookie header
    const cookieHeader = cookies.map(c => `${c.name}=${c.value}`).join('; ');

    // Now call the search API directly using Playwright's request context
    const searchUrl = 'https://shopee.co.id/api/v4/search/search_items?by=relevancy&keyword=UMKM%20Malang&limit=60&newest=0&order=desc&page_type=search&scenario=PAGE_GLOBAL_SEARCH&source=SRP&version=2';

    console.log(`\n[Test] Calling search API: ${searchUrl}`);

    const response = await context.request.get(searchUrl, {
      headers: {
        'Cookie': cookieHeader,
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
        'Referer': 'https://shopee.co.id/search?keyword=UMKM%20Malang',
        'X-Requested-With': 'XMLHttpRequest',
        'X-API-SOURCE': 'pc',
      },
    });

    console.log(`[Test] API Response Status: ${response.status()}`);

    const responseData = await response.json();

    if (responseData && responseData.items) {
      console.log(`[Test] Found ${responseData.items.length} items in API response`);

      for (let i = 0; i < Math.min(responseData.items.length, 5); i++) {
        const item = responseData.items[i];
        console.log(`\n  Item ${i}:`);
        console.log(`    itemid: ${item.itemid}`);
        console.log(`    shopid: ${item.shopid}`);
        console.log(`    name: ${item.name}`);
        console.log(`    price: ${item.price ? (item.price / 100000).toFixed(2) : 'N/A'}`);
        console.log(`    price_min: ${item.price_min ? (item.price_min / 100000).toFixed(2) : 'N/A'}`);
        console.log(`    price_max: ${item.price_max ? (item.price_max / 100000).toFixed(2) : 'N/A'}`);
        console.log(`    sold: ${item.sold || item.historical_sold || 'N/A'}`);
        console.log(`    liked_count: ${item.liked_count || 'N/A'}`);
        console.log(`    image: ${item.image ? `https://cf.shopee.co.id/file/${item.image}` : 'N/A'}`);
        console.log(`    shop_name: ${item.shop_name || 'N/A'}`);
        console.log(`    shop_location: ${item.shop_location || 'N/A'}`);
        console.log(`    rating: ${item.item_rating ? item.item_rating.rating_star : 'N/A'}`);
        console.log(`    discount: ${item.discount || 'N/A'}%`);
      }

      // Save full response for inspection
      const debugDir = path.resolve(process.cwd(), 'data', 'debug');
      if (!fs.existsSync(debugDir)) {
        fs.mkdirSync(debugDir, { recursive: true });
      }
      const jsonFile = path.join(debugDir, `shopee-api-response-${Date.now()}.json`);
      fs.writeFileSync(jsonFile, JSON.stringify(responseData, null, 2), 'utf8');
      console.log(`\n[Test] Full API response saved to: ${jsonFile}`);
    } else {
      console.log('[Test] No items in response:', JSON.stringify(responseData).substring(0, 500));
    }

  } finally {
    await browser.close();
    console.log('\n[Test] Browser closed');
  }
}

testSearchAPI().catch(console.error);