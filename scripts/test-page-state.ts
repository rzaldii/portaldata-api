#!/usr/bin/env node
// ============================================================
// Check actual page state and content
// ============================================================

import { chromium } from 'playwright';
import { config } from '../src/config/env';

async function testPageState(): Promise<void> {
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

    // Track responses
    page.on('response', async resp => {
      const url = resp.url();
      if (url.includes('api') || url.includes('search')) {
        console.log(`[Network] ${resp.status()} ${url}`);
      }
    });

    const searchUrl = 'https://shopee.co.id/search?keyword=UMKM%20Malang&page=0';
    console.log(`[Test] Navigating to: ${searchUrl}`);

    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(15000);

    const title = await page.title();
    const url = page.url();
    console.log(`\n[Test] Page title: ${title}`);
    console.log(`[Test] Final URL: ${url}`);

    // Check if we're on a captcha or login page
    const bodyText = await page.locator('body').textContent().catch(() => '') || '';
    console.log(`\n[Test] Body text length: ${bodyText.length}`);

    if (bodyText.toLowerCase().includes('captcha') || bodyText.toLowerCase().includes('verify')) {
      console.log('[Test] WARNING: Possible captcha/verification page detected!');
    }

    // Check for search results elements
    const hasSearchResults = await page.locator('text=Hasil pencarian, text=Produk, text=items, text=barang').count();
    console.log(`[Test] Search result indicators: ${hasSearchResults}`);

    // Get all list items
    const allLi = await page.locator('li').all();
    console.log(`[Test] Total <li> elements: ${allLi.length}`);

    // Check for specific patterns in li classes
    const liWithClass = await page.locator('li[class]').all();
    console.log(`[Test] <li> elements with class: ${liWithClass.length}`);

    // Sample some li elements
    for (let i = 0; i < Math.min(liWithClass.length, 20); i++) {
      const cls = await liWithClass[i].getAttribute('class').catch(() => '');
      if (cls && (cls.includes('col') || cls.includes('item') || cls.includes('result') || cls.includes('shopee'))) {
        console.log(`  li[${i}]: class="${cls}"`);
      }
    }

    // Check all ul elements
    const allUl = await page.locator('ul').all();
    console.log(`\n[Test] Total <ul> elements: ${allUl.length}`);
    for (let i = 0; i < Math.min(allUl.length, 10); i++) {
      const cls = await allUl[i].getAttribute('class').catch(() => '');
      if (cls) console.log(`  ul[${i}]: class="${cls}"`);
    }

    // Check all section elements
    const allSection = await page.locator('section').all();
    console.log(`\n[Test] Total <section> elements: ${allSection.length}`);
    for (let i = 0; i < Math.min(allSection.length, 10); i++) {
      const cls = await allSection[i].getAttribute('class').catch(() => '');
      if (cls) console.log(`  section[${i}]: class="${cls}"`);
    }

    // Save HTML for inspection
    const html = await page.content();
    const debugDir = path.resolve(process.cwd(), 'data', 'debug');
    if (!fs.existsSync(debugDir)) {
      fs.mkdirSync(debugDir, { recursive: true });
    }
    const htmlFile = path.join(debugDir, `shopee-search-test-${Date.now()}.html`);
    fs.writeFileSync(htmlFile, html, 'utf8');
    console.log(`\n[Test] Full HTML saved to: ${htmlFile}`);
    console.log(`[Test] HTML size: ${html.length} chars`);

  } finally {
    await browser.close();
    console.log('\n[Test] Browser closed');
  }
}

testPageState().catch(console.error);