import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShopeeScraper, ShopeeScraperError, parseSoldCount } from './shopee.scraper';
import type { Page } from 'playwright';
import { mapSearchItemToProduct, mapSearchItemToStore } from './shopee.mapper';

test('parses Shopee Indonesian abbreviated sold counts', () => {
  assert.equal(parseSoldCount('1RB+ Terjual'), 1000);
  assert.equal(parseSoldCount('2,5RB+ Terjual'), 2500);
  assert.equal(parseSoldCount('1,2JT Terjual'), 1_200_000);
  assert.equal(parseSoldCount('800 Terjual'), 800);
  assert.equal(parseSoldCount('1.200 Terjual'), 1200);
});

test('preserves canonical product URL and separates product and shop ratings', () => {
  const item = {
    itemid: 7,
    shopid: 9,
    name: 'Product name',
    shop_name: 'Real store name',
    shop_rating_star: 4.8,
    product_url: 'https://shopee.co.id/product-slug-i.9.7',
    price: 12000,
    rating_star: 4.9,
    image: '',
  };
  const product = mapSearchItemToProduct(item, 'shopee:9');
  const store = mapSearchItemToStore(item);

  assert.equal(product.product_url, item.product_url);
  assert.equal(product.rating, 4.9);
  assert.equal(store.store_name, 'Real store name');
  assert.equal(store.rating, 4.8);
});

test('headless scraper stops on a traffic-verification page', async () => {
  const scraper = new ShopeeScraper({ headless: true });
  const handleCaptcha = (scraper as unknown as { handleCaptcha(page: Page): Promise<void> }).handleCaptcha.bind(scraper);
  const page = { url: () => 'https://shopee.co.id/verify/traffic/error' } as unknown as Page;

  await assert.rejects(handleCaptcha(page), (error: unknown) =>
    error instanceof ShopeeScraperError && error.code === 'CAPTCHA'
  );
});

test('visible scraper waits while manual traffic verification is active', async () => {
  const scraper = new ShopeeScraper({ headless: false });
  const handleCaptcha = (scraper as unknown as { handleCaptcha(page: Page): Promise<void> }).handleCaptcha.bind(scraper);
  let url = 'https://shopee.co.id/verify/traffic/error';
  const page = {
    url: () => url,
    waitForTimeout: async () => { url = 'https://shopee.co.id/search?keyword=UMKM'; },
  } as unknown as Page;

  await handleCaptcha(page);
  assert.equal(url, 'https://shopee.co.id/search?keyword=UMKM');
});
