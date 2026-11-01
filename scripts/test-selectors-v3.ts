#!/usr/bin/env node
// ============================================================
// Test updated selectors - with page state check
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

    // Check page state
    const title = await page.title();
    const url = page.url();
    console.log(`\n[Test] Page title: ${title}`);
    console.log(`[Test] Current URL: ${url}`);

    // Check if on verification page
    if (url.includes('verify') || title.includes('verify') || title.includes('Verify')) {
      console.log('[Test] WARNING: On verification page!');
    }

    // Check body for search results
    const bodyText = await page.locator('body').textContent().catch(() => '') || '';
    console.log(`[Test] Body text length: ${bodyText.length}`);
    if (bodyText.includes('Hasil pencarian') || bodyText.includes('Produk') || bodyText.includes('items found')) {
      console.log('[Test] Search results text found in body');
    }

    // Test the link selector first
    const linkCount = await page.locator('a[href*="-i."]').count();
    console.log(`\n[Test] a[href*="-i."] -> ${linkCount} links`);

    if (linkCount > 0) {
      const links = await page.locator('a[href*="-i."]').all();
      for (let i = 0; i < Math.min(links.length, 5); i++) {
        const href = await links[i].getAttribute('href').catch(() => 'N/A');
        console.log(`  Link ${i}: ${href}`);
      }
    }

    // Test the key selectors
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

    // Also check for all li elements with class
    console.log('\n[Test] All li elements with class...');
    const allLi = await page.locator('li[class]').all();
    console.log(`Total li with class: ${allLi.length}`);
    for (let i = 0; i < Math.min(allLi.length, 30); i++) {
      const cls = await allLi[i].getAttribute('class').catch(() => '');
      if (cls && (cls.includes('col') || cls.includes('item') || cls.includes('result') || cls.includes('gIUnov') || cls.includes('shopee'))) {
        console.log(`  li[${i}]: class="${cls}"`);
      }
    }

    // Check all ul elements
    console.log('\n[Test] All ul elements with class...');
    const allUl = await page.locator('ul[class]').all();
    console.log(`Total ul with class: ${allUl.length}`);
    for (let i = 0; i < Math.min(allUl.length, 20); i++) {
      const cls = await allUl[i].getAttribute('class').catch(() => '');
      if (cls) console.log(`  ul[${i}]: class="${cls}"`);
    }

    // Check all section elements
    console.log('\n[Test] All section elements with class...');
    const allSection = await page.locator('section[class]').all();
    console.log(`Total section with class: ${allSection.length}`);
    for (let i = 0; i < Math.min(allSection.length, 10); i++) {
      const cls = await allSection[i].getAttribute('class').catch(() => '');
      if (cls) console.log(`  section[${i}]: class="${cls}"`);
    }

  } finally {
    await browser.close();
    console.log('\n[Test] Browser closed');
  }
}

testSelectors().catch(console.error);