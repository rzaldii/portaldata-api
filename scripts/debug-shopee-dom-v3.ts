#!/usr/bin/env node
// ============================================================
// Debug Shopee DOM Structure v3 - Find parent containers of links
// ============================================================

import { chromium, type Browser } from 'playwright';
import { config } from '../src/config/env';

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

    const fs = await import('fs');
    const path = await import('path');
    const cookieFile = path.resolve(process.cwd(), 'data', 'shopee-session', 'cookies.json');
    if (fs.existsSync(cookieFile)) {
      const sessionData = JSON.parse(fs.readFileSync(cookieFile, 'utf8'));
      if (sessionData.cookies && Array.isArray(sessionData.cookies)) {
        await context.addCookies(sessionData.cookies);
        console.log('[Debug] Loaded cookies from session');
      }
    }

    const page = await context.newPage();

    const searchUrl = 'https://shopee.co.id/search?keyword=UMKM%20Malang&page=0';
    console.log(`[Debug] Navigating to: ${searchUrl}`);

    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(10000);

    // Find all product links
    const links = await page.locator('a[href*="-i."]').all();
    console.log(`\n[Debug] Found ${links.length} product links`);

    // For each link, find its parent structure
    for (let i = 0; i < Math.min(links.length, 5); i++) {
      const link = links[i];
      const href = await link.getAttribute('href').catch(() => 'N/A');
      console.log(`\n  Link ${i}: ${href}`);

      // Check parent elements
      const parentInfo = await link.evaluate((el, index) => {
        const parents: any[] = [];
        let current: Element | null = el.parentElement;
        let depth = 0;
        while (current && depth < 10) {
          parents.push({
            tag: current.tagName.toLowerCase(),
            class: current.className || '',
            id: current.id || '',
            children: current.children.length,
            attrs: Array.from(current.attributes).map(a => `${a.name}="${a.value}"`).join(' ')
          });
          current = current.parentElement;
          depth++;
        }
        return parents;
      }, i);

      parentInfo.forEach((p, d) => {
        console.log(`    Parent ${d}: <${p.tag} class="${p.class}" id="${p.id}" children=${p.children} ${p.attrs}>`);
      });
    }

    // Also check for common grid containers
    console.log('\n[Debug] Checking potential grid containers...');
    const containerCandidates = [
      '[class*="row"]',
      '[class*="col-"]',
      '[class*="grid"]',
      '[class*="list"]',
      '[class*="feed"]',
      'main > div',
      'section > div',
    ];

    for (const selector of containerCandidates) {
      try {
        const count = await page.locator(selector).count();
        if (count > 0 && count < 100) { // Not too many
          console.log(`  ${selector} -> ${count} elements`);
          // Check first few
          const elements = await page.locator(selector).all();
          for (let i = 0; i < Math.min(elements.length, 3); i++) {
            const el = elements[i];
            const classAttr = await el.getAttribute('class').catch(() => 'N/A');
            const linkCount = await el.locator('a[href*="-i."]').count();
            if (linkCount > 0) {
              console.log(`    [${i}] class="${classAttr}" - HAS ${linkCount} PRODUCT LINKS!`);
            }
          }
        }
      } catch (e) {
        // ignore
      }
    }

    // Check for the specific elements Shopee uses
    console.log('\n[Debug] Checking Shopee-specific element patterns...');
    const shopeePatterns = [
      '[class*="shopee-search-item-result"]',
      '[class*="shop-search-result"]',
      '[class*="item-card"]',
      '[class*="product-card"]',
      '[class*="shopee-item-card"]',
      '[data-sqe*="item"]',
      '[class*="search-result"]',
    ];

    for (const selector of shopeePatterns) {
      try {
        const count = await page.locator(selector).count();
        if (count > 0) {
          console.log(`  ${selector} -> ${count} elements`);
          const elements = await page.locator(selector).all();
          for (let i = 0; i < Math.min(elements.length, 3); i++) {
            const el = elements[i];
            const classAttr = await el.getAttribute('class').catch(() => 'N/A');
            const linkCount = await el.locator('a[href*="-i."]').count();
            console.log(`    [${i}] class="${classAttr}", links: ${linkCount}`);
          }
        }
      } catch (e) {
        // ignore
      }
    }

  } finally {
    await browser.close();
    console.log('\n[Debug] Browser closed');
  }
}

debugShopeeDOM().catch(console.error);