#!/usr/bin/env node
// ============================================================
// Shopee Cookie Injection CLI
// Reads cookies from a secure JSON file and injects into session
// Usage: npx tsx scripts/inject-shopee-cookies.ts <path-to-cookies.json>
// ============================================================

import fs from 'fs';
import path from 'path';
import { injectCookiesToSession, type BrowserCookie } from '../src/modules/shopee/shopee.cookie-inject';

function showUsage(): void {
  console.log(`
Shopee Cookie Injection CLI
===========================

Usage:
  npx tsx scripts/inject-shopee-cookies.ts <cookies-file.json>

Arguments:
  cookies-file.json   Path to JSON file containing browser cookies array

Cookie File Format:
  Array of browser cookies (e.g., exported from EditThisCookie, Cookie-Editor):
  [
    {
      "domain": ".shopee.co.id",
      "name": "SPC_ST",
      "value": "your_token_here",
      "path": "/",
      "secure": true,
      "httpOnly": true,
      "sameSite": "unspecified",
      "expirationDate": 1827247503.371564
    },
    ...
  ]

Security Notes:
  - The cookies file should be GITIGNORED (add to .gitignore)
  - Never commit real cookies to source control
  - For CI/CD, use SHOPEE_COOKIES_JSON environment variable instead

Environment Variable Alternative:
  Set SHOPEE_COOKIES_JSON=<json-string-of-cookies-array>
  The scraper will automatically inject on startup.
`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);

  if (args.length === 0 || args[0] === '-h' || args[0] === '--help') {
    showUsage();
    process.exit(0);
  }

  const cookieFile = args[0];
  const resolvedPath = path.resolve(process.cwd(), cookieFile);

  if (!fs.existsSync(resolvedPath)) {
    console.error(`Error: Cookie file not found: ${resolvedPath}`);
    process.exit(1);
  }

  try {
    console.log(`Reading cookies from: ${resolvedPath}`);
    const raw = fs.readFileSync(resolvedPath, 'utf8');
    const cookies = JSON.parse(raw) as BrowserCookie[];

    if (!Array.isArray(cookies)) {
      console.error('Error: Cookie file must contain a JSON array');
      process.exit(1);
    }

    console.log(`Loaded ${cookies.length} cookies from file`);
    const success = injectCookiesToSession(cookies);

    if (success) {
      console.log('\n✓ Cookies successfully injected into Shopee session!');
      console.log('  The scraper will now use these cookies on next run.');
      console.log('  Session file: data/shopee-session/cookies.json');
    } else {
      console.error('\n✗ Failed to inject cookies');
      process.exit(1);
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(`Error: ${msg}`);
    process.exit(1);
  }
}

main();