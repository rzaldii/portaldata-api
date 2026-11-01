#!/usr/bin/env node
// ============================================================
// Test scraper approach - mimic debug script exactly
// ============================================================

import { chromium } from 'playwright';
import { config } from '../src/config/env';
import { createContext } from '../src/modules/shopee/shopee.session';

async function testScraperSimple(): Promise<void> {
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
    const context = await createContext(browser);
    const page = await context.newPage();

    const searchUrl = 'https://shopee.co.id/search?keyword=UMKM%20Malang&page=0';
    console.log(`[Test] Navigating to: ${searchUrl}`);

    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(10000);

    const title = await page.title();
    const url = page.url();
    console.log(`[Test] Page title: ${title}`);
    console.log(`[Test] Current URL: ${url}`);

    // Test container selectors like scraper does
    const containerSelectors = [
      'ul.row.shopee-search-item-result__items',
      'section.shopee-search-item-result',
      '[data-sqe="items"]',
      '.shopee-search-item-result__items',
    ];

    console.log('\n[Test] Testing container selectors...');
    let container = null;
    for (const selector of containerSelectors) {
      try {
        const count = await page.locator(selector).count();
        console.log(`  ${selector} -> ${count} elements`);
        if (count > 0) {
          container = page.locator(selector).first();
          const classAttr = await container.getAttribute('class').catch(() => 'N/A');
          console.log(`    Found! class="${classAttr}"`);
          break;
        }
      } catch (e) {
        console.log(`  ${selector} -> ERROR: ${e instanceof Error ? e.message : e}`);
      }
    }

    if (!container) {
      console.log('[Test] No container found!');
      return;
    }

    // Test item card selectors
    const cardSelectors = [
      'li.col-xs-2-4.shopee-search-item-result__item[data-sqe="item"]',
      'li.gIUnov',
      'li.shopee-search-item-result__item',
      '[data-sqe="item"]',
      '.col-xs-2-4',
    ];

    console.log('\n[Test] Testing item card selectors...');
    for (const selector of cardSelectors) {
      try {
        const count = await container.locator(selector).count();
        console.log(`  ${selector} -> ${count} cards`);
      } catch (e) {
        console.log(`  ${selector} -> ERROR: ${e instanceof Error ? e.message : e}`);
      }
    }

    // Extract items
    const cards = await container.locator('li.col-xs-2-4.shopee-search-item-result__item[data-sqe="item"], li.gIUnov').all();
    console.log(`\n[Test] Found ${cards.length} total cards`);

    for (let i = 0; i < Math.min(cards.length, 5); i++) {
      const card = cards[i];
      console.log(`\n  Card ${i}:`);

      const link = await card.locator('a[href*="-i."]').first().getAttribute('href').catch(() => 'N/A');
      console.log(`    Link: ${link}`);

      const img = await card.locator('img').first().getAttribute('src').catch(() => 'N/A');
      console.log(`    Image: ${img?.substring(0, 80)}...`);

      const name = await card.locator('[class*="name"]').first().textContent().catch(() => 'N/A');
      console.log(`    Name: ${name?.substring(0, 80)}`);

      const price = await card.locator('[class*="price"]').first().textContent().catch(() => 'N/A');
      console.log(`    Price: ${price?.substring(0, 80)}`);
    }

  } finally {
    await browser.close();
    console.log('\n[Test] Browser closed');
  }
}

testScraperSimple().catch(console.error);