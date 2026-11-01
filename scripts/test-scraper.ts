#!/usr/bin/env node
// ============================================================
// Test Shopee Scraper with fixed navigation
// ============================================================

import { getShopeeScraper } from '../src/modules/shopee/shopee.scraper';

async function testScraper(): Promise<void> {
  console.log('[Test] Creating scraper...');
  const scraper = getShopeeScraper({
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
    console.log('[Test] Initializing scraper...');
    await scraper.initialize();

    console.log('[Test] Searching for "UMKM Malang" page 0...');
    const response = await scraper.searchProducts({
      keyword: 'UMKM Malang',
      page: 0,
      limit: 60,
      sortBy: 'relevancy',
    });

    console.log(`\n[Test] Search completed!`);
    console.log(`  Items found: ${response.items.length}`);
    console.log(`  Total count: ${response.total_count}`);
    console.log(`  Has more: ${response.has_more}`);

    for (let i = 0; i < Math.min(response.items.length, 10); i++) {
      const item = response.items[i];
      console.log(`\n  Item ${i}:`);
      console.log(`    itemid: ${item.itemid}`);
      console.log(`    shopid: ${item.shopid}`);
      console.log(`    name: ${item.name}`);
      console.log(`    price: ${item.price}`);
      console.log(`    rating: ${item.rating_star}`);
      console.log(`    sold: ${item.historical_sold}`);
      console.log(`    image: ${item.image}`);
      console.log(`    shop_location: ${item.shop_location}`);
    }

    if (response.items.length === 0) {
      console.log('\n[Test] WARNING: No items found!');
    }

  } catch (error) {
    console.error('[Test] Error:', error instanceof Error ? error.message : error);
  } finally {
    await scraper.close();
  }
}

testScraper().catch(console.error);