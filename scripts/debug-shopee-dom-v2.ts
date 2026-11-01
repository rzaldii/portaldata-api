#!/usr/bin/env node
// ============================================================
// Debug Shopee DOM Structure v2
// Waits for actual content to load, doesn't block resources
// ============================================================

import { chromium, type Browser, type Page } from 'playwright';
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

    // Load cookies from session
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

    // Track network requests
    const requests: string[] = [];
    page.on('request', req => {
      if (req.url().includes('api') || req.url().includes('search') || req.url().includes('item')) {
        requests.push(`${req.method()} ${req.url()}`);
      }
    });

    page.on('response', async resp => {
      const url = resp.url();
      if (url.includes('api') || url.includes('search') || url.includes('item')) {
        const status = resp.status();
        console.log(`[Network] ${status} ${url}`);
      }
    });

    const searchUrl = 'https://shopee.co.id/search?keyword=UMKM%20Malang&page=0';
    console.log(`[Debug] Navigating to: ${searchUrl}`);

    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });

    // Wait longer for JS to load content
    console.log('[Debug] Waiting for content to load...');
    await page.waitForTimeout(10000);

    // Check for any content now
    const title = await page.title();
    const url = page.url();
    console.log(`[Debug] Page title: ${title}`);
    console.log(`[Debug] Final URL: ${url}`);

    // Check for product links again after waiting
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

    // Check for any elements with class
    const allElements = await page.locator('*').all();
    console.log(`\n[Debug] Total DOM elements: ${allElements.length}`);

    // Look for elements with data attributes
    const dataAttrs = await page.locator('[data-*]').all();
    console.log(`[Debug] Elements with data-* attributes: ${dataAttrs.length}`);

    // Check for common Shopee components
    const testSelectors = [
      '[class*="shop-search-result"]',
      '[class*="search-result"]',
      '[class*="list-item"]',
      '[class*="product-card"]',
      '[class*="item-card"]',
      '[class*="col-xs-2"]',
      '[class*="col-xs-3"]',
      '[class*="col-xs-4"]',
      'div.shopee-search-item-result__item',
      '.shopee-search-item-result__item',
      '[data-sqe="item"]',
      'section[class*="search"]',
      'div[class*="search"] > div[class*="row"]',
    ];

    console.log('\n[Debug] Checking common Shopee selectors...');
    for (const selector of testSelectors) {
      try {
        const count = await page.locator(selector).count();
        if (count > 0) {
          const first = page.locator(selector).first();
          const classAttr = await first.getAttribute('class').catch(() => 'N/A');
          console.log(`  ✓ ${selector} -> ${count} elements (class: ${classAttr})`);
        } else {
          console.log(`  ✗ ${selector} -> 0 elements`);
        }
      } catch (e) {
        console.log(`  ✗ ${selector} -> ERROR`);
      }
    }

    // Check if there's an iframe
    const iframes = await page.locator('iframe').all();
    console.log(`\n[Debug] Iframes found: ${iframes.length}`);
    for (let i = 0; i < iframes.length; i++) {
      try {
        const src = await iframes[i].getAttribute('src').catch(() => 'N/A');
        console.log(`  Iframe ${i}: ${src}`);
      } catch {}
    }

    // Check shadow DOM
    const shadowHosts = await page.evaluate(() => {
      const hosts: string[] = [];
      document.querySelectorAll('*').forEach(el => {
        if (el.shadowRoot) {
          hosts.push(el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className ? '.' + el.className.split(' ').join('.') : ''));
        }
      });
      return hosts;
    });
    console.log(`[Debug] Shadow DOM hosts: ${shadowHosts.length}`);
    shadowHosts.forEach(h => console.log(`  ${h}`));

    // Print network requests
    console.log('\n[Debug] Captured API/Search requests:');
    requests.slice(0, 20).forEach(r => console.log(`  ${r}`));

    // Save HTML
    const html = await page.content();
    const debugDir = path.resolve(process.cwd(), 'data', 'debug');
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    const htmlFile = path.join(debugDir, `shopee-search-v2-${Date.now()}.html`);
    fs.writeFileSync(htmlFile, html, 'utf8');
    console.log(`\n[Debug] Full HTML saved to: ${htmlFile}`);
    console.log(`[Debug] HTML size: ${html.length} chars`);

  } finally {
    await browser.close();
    console.log('[Debug] Browser closed');
  }
}

debugShopeeDOM().catch(console.error);