# Shopee UMKM Scraper Documentation

## Overview

The Shopee Scraper is a Playwright-based web scraper designed to extract UMKM (Micro, Small, and Medium Enterprises) store and product data from Shopee Indonesia for the Malang/East Java regions. It handles anti-bot measures, CAPTCHA challenges, and session persistence.

## Architecture

```
src/modules/shopee/
├── shopee.scraper.ts      # Main scraper class (ShopeeScraper)
├── shopee.session.ts      # Session management, browser context, stealth scripts
├── shopee.selectors.ts    # Centralized DOM selectors with fallbacks
├── shopee.types.ts        # TypeScript interfaces
├── shopee.cookie-inject.ts # Cookie injection utilities
├── index.ts               # Module exports
```

### Key Components

| Component | Purpose |
|-----------|---------|
| `ShopeeScraper` | Main orchestration class for search, shop, and product scraping |
| `createContext()` | Creates stealth browser context with anti-detection scripts |
| `saveSession()/loadSession()` | Persists cookies & localStorage to disk |
| `searchProducts()` | DOM-based search results scraping (primary method) |
| `searchProductsApi()` | API-based search (consistently returns 403, kept as fallback) |
| `scrapeSearchQuery()` | Multi-page scraping with checkpointing |
| `scrapeProduct()` | Product detail page enrichment (gets real `shop_name`) |
| `scrapeShop()` | Shop detail page scraping |

## Configuration

Environment variables (via `src/config/env.ts`):

| Variable | Default | Description |
|----------|---------|-------------|
| `SHOPEE_SEARCH_QUERIES` | `"UMKM Malang,UMKM Kabupaten Malang,UMKM Jawa Timur"` | Comma-separated search queries |
| `SHOPEE_MAX_PAGES_PER_QUERY` | `50` | Max pages per query |
| `SHOPEE_MAX_ITEMS_PER_PAGE` | `20` | Items to extract per page (prevents timeout) |
| `SHOPEE_REQUEST_DELAY_MS` | `8000` | Base delay between requests (human-like) |
| `SHOPEE_TIMEOUT_MS` | `60000` | Navigation timeout |
| `SHOPEE_HEADLESS` | `"true"` | Run headless (set `false` for manual CAPTCHA) |
| `SHOPEE_STEALTH_MODE` | `"true"` | Enable anti-detection scripts |
| `SHOPEE_BLOCK_RESOURCES` | `"true"` | Block images/css for speed |
| `SHOPEE_USER_AGENT` | Chrome 120 UA | Custom user agent |

## Anti-Detection Measures

### Stealth Scripts (`shopee.session.ts`)
Injected via `context.addInitScript()`:
- `navigator.webdriver = false`
- Mock `chrome.runtime`
- Mock `navigator.permissions`
- Mock `navigator.plugins` (Chrome PDF, Native Client)
- Mock `navigator.languages` = `['id-ID', 'id', 'en-US', 'en']`
- Mock `navigator.hardwareConcurrency = 8`
- Mock `navigator.deviceMemory = 8`
- Mock `navigator.platform = 'Win32'`
- Canvas fingerprinting noise injection

### Browser Launch Args
```typescript
[
  '--disable-blink-features=AutomationControlled',
  '--disable-dev-shm-usage',
  '--no-sandbox',
  '--disable-setuid-sandbox',
  '--disable-web-security',
  '--disable-features=IsolateOrigins,site-per-process',
  '--disable-background-networking',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
  '--disable-ipc-flooding-protection',
]
```

### Request Interception
All requests get realistic headers:
```typescript
{
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
  'Accept-Encoding': 'gzip, deflate, br',
  'Cache-Control': 'max-age=0',
  'Sec-Ch-Ua': '"Not_A Brand";v="8", "Chromium";v="120", "Google Chrome";v="120"',
  'Sec-Ch-Ua-Mobile': '?0',
  'Sec-Ch-Ua-Platform': '"Windows"',
  'Sec-Fetch-Dest': 'document',
  'Sec-Fetch-Mode': 'navigate',
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-User': '?1',
  'Upgrade-Insecure-Requests': '1',
}
```

### Human-like Behavior (`simulateHumanBehavior()`)
- Random mouse movements (3x with variable steps)
- Gradual scrolling (3-6 steps, 300-800px each)
- Variable delays: 2-5s initial, 0.5-1.5s between actions, 1-3s final

### Session Warmup
On initialization, visits `https://shopee.co.id` homepage:
- Waits 2-4s
- Scrolls 300px
- Saves session cookies

## CAPTCHA Handling

### Detection (`detectCaptcha()`)
Checks for:
- URL patterns: `/verify/traffic/error`, `/verify/captcha`, `/verify/v2`
- DOM selectors: `#captcha`, `.captcha-container`, `.geetest_*`, `[class*="captcha"]`, `[class*="verify"]`, iframes

### Resolution
- **Headless mode**: Throws `ShopeeScraperError` (non-retryable)
- **Visible mode** (`SHOPEE_HEADLESS=false`): Polls for 5 minutes, waits for manual resolution in browser

## Data Flow

```
runFullShopeeIngestion() (ingestion.service.ts)
    │
    ├─► scrapeMultipleQueries()
    │       │
    │       └─► scrapeSearchQuery() ─────────────────────┐
    │               │                                    │
    │               ├─► searchProducts() (DOM scraping)  │
    │               │       │                            │
    │               │       ├─► navigateWithRetry()      │
    │               │       ├─► handleCaptcha()          │
    │               │       ├─► simulateHumanBehavior()  │
    │               │       └─► extractSearchItems()     │
    │               │               │                    │
    │               │               └─► extractSearchItem() (single evaluate() call)
    │               │                       │
    │               │                       └─► Returns ShopeeSearchItem[]
    │               │
    │               └─► For each item: scrapeProduct() ──► Gets real shop_name
    │                       │
    │                       └─► extractProductDetail()
    │                               │
    │                               └─► Returns ShopeeProductDetail (with shop_name)
    │
    ├─► normalizeStores() / normalizeProducts()
    ├─► upsertStores() / upsertProducts() (PostgreSQL)
    └─► saveCheckpoint()
```

## Selector Strategy (`shopee.selectors.ts`)

Uses `SelectorPriority` arrays with fallbacks:

```typescript
// Example: searchItemCard has 10+ fallbacks
searchItemCard: [
  '[data-testid="spnSRProdCardWrapper"]',
  '.shopee-search-item-result__item',
  '[data-sqe="item"]',
  '[class*="search-item-card"]',
  // ... 7 more
]

// trySelectors() tries each until one matches
```

## Database Schema

### `umkm_stores`
| Column | Type | Source |
|--------|------|--------|
| `source_store_id` | `text` | `shopee:{shopid}` |
| `store_name` | `text` | `shop_name` from product detail |
| `kabupaten`/`kecamatan` | `text` | Parsed from `shop_location` |
| `rating` | `numeric` | `shop_rating_star` |
| `sold_count` | `bigint` | Aggregated from products |

### `umkm_products`
| Column | Type | Source |
|--------|------|--------|
| `source_product_id` | `text` | `shopee:{itemid}` |
| `store_source_id` | `text` | `shopee:{shopid}` (FK) |
| `product_name` | `text` | `name` |
| `price` | `bigint` | IDR (from `price` / 100000) |
| `rating` | `numeric` | `rating_star` |
| `sold_count` | `bigint` | `historical_sold` |

## Running the Scraper

### Single Query Test (Visible Browser)
```powershell
cd C:\Users\lio\Documents\PortalData\portaldata-api
$env:SHOPEE_HEADLESS="false"
$env:SHOPEE_MAX_PAGES_PER_QUERY="1"
$env:SHOPEE_SEARCH_QUERIES="UMKM Malang"
node --require ts-node/register -e "const { runFullShopeeIngestion } = require('./src/modules/dashboard/umkm/ingestion/ingestion.service.ts'); runFullShopeeIngestion().then(() => console.log('Done')).catch(e => { console.error(e); process.exit(1); })"
```

### Full Ingestion
```powershell
$env:SHOPEE_HEADLESS="false"
$env:SHOPEE_MAX_PAGES_PER_QUERY="50"
$env:SHOPEE_SEARCH_QUERIES="UMKM Malang,UMKM Kabupaten Malang,UMKM Jawa Timur"
node --require ts-node/register -e "const { runFullShopeeIngestion } = require('./src/modules/dashboard/umkm/ingestion/ingestion.service.ts'); runFullShopeeIngestion().then(() => console.log('Done')).catch(e => { console.error(e); process.exit(1); })"
```

### Headless (CI/Production)
```powershell
$env:SHOPEE_HEADLESS="true"
$env:SHOPEE_MAX_PAGES_PER_QUERY="50"
node --require ts-node/register -e "const { runFullShopeeIngestion } = require('./src/modules/dashboard/umkm/ingestion/ingestion.service.ts'); runFullShopeeIngestion().then(() => console.log('Done')).catch(e => { console.error(e); process.exit(1); })"
```

## Common Issues & Solutions

| Issue | Solution |
|-------|----------|
| CAPTCHA on every page | Use visible mode (`SHOPEE_HEADLESS=false`), solve manually once, cookies persist |
| Timeout during extraction | Reduce `SHOPEE_MAX_ITEMS_PER_PAGE` (default 20) |
| Empty shop_name | Product detail enrichment runs before store upsert |
| "Shop {id}" names | Selector fallback to URL slug parsing |
| Session not persisting | Check `data/shopee-session/cookies.json` permissions |
| Memory pressure | `maxPagesBeforeRestart = 100` restarts context periodically |

## Error Classification (`ShopeeScraperError`)

| Code | Retryable | Description |
|------|-----------|-------------|
| `CAPTCHA` | ❌ | Traffic verification required |
| `RATE_LIMIT` | ✅ | 429 / too many requests |
| `LOGIN_REQUIRED` | ❌ | Auth needed |
| `SELECTOR` | ✅ | DOM element not found |
| `NAVIGATION` | ✅ | Timeout / network error |
| `PARSE` | ❌ | JSON/parse failure |
| `UNKNOWN` | ✅ | Other errors |

## Checkpointing

Progress saved to `shopee_ingestion_runs` table:
- `last_scraped_page` - Resume from page
- `checkpoint_data` - JSON blob with intermediate state
- `status` - `running` / `succeeded` / `partial` / `failed` / `cancelled`

## Performance Notes

- **Parallelism**: `concurrencyLimit = 1` (sequential for safety)
- **Items/page**: Limited to 20 (configurable)
- **Cache**: In-memory with TTL (search: 1h, detail: 24h)
- **Browser restart**: Every 100 pages to prevent memory leaks

## Extending the Scraper

### Add New Search Query
```bash
SHOPEE_SEARCH_QUERIES="UMKM Malang,UMKM Surabaya,UMKM Bandung"
```

### Custom Selectors
Add to `SelectorPriority` in `shopee.selectors.ts`

### New Data Fields
1. Add to `ShopeeSearchItem` / `ShopeeProductDetail` in `shopee.types.ts`
2. Extract in `extractSearchItem()` / `extractProductDetail()`
3. Normalize in `ingestion.service.ts`
4. Add DB columns + upsert logic

## Debugging

Enable debug logs:
```bash
DEBUG=pw:api node --require ts-node/register ...
```

Key log prefixes:
- `[ShopeeScraper]` - Scraper operations
- `[ShopeeSession]` - Session/cookie management
- `[ShopeeBrowser]` - Console errors from page
- `[ShopeeCookieInject]` - Cookie injection
- `[Ingestion]` - Pipeline orchestration