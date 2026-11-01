#!/usr/bin/env node
// ============================================================
// Debug Shopee DOM Structure
// Navigates to Shopee search page and finds actual elements
// ============================================================

import { chromium, type Browser, type Page } from 'playwright';
import { config } from '../src/config/env';
import { createContext } from '../src/modules/shopee/shopee.session';

async function debugShopeeDOM(): Promise<void> {
  console.log('[Debug] Launching browser...');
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
    console.log(`[Debug] Navigating to: ${searchUrl}`);

    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForLoadState('networkidle', { timeout: 30000 }).catch(() => {});

    // Wait a bit for any dynamic content
    await page.waitForTimeout(3000);

    // Get page title and URL
    const title = await page.title();
    const url = page.url();
    console.log(`[Debug] Page title: ${title}`);
    console.log(`[Debug] Final URL: ${url}`);

    // Check for common container patterns
    const containerSelectors = [
      '[data-testid="spnSRProdCardList"]',
      '.shopee-search-item-result__items',
      '[data-sqe="items"]',
      '.row.shopee-search-item-result__items',
      '[class*="search-item-result"] [class*="items"]',
      'div[class*="shopee-search"] > div[class*="row"]',
      'main [class*="row"][class*="item"]',
      'main [class*="row"] > div[class*="col-"]',
      '[class*="search"] [class*="row"] > [class*="col-"]',
      '.shopee-page-search [class*="row"] [class*="col-"]',
      'div[data-page="search"] [class*="row"] [class*="col-"]',
      // Even more generic
      'main [class*="row"]',
      '[class*="row"] > [class*="col-"]',
      '[class*="product"]',
      '[class*="item"]',
      '[class*="card"]',
      'main',
      '#main',
      '.page-search',
    ];

    console.log('\n[Debug] Checking container selectors...');
    for (const selector of containerSelectors) {
      try {
        const count = await page.locator(selector).count();
        if (count > 0) {
          const first = page.locator(selector).first();
          const classAttr = await first.getAttribute('class').catch(() => 'N/A');
          const idAttr = await first.getAttribute('id').catch(() => 'N/A');
          console.log(`  ✓ ${selector} -> ${count} elements (class: ${classAttr}, id: ${idAttr})`);
        } else {
          console.log(`  ✗ ${selector} -> 0 elements`);
        }
      } catch (e) {
        console.log(`  ✗ ${selector} -> ERROR: ${e instanceof Error ? e.message : e}`);
      }
    }

    // Check for product links
    console.log('\n[Debug] Checking product link selectors...');
    const linkSelectors = [
      'a[href*="/i."]',
      'a[href*="-i."]',
      'a[href*="/product/"]',
      'a[data-sqe="link"]',
    ];
    for (const selector of linkSelectors) {
      try {
        const count = await page.locator(selector).count();
        if (count > 0) {
          const first = page.locator(selector).first();
          const href = await first.getAttribute('href').catch(() => 'N/A');
          console.log(`  ✓ ${selector} -> ${count} links (first: ${href})`);
        } else {
          console.log(`  ✗ ${selector} -> 0 links`);
        }
      } catch (e) {
        console.log(`  ✗ ${selector} -> ERROR: ${e instanceof Error ? e.message : e}`);
      }
    }

    // Get all elements with class containing "row" or "col" inside main
    console.log('\n[Debug] Looking for grid structure in main...');
    const gridElements = await page.locator('main [class*="row"]').all();
    console.log(`  Found ${gridElements.length} elements with class*="row" inside main`);

    for (let i = 0; i < Math.min(gridElements.length, 5); i++) {
      const el = gridElements[i];
      const classAttr = await el.getAttribute('class').catch(() => 'N/A');
      const children = await el.locator('[class*="col-"]').count();
      console.log(`    Row ${i}: class="${classAttr}", col children: ${children}`);
    }

    // Get all elements with class containing "col-"
    console.log('\n[Debug] All col-* elements...');
    const colElements = await page.locator('[class*="col-"]').all();
    console.log(`  Found ${colElements.length} elements with class*="col-"`);

    // Sample a few
    for (let i = 0; i < Math.min(colElements.length, 10); i++) {
      const el = colElements[i];
      const classAttr = await el.getAttribute('class').catch(() => 'N/A');
      const hasLink = await el.locator('a[href*="/i."]').count();
      const hasImg = await el.locator('img').count();
      if (hasLink > 0 || hasImg > 0) {
        console.log(`    Col ${i}: class="${classAttr}", links: ${hasLink}, images: ${hasImg}`);
      }
    }

    // Check for any Shopee-specific data attributes
    console.log('\n[Debug] Checking for Shopee data attributes...');
    const dataSqeElements = await page.locator('[data-sqe]').all();
    console.log(`  Found ${dataSqeElements.length} elements with data-sqe`);
    for (let i = 0; i < Math.min(dataSqeElements.length, 20); i++) {
      const el = dataSqeElements[i];
      const sqe = await el.getAttribute('data-sqe').catch(() => 'N/A');
      const classAttr = await el.getAttribute('class').catch(() => 'N/A');
      console.log(`    data-sqe="${sqe}", class="${classAttr}"`);
    }

    // Save full HTML for inspection
    const html = await page.content();
    const fs = await import('fs');
    const path = await import('path');
    const debugDir = path.resolve(process.cwd(), 'data', 'debug');
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    const htmlFile = path.join(debugDir, `shopee-search-${Date.now()}.html`);
    fs.writeFileSync(htmlFile, html, 'utf8');
    console.log(`\n[Debug] Full HTML saved to: ${htmlFile}`);
    console.log(`[Debug] HTML size: ${html.length} chars`);

  } finally {
    await browser.close();
    console.log('[Debug] Browser closed');
  }
}

debugShopeeDOM().catch(console.error);