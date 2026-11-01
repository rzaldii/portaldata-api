// ============================================================
// Test script for Shopee Scraper
// Run with: npx ts-node src/scripts/test-shopee-scraper.ts
// ============================================================

import 'dotenv/config';
import { ShopeeScraper } from '../modules/shopee/shopee.scraper';
import { ShopeeSearchQuery, ShopeeSearchItem } from '../modules/shopee/shopee.types';

async function testScraper() {
  console.log('Starting Shopee Scraper test...');

  const scraper = new ShopeeScraper({
    maxPagesPerQuery: 3,
    scrapeIntervalHours: 24,
    concurrencyLimit: 1,
    requestDelayMs: 3000,
    timeoutMs: 60000,
    headless: false, // Set to false to see the browser
    stealthMode: true,
    blockResources: true,
  });

  try {
    // Initialize the scraper
    await scraper.initialize();
    console.log('Scraper initialized successfully');

    // Test search with a simple query
    const testQuery: ShopeeSearchQuery = {
      keyword: 'UMKM Malang',
      page: 1,
      limit: 20,
      sortBy: 'relevancy',
      filter: {
        location: 'Jawa Timur',
      },
    };

    console.log(`Searching for: ${testQuery.keyword}`);
    const result = await scraper.searchProducts(testQuery);

    console.log(`Found ${result.items.length} items`);
    console.log(`Has more: ${result.has_more}`);

    if (result.items.length > 0) {
      console.log('\nFirst 3 items:');
      result.items.slice(0, 3).forEach((item: ShopeeSearchItem, index) => {
        console.log(`\n--- Item ${index + 1} ---`);
        console.log(`Name: ${item.name}`);
        console.log(`Price: ${item.price}`);
        console.log(`Shop ID: ${item.shopid}`);
        console.log(`Location: ${item.shop_location}`);
        console.log(`Sold: ${item.sold || item.historical_sold || 0}`);
        console.log(`Rating: ${item.rating_star || 0}`);
        console.log(`URL: https://shopee.co.id/${item.name.replace(/\s+/g, '-')}-i.${item.shopid}.${item.itemid}`);
        console.log(`Image: ${item.image}`);
      });
    }

    // Test shop info extraction
    if (result.items.length > 0) {
      console.log('\n\nTesting shop info extraction...');
      const shopId = result.items[0].shopid;
      const shopInfo = await scraper.scrapeShop(shopId);
      console.log('Shop Info:', shopInfo);
    }

  } catch (error) {
    console.error('Scraper test failed:', error);
  } finally {
    // Close the scraper
    await scraper.close();
    console.log('\nScraper closed');
  }
}

// Run the test
testScraper().catch(console.error);