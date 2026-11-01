// ============================================================
// Shopee DOM Selectors
// Centralized for easy maintenance when Shopee updates their UI
// ============================================================

export const ShopeeSelectors = {
  // Search Results Page
  search: {
    // Container for all product items - primary selectors (UPDATED based on actual DOM)
    itemContainer: 'ul.row.shopee-search-item-result__items',
    // Alternative containers - more generic fallbacks for current Shopee DOM
    itemContainerAlt: 'section.shopee-search-item-result',
    itemContainerAlt2: '[data-sqe="items"]',
    itemContainerAlt3: '.shopee-search-item-result__items',
    itemContainerAlt4: '[class*="search-item-result"] [class*="items"]',
    itemContainerAlt5: 'ul[class*="row"][class*="items"]',
    itemContainerAlt6: 'main ul[class*="row"]',
    // More generic fallbacks that match current Shopee DOM
    itemContainerAlt7: 'main [class*="row"] > [class*="col-"]',
    itemContainerAlt8: '[class*="search"] [class*="row"] > [class*="col-"]',
    itemContainerAlt9: '.shopee-page-search [class*="row"] [class*="col-"]',
    itemContainerAlt10: 'div[data-page="search"] [class*="row"] [class*="col-"]',

    // Individual product card - multiple fallbacks (UPDATED based on actual DOM)
    itemCard: 'li.col-xs-2-4.shopee-search-item-result__item[data-sqe="item"]',
    itemCardAlt: 'li.gIUnov',
    itemCardAlt2: 'li.shopee-search-item-result__item',
    itemCardAlt3: '[data-sqe="item"]',
    itemCardAlt4: '.col-xs-2-4',
    itemCardAlt5: '[class*="col-xs-2"][class*="shopee-search"]',
    itemCardAlt6: 'a[href*="-i."] > div > div',
    itemCardAlt7: '[class*="shop-search-result"] [class*="item"]',
    // More generic card selectors for current DOM
    itemCardAlt8: 'li[class*="col-"][class*="shopee"]',
    itemCardAlt9: '[data-sqe="item"] > div',
    itemCardAlt10: 'div[class*="product-card"]',

    // Product link - generic pattern for product links
    itemLink: 'a[href*="-i."]',
    itemLinkAlt: 'a[href*="/i."]',
    itemLinkAlt2: 'a[data-sqe="link"]',
    itemLinkAlt3: 'a[href*="/product/"]',

    // Product image - generic image selectors within product cards
    itemImage: 'img[data-testid="spnSRProdCardImg"]',
    itemImageAlt: '.shopee-image-fade-in img',
    itemImageAlt2: '[data-sqe="item-image"]',
    itemImageAlt3: '[class*="item"] img[src*="shopee"]',
    itemImageAlt4: '[class*="product"] img',
    itemImageAlt5: 'a[href*="-i."] img',

    // Product name - generic name selectors (UPDATED with more fallbacks)
    itemName: '[data-testid="spnSRProdCardName"]',
    itemNameAlt: '.shopee-search-item-result__item-name',
    itemNameAlt2: '[data-sqe="item-name"]',
    itemNameAlt3: '[class*="item-name"]',
    itemNameAlt4: '[class*="product-name"]',
    itemNameAlt5: 'a[href*="-i."] [class*="name"]',
    itemNameAlt6: 'div[class*="name"]:not([class*="shop"])',
    // More generic fallbacks for current DOM
    itemNameAlt7: '[class*="ProductCard"] [class*="name"]',
    itemNameAlt8: '[class*="item"] [class*="title"]',
    itemNameAlt9: 'a[href*="-i."] > div > div:first-child',
    itemNameAlt10: 'a[href*="-i."] [class*="text"]',

    // Product price - generic price selectors (UPDATED with more fallbacks)
    itemPrice: '[data-testid="spnSRProdCardPrice"]',
    itemPriceAlt: '.shopee-search-item-result__item-price',
    itemPriceAlt2: '[data-sqe="item-price"]',
    itemPriceAlt3: '[class*="item-price"]',
    itemPriceAlt4: '[class*="product-price"]',
    itemPriceAlt5: '[class*="price"]:not([class*="original"])',
    // More generic fallbacks for current DOM
    itemPriceAlt6: '[class*="ProductCard"] [class*="price"]',
    itemPriceAlt7: '[class*="item"] [class*="price"]',
    itemPriceAlt8: '[data-sqe="price"]',
    itemPriceAlt9: 'div[class*="price"]:not([class*="original"]):not([class*="discount"])',

    // Original price (before discount)
    itemOriginalPrice: '.shopee-search-item-result__item-original-price',
    itemOriginalPriceAlt: '[data-sqe="item-original-price"]',
    itemOriginalPriceAlt2: '[class*="original-price"]',
    itemOriginalPriceAlt3: '[class*="price-original"]',

    // Discount
    itemDiscount: '[data-testid="spnSRProdCardDiscount"]',
    itemDiscountAlt: '.shopee-search-item-result__item-discount',
    itemDiscountAlt2: '[data-sqe="item-discount"]',
    itemDiscountAlt3: '[class*="discount"]',
    itemDiscountAlt4: '[class*="percent"]',

    // Rating
    itemRating: '[data-testid="spnSRProdCardRating"]',
    itemRatingAlt: '.shopee-search-item-result__item-rating',
    itemRatingAlt2: '[data-sqe="item-rating"]',
    itemRatingAlt3: '[class*="rating"]',
    itemRatingAlt4: '[aria-label*="rating"]',

    // Shop name - UPDATED with more specific fallbacks
    itemShopName: '[data-testid="spnSRProdCardShopName"]',
    itemShopNameAlt: '.shopee-search-item-result__item-shop',
    itemShopNameAlt2: '[data-sqe="item-shop"]',
    // More specific shop name selectors (avoid overly broad class* matches)
    itemShopNameAlt3: '[class*="shop-name"]:not([class*="product"])',
    itemShopNameAlt4: '[class*="seller-name"]:not([class*="product"])',
    itemShopNameAlt5: 'a[href*="/shop/"] + [class*="name"]',
    itemShopNameAlt6: '[class*="ShopName"]',
    itemShopNameAlt7: '[class*="shopName"]',
    // Direct shop link text/aria-label
    itemShopNameAlt8: 'a[href*="/shop/"]',

    // Shop link
    itemShopLink: 'a[href*="/shop/"]',
    itemShopLinkAlt: '[data-sqe="shop-link"]',

    // Location
    itemLocation: '[data-testid="spnSRProdCardLocation"]',
    itemLocationAlt: '.shopee-search-item-result__item-location',
    itemLocationAlt2: '[data-sqe="item-location"]',
    itemLocationAlt3: '[class*="location"]:not([class*="shop"])',
    itemLocationAlt4: '[class*="shop-location"]',

    // Sold count
    itemSoldCount: '[data-testid="spnSRProdCardSoldCount"]',
    itemSoldCountAlt: '.shopee-search-item-result__item-sold',
    itemSoldCountAlt2: '[data-sqe="item-sold"]',
    itemSoldCountAlt3: '[class*="sold"]',
    itemSoldCountAlt4: '[class*="terjual"]',

    // Pagination
    pagination: '.shopee-page-controller',
    paginationAlt: '[data-sqe="pagination"]',
    nextPageBtn: '.shopee-icon-button--right',
    nextPageBtnAlt: 'button.shopee-page-controller__next-btn',
    pageNumbers: '.shopee-page-controller__page-number',
  },

  // Product Detail Page
  product: {
    // Product name
    name: '[data-testid="pdp-product-name"]',
    nameAlt: '.pdp-mod-product-badge-title',
    nameAlt2: 'h1.pdp-mod-product-badge-title',

    // Price
    price: '[data-testid="pdp-price"]',
    priceAlt: '.pdp-price',
    priceAlt2: '.pdp-product-price__price',

    // Original price
    originalPrice: '.pdp-price__original-price',
    originalPriceAlt: '.pdp-product-price__original-price',

    // Discount
    discount: '[data-testid="pdp-discount"]',
    discountAlt: '.pdp-price__discount',
    discountAlt2: '.pdp-product-price__discount',

    // Rating
    rating: '[data-testid="pdp-rating"]',
    ratingAlt: '.pdp-mod-review__rating',
    ratingAlt2: '.rating__value',

    // Rating count
    ratingCount: '.pdp-mod-review__rating-count',
    ratingCountAlt: '.rating__count',

    // Sold count
    soldCount: '[data-testid="pdp-sold-count"]',
    soldCountAlt: '.pdp-mod-review__sold-count',
    soldCountAlt2: '.pdp-product-info__sold-count',

    // Images
    images: '[data-testid="pdp-image"]',
    imagesAlt: '.pdp-mod-common-image-gallery__main-image',
    imagesAlt2: '.image-gallery-image',

    // Shop name
    shopName: '[data-testid="pdp-shop-name"]',
    shopNameAlt: '.pdp-mod-product-badge__shop-name',
    shopNameAlt2: '.seller-name',

    // Shop link
    shopLink: 'a[href*="/shop/"]',
    shopLinkAlt: '.pdp-mod-product-badge__shop-link',

    // Shop location
    shopLocation: '[data-testid="pdp-shop-location"]',
    shopLocationAlt: '.pdp-mod-product-badge__shop-location',
    shopLocationAlt2: '.seller-info__location',

    // Description
    description: '[data-testid="pdp-description"]',
    descriptionAlt: '.pdp-product-desc',
    descriptionAlt2: '.pdp-product-detail__description',

    // Category breadcrumb
    category: '[data-testid="pdp-breadcrumb"]',
    categoryAlt: '.pdp-mod-breadcrumb',
    categoryAlt2: '.breadcrumb',

    // Attributes/Specifications
    attributes: '[data-testid="pdp-attributes"]',
    attributesAlt: '.pdp-product-detail__specifications',
    attributesAlt2: '.product-specifications',

    // Brand
    brand: '[data-testid="pdp-brand"]',
    brandAlt: '.pdp-product-brand',
    brandAlt2: '.brand-name',

    // Stock
    stock: '[data-testid="pdp-stock"]',
    stockAlt: '.pdp-stock',
    stockAlt2: '.quantity__value',
  },

  // Shop Page
  shop: {
    // Shop name
    name: '[data-testid="shop-name"]',
    nameAlt: '.shop-header__name',
    nameAlt2: '.shop-info__name',

    // Shop avatar/image
    avatar: '[data-testid="shop-avatar"]',
    avatarAlt: '.shop-header__avatar img',
    avatarAlt2: '.shop-avatar',

    // Shop location
    location: '[data-testid="shop-location"]',
    locationAlt: '.shop-header__location',
    locationAlt2: '.shop-info__location',

    // Shop description
    description: '[data-testid="shop-description"]',
    descriptionAlt: '.shop-header__description',
    descriptionAlt2: '.shop-info__description',

    // Rating
    rating: '[data-testid="shop-rating"]',
    ratingAlt: '.shop-header__rating',
    ratingAlt2: '.shop-rating__value',

    // Response rate
    responseRate: '[data-testid="shop-response-rate"]',
    responseRateAlt: '.shop-header__response-rate',
    responseRateAlt2: '.shop-info__response-rate',

    // Response time
    responseTime: '[data-testid="shop-response-time"]',
    responseTimeAlt: '.shop-header__response-time',
    responseTimeAlt2: '.shop-info__response-time',

    // Follower count
    followerCount: '[data-testid="shop-followers"]',
    followerCountAlt: '.shop-header__followers',
    followerCountAlt2: '.shop-info__followers',

    // Following count
    followingCount: '[data-testid="shop-following"]',
    followingCountAlt: '.shop-header__following',
    followingCountAlt2: '.shop-info__following',

    // Item count
    itemCount: '[data-testid="shop-item-count"]',
    itemCountAlt: '.shop-header__item-count',
    itemCountAlt2: '.shop-info__item-count',

    // Shop products list
    productsList: '[data-testid="shop-products"]',
    productsListAlt: '.shop-products',
    productsListAlt2: '.shop-page-products',

    // Product item in shop
    productItem: '.shop-product-item',
    productItemAlt: '[data-sqe="shop-product-item"]',
  },

  // Common elements
  common: {
    // Loading indicators
    loading: '.loading',
    loadingAlt: '[data-testid="loading"]',
    loadingAlt2: '.shopee-spinner',

    // Error/empty states
    empty: '.empty-state',
    emptyAlt: '.shopee-empty-state',
    emptyAlt2: '[data-testid="empty"]',

    // Captcha/challenge
    captcha: '#captcha',
    captchaAlt: '.captcha-container',
    captchaAlt2: '[data-testid="captcha"]',

    // Login modal
    loginModal: '.shopee-modal__container',
    loginModalAlt: '[data-testid="login-modal"]',
    loginModalAlt2: '.auth-modal',

    // Popup/overlay
    popup: '.shopee-popup',
    popupAlt: '.popup-container',
    popupClose: '.shopee-popup__close-btn',
    popupCloseAlt: '[data-testid="popup-close"]',
  },
} as const;

// Selector priority arrays for fallback
export const SelectorPriority = {
  searchItemCard: [
    ShopeeSelectors.search.itemCard,
    ShopeeSelectors.search.itemCardAlt,
    ShopeeSelectors.search.itemCardAlt2,
    ShopeeSelectors.search.itemCardAlt3,
    ShopeeSelectors.search.itemCardAlt4,
    ShopeeSelectors.search.itemCardAlt5,
    ShopeeSelectors.search.itemCardAlt6,
    ShopeeSelectors.search.itemCardAlt7,
    ShopeeSelectors.search.itemCardAlt8,
    ShopeeSelectors.search.itemCardAlt9,
    ShopeeSelectors.search.itemCardAlt10,
  ],
  searchItemName: [
    ShopeeSelectors.search.itemName,
    ShopeeSelectors.search.itemNameAlt,
    ShopeeSelectors.search.itemNameAlt2,
    ShopeeSelectors.search.itemNameAlt3,
    ShopeeSelectors.search.itemNameAlt4,
    ShopeeSelectors.search.itemNameAlt5,
    ShopeeSelectors.search.itemNameAlt6,
    ShopeeSelectors.search.itemNameAlt7,
    ShopeeSelectors.search.itemNameAlt8,
    ShopeeSelectors.search.itemNameAlt9,
    ShopeeSelectors.search.itemNameAlt10,
  ],
  searchItemPrice: [
    ShopeeSelectors.search.itemPrice,
    ShopeeSelectors.search.itemPriceAlt,
    ShopeeSelectors.search.itemPriceAlt2,
    ShopeeSelectors.search.itemPriceAlt3,
    ShopeeSelectors.search.itemPriceAlt4,
    ShopeeSelectors.search.itemPriceAlt5,
    ShopeeSelectors.search.itemPriceAlt6,
    ShopeeSelectors.search.itemPriceAlt7,
    ShopeeSelectors.search.itemPriceAlt8,
    ShopeeSelectors.search.itemPriceAlt9,
  ],
  searchItemImage: [
    ShopeeSelectors.search.itemImage,
    ShopeeSelectors.search.itemImageAlt,
    ShopeeSelectors.search.itemImageAlt2,
    ShopeeSelectors.search.itemImageAlt3,
    ShopeeSelectors.search.itemImageAlt4,
    ShopeeSelectors.search.itemImageAlt5,
  ],
  searchItemShopName: [
    ShopeeSelectors.search.itemShopName,
    ShopeeSelectors.search.itemShopNameAlt,
    ShopeeSelectors.search.itemShopNameAlt2,
    ShopeeSelectors.search.itemShopNameAlt3,
    ShopeeSelectors.search.itemShopNameAlt4,
    ShopeeSelectors.search.itemShopNameAlt5,
    ShopeeSelectors.search.itemShopNameAlt6,
    ShopeeSelectors.search.itemShopNameAlt7,
    ShopeeSelectors.search.itemShopNameAlt8,
  ],
  searchItemLocation: [
    ShopeeSelectors.search.itemLocation,
    ShopeeSelectors.search.itemLocationAlt,
    ShopeeSelectors.search.itemLocationAlt2,
    ShopeeSelectors.search.itemLocationAlt3,
    ShopeeSelectors.search.itemLocationAlt4,
  ],
  searchItemSoldCount: [
    ShopeeSelectors.search.itemSoldCount,
    ShopeeSelectors.search.itemSoldCountAlt,
    ShopeeSelectors.search.itemSoldCountAlt2,
    ShopeeSelectors.search.itemSoldCountAlt3,
    ShopeeSelectors.search.itemSoldCountAlt4,
  ],
  productName: [
    ShopeeSelectors.product.name,
    ShopeeSelectors.product.nameAlt,
    ShopeeSelectors.product.nameAlt2,
  ],
  productPrice: [
    ShopeeSelectors.product.price,
    ShopeeSelectors.product.priceAlt,
    ShopeeSelectors.product.priceAlt2,
  ],
  productRating: [
    ShopeeSelectors.product.rating,
    ShopeeSelectors.product.ratingAlt,
    ShopeeSelectors.product.ratingAlt2,
  ],
  productSoldCount: [
    ShopeeSelectors.product.soldCount,
    ShopeeSelectors.product.soldCountAlt,
    ShopeeSelectors.product.soldCountAlt2,
  ],
  productImages: [
    ShopeeSelectors.product.images,
    ShopeeSelectors.product.imagesAlt,
    ShopeeSelectors.product.imagesAlt2,
  ],
  productShopName: [
    ShopeeSelectors.product.shopName,
    ShopeeSelectors.product.shopNameAlt,
    ShopeeSelectors.product.shopNameAlt2,
  ],
  productDescription: [
    ShopeeSelectors.product.description,
    ShopeeSelectors.product.descriptionAlt,
    ShopeeSelectors.product.descriptionAlt2,
  ],
  shopName: [
    ShopeeSelectors.shop.name,
    ShopeeSelectors.shop.nameAlt,
    ShopeeSelectors.shop.nameAlt2,
  ],
  shopLocation: [
    ShopeeSelectors.shop.location,
    ShopeeSelectors.shop.locationAlt,
    ShopeeSelectors.shop.locationAlt2,
  ],
  shopRating: [
    ShopeeSelectors.shop.rating,
    ShopeeSelectors.shop.ratingAlt,
    ShopeeSelectors.shop.ratingAlt2,
  ],
} as const;

import type { Page, Locator } from 'playwright';

// Type that accepts both Page and Locator (both have .locator() method)
type PageLike = Page | Locator;

// Helper function to try multiple selectors in order
export async function trySelectors(
  page: PageLike,
  selectors: readonly string[],
  options?: { timeout?: number; state?: 'attached' | 'detached' | 'visible' | 'hidden' }
): Promise<Locator | null> {
  for (const selector of selectors) {
    try {
      const locator = page.locator(selector).first();
      await locator.waitFor({ state: options?.state ?? 'attached', timeout: options?.timeout ?? 5000 });
      return locator;
    } catch {
      // Try next selector
      continue;
    }
  }
  return null;
}

// Helper to get text content with fallback selectors
export async function getTextWithFallback(
  page: PageLike,
  selectors: readonly string[],
  options?: { timeout?: number }
): Promise<string | null> {
  const locator = await trySelectors(page, selectors, { timeout: options?.timeout });
  if (!locator) return null;
  try {
    return await locator.textContent();
  } catch {
    return null;
  }
}

// Helper to get attribute with fallback selectors
export async function getAttributeWithFallback(
  page: PageLike,
  selectors: readonly string[],
  attribute: string,
  options?: { timeout?: number }
): Promise<string | null> {
  const locator = await trySelectors(page, selectors, { timeout: options?.timeout });
  if (!locator) return null;
  try {
    return await locator.getAttribute(attribute);
  } catch {
    return null;
  }
}

// Wait for page to be ready (network idle, no loading indicators)
export async function waitForPageReady(page: Page, timeout = 30000): Promise<void> {
  try {
    await page.waitForLoadState('networkidle', { timeout });
  } catch {
    // Network idle timeout, continue anyway
  }

  // Wait for common loading indicators to disappear
  const loadingSelectors = [
    '.loading',
    '[data-testid="loading"]',
    '.shopee-spinner',
    '.shopee-loading',
  ];

  for (const selector of loadingSelectors) {
    try {
      const locator = page.locator(selector).first();
      await locator.waitFor({ state: 'hidden', timeout: 5000 });
    } catch {
      // Not found or already hidden, continue
    }
  }
}