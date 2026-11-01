#!/usr/bin/env node
// ============================================================
// Test using exact debug script approach
// ============================================================

import { chromium } from 'playwright';
import { config } from '../src/config/env';
import * as fs from 'fs';
import * as path from 'path';

async function testDebugApproach(): Promise<void> {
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

    // Load cookies from session file (like debug script)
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

    await page.goto(searchUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(10000);

    const title = await page.title();
    const url = page.url();
    console.log(`[Test] Page title: ${title}`);
    console.log(`[Test] Current URL: ${url}`);

    // Test link selector
    const linkCount = await page.locator('a[href*="-i."]').count();
    console.log(`\n[Test] a[href*="-i."] -> ${linkCount} links`);

    if (linkCount > 0) {
      const links = await page.locator('a[href*="-i."]').all();
      for (let i = 0; i < Math.min(links.length, 5); i++) {
        const href = await links[i].getAttribute('href').catch(() => 'N/A');
        console.log(`  Link ${i}: ${href}`);
      }
    }

    // Test container
    const container = await page.locator('ul.row.shopee-search-item-result__items').first();
    const containerCount = await container.count();
    console.log(`\n[Test] Container count: ${containerCount}`);

    if (containerCount > 0) {
      const cards = await container.locator('li.col-xs-2-4.shopee-search-item-result__item[data-sqe="item"]').all();
      console.log(`[Test] Cards in container: ${cards.length}`);

      for (let i = 0; i < Math.min(cards.length, 3); i++) {
        const card = cards[i];
        const link = await card.locator('a[href*="-i."]').first().getAttribute('href').catch(() => 'N/A');
        console.log(`  Card ${i}: ${link}`);
      }
    }

  } finally {
    await browser.close();
    console.log('\n[Test] Browser closed');
  }
}

testDebugApproach().catch(console.error);