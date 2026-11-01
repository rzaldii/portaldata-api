#!/usr/bin/env node
// ============================================================
// Test ShopeeScraper directly with detailed logging
// ============================================================

import { ShopeeScraper } from '../src/modules/shopee/shopee.scraper';

async function testScraperDirect(): Promise<void> {
  console.log('[Test] Creating ShopeeScraper...');
  const scraper = new ShopeeScraper({
    maxPagesPerQuery: 1,
    scrapeIntervalHours: 24,
    concurrencyLimit: 1,
    requestDelayMs: 2000,
    timeoutMs: 60000,
    headless: true,
    stealthMode: true,
    blockResources: true,
  });

  try {
    console.log('[Test] Initializing...');
    await scraper.initialize();
    console.log('[Test] Initialized successfully');

    console.log('[Test] Getting page...');
    const page = await scraper['getPage']();
    console.log('[Test] Got page');

    const url = 'https://shopee.co.id/search?keyword=UMKM%20Malang&page=0&limit=60&sortBy=relevancy';
    console.log(`[Test] Navigating to: ${url}`);

    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    console.log('[Test] Navigation complete');

    await page.waitForTimeout(10000);
    console.log('[Test] Wait complete');

    const title = await page.title();
    const currentUrl = page.url();
    console.log(`[Test] Title: ${title}`);
    console.log(`[Test] URL: ${currentUrl}`);

    // Check container
    const container = await page.locator('ul.row.shopee-search-item-result__items').first();
    const count = await container.count();
    console.log(`[Test] Container count: ${count}`);

    if (count > 0) {
      const cards = await container.locator('li.col-xs-2-4.shopee-search-item-result__item[data-sqe="item"]').all();
      console.log(`[Test] Cards: ${cards.length}`);

      for (let i = 0; i < Math.min(cards.length, 3); i++) {
        const card = cards[i];
        const link = await card.locator('a[href*="-i."]').first().getAttribute('href').catch(() => 'N/A');
        console.log(`  Card ${i}: ${link}`);
      }
    }

    await page.close();
    console.log('[Test] Page closed');

  } catch (error) {
    console.error('[Test] Error:', error instanceof Error ? error.message : error);
    console.error(error instanceof Error ? error.stack : '');
  } finally {
    await scraper.close();
    console.log('[Test] Scraper closed');
  }
}

testScraperDirect().catch(console.error);