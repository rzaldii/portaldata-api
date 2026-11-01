#!/usr/bin/env node
// ============================================================
// Test updated selectors against live Shopee page (matches debug script)
// ============================================================

import { chromium } from 'playwright';
import { config } from '../src/config/env';

async function testSelectors(): Promise<void> {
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

    const searchUrl = 'https://shopee.co.id/search?keyword=UMKM%20Malang&page=0';
    console.log(`[Test] Navigating to: ${searchUrl}`);

    // Use domcontentloaded and wait longer - matches debug script
    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(10000);  // Wait 10 seconds like debug script

    // Test the key selectors (updated based on debug findings)
    const selectors = {
      itemContainer: 'ul.row.shopee-search-item-result__items',
      itemContainerAlt: 'section.shopee-search-item-result',
      itemCard: 'li.col-xs-2-4.shopee-search-item-result__item[data-sqe="item"]',
      itemCardAlt: 'li.gIUnov',
      itemLink: 'a[href*="-i."]',
    };

    console.log('\n[Test] Testing selectors...');
    for (const [name, selector] of Object.entries(selectors)) {
      try {
        const count = await page.locator(selector).count();
        console.log(`  ${name} (${selector}) -> ${count} elements`);
        if (count > 0 && name !== 'itemLink') {
          const first = page.locator(selector).first();
          const classAttr = await first.getAttribute('class').catch(() => 'N/A');
          console.log(`    First class: ${classAttr}`);
        }
      } catch (e) {
        console.log(`  ${name} (${selector}) -> ERROR: ${e instanceof Error ? e.message : e}`);
      }
    }

    // Test extraction from cards
    console.log('\n[Test] Testing item extraction from primary card selector...');
    const cards = await page.locator('li.col-xs-2-4.shopee-search-item-result__item[data-sqe="item"]').all();
    console.log(`Found ${cards.length} cards with primary selector`);

    for (let i = 0; i < Math.min(cards.length, 3); i++) {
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

      const sold = await card.locator('[class*="sold"], [class*="terjual"]').first().textContent().catch(() => 'N/A');
      console.log(`    Sold: ${sold?.substring(0, 80)}`);
    }

    // Test gIUnov cards too
    console.log('\n[Test] Testing gIUnov cards...');
    const gCards = await page.locator('li.gIUnov').all();
    console.log(`Found ${gCards.length} cards with gIUnov selector`);

    for (let i = 0; i < Math.min(gCards.length, 3); i++) {
      const card = gCards[i];
      console.log(`\n  gCard ${i}:`);

      const link = await card.locator('a[href*="-i."]').first().getAttribute('href').catch(() => 'N/A');
      console.log(`    Link: ${link}`);

      const name = await card.locator('[role="group"]').first().getAttribute('aria-label').catch(() => 'N/A');
      console.log(`    Aria-label: ${name}`);
    }

  } finally {
    await browser.close();
    console.log('\n[Test] Browser closed');
  }
}

testSelectors().catch(console.error);