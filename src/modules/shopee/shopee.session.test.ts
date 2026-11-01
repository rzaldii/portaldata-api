import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Page } from 'playwright';
import { waitForManualCaptchaResolution } from './shopee.session';

test('waits for the visible challenge page to leave the verification route', async () => {
  let url = 'https://shopee.co.id/verify/traffic/error';
  let waits = 0;
  const page = {
    url: () => url,
    waitForTimeout: async () => {
      waits++;
      url = 'https://shopee.co.id/search?keyword=UMKM';
    },
  } as unknown as Page;

  assert.equal(await waitForManualCaptchaResolution(page, 1000), true);
  assert.equal(waits, 1);
});

test('returns false when manual verification does not clear before timeout', async () => {
  const page = {
    url: () => 'https://shopee.co.id/verify/traffic/error',
    waitForTimeout: async () => undefined,
  } as unknown as Page;

  assert.equal(await waitForManualCaptchaResolution(page, 0), false);
});
