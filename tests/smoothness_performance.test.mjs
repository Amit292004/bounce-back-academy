import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const read = (relPath) => fs.readFileSync(path.resolve(relPath), 'utf8');

describe('Platform Smoothness, Motion & Server Caching Suite', () => {
  test('Homepage and study routes use cached public loaders instead of uncached blocking queries', () => {
    const cacheLib = read('src/lib/publicCache.ts');
    assert.ok(cacheLib.includes('unstable_cache'), 'publicCache should use Next.js unstable_cache');
    assert.ok(cacheLib.includes('getCachedHomePublicData'), 'exports getCachedHomePublicData');
    assert.ok(cacheLib.includes('getCachedInitialNotes'), 'exports getCachedInitialNotes');
    assert.ok(cacheLib.includes('getCachedInitialPapers'), 'exports getCachedInitialPapers');
    assert.ok(cacheLib.includes('getCachedInitialVideos'), 'exports getCachedInitialVideos');
    assert.ok(cacheLib.includes('getCachedApprovedReviews'), 'exports getCachedApprovedReviews');

    const homePage = read('src/app/page.tsx');
    assert.ok(homePage.includes('getCachedHomePublicData'), 'Homepage uses cached public data loader');

    const analyticsApi = read('src/app/api/analytics/route.ts');
    assert.ok(analyticsApi.includes('getCachedHomePublicData'), '/api/analytics reuses cached counts');
  });

  test('GlobalBottomNav avoids 200ms setInterval hash polling and uses native navigation events', () => {
    const bottomNav = read('src/components/layout/GlobalBottomNav.tsx');
    assert.ok(!bottomNav.includes('setInterval('), 'Must not poll hash with setInterval');
    assert.ok(bottomNav.includes('hashchange'), 'Listens to native hashchange');
    assert.ok(bottomNav.includes('popstate'), 'Listens to popstate');
  });

  test('Navbar uses passive rAF-gated scroll handling', () => {
    const navbar = read('src/components/layout/Navbar.tsx');
    assert.ok(navbar.includes('requestAnimationFrame'), 'Navbar throttles scroll handler with rAF');
    assert.ok(navbar.includes('passive: true'), 'Scroll listener is passive');
  });

  test('AnimatedTitle animates compositor-only transform/opacity without filter blur thrash', () => {
    const animatedTitle = read('src/components/home/AnimatedTitle.tsx');
    assert.ok(!animatedTitle.includes('filter:'), 'Should not animate CPU/GPU-heavy filter blur on text');
    assert.ok(animatedTitle.includes('useReducedMotion'), 'Respects OS reduced motion preference');
  });

  test('UniversalSearchModal preserves visible results while typing to avoid keystroke flash', () => {
    const modal = read('src/components/search/UniversalSearchModal.tsx');
    const debounceSection = modal.slice(modal.indexOf('if (!isOpen) return;'));
    assert.ok(!debounceSection.slice(0, 350).includes('setResults([])'), 'Must not wipe results during debounce');
  });

  test('globals.css defines strong ease-out motion tokens, touch responsiveness, and reduced motion rules', () => {
    const css = read('src/app/globals.css');
    assert.ok(css.includes('--ease-out:'), 'Defines --ease-out timing curve');
    assert.ok(css.includes('touch-action: manipulation'), 'Removes mobile 300ms tap delay globally');
    assert.ok(css.includes('prefers-reduced-motion: reduce'), 'Preserves reduced motion overrides');
  });

  test('MainLayoutWrapper mounts Suspense-wrapped GPU RouteProgressBar', () => {
    const wrapper = read('src/components/layout/MainLayoutWrapper.tsx');
    assert.ok(wrapper.includes('<RouteProgressBar />'), 'Renders RouteProgressBar');
    assert.ok(wrapper.includes('<Suspense fallback={null}>'), 'Wraps useSearchParams consumer in Suspense');
  });

  test('Advertising workflow avoids Draft confusion, preserves branding fields, and syncs hero ads live', () => {
    const brandingRoute = read('src/app/api/admin/branding/route.ts');
    assert.ok(brandingRoute.includes('existing?.siteLogo'), 'Branding POST preserves siteLogo when omitted');
    assert.ok(brandingRoute.includes('existing?.adminPhoto'), 'Branding POST preserves adminPhoto when omitted');

    const adsRoute = read('src/app/api/ads/active/route.ts');
    assert.ok(adsRoute.includes("revalidateTag('hero-ads', 'max')"), 'Ads API invalidates hero-ads cache tag');

    const adminAdsPage = read('src/app/admin/dashboard/advertising/page.tsx');
    assert.ok(adminAdsPage.includes('Live on Homepage'), 'Clear Live on Homepage toggle copy');
    assert.ok(adminAdsPage.includes('Draft (Hidden)'), 'Clear Draft (Hidden) toggle copy');
    assert.ok(adminAdsPage.includes('bba_ads_sync'), 'Broadcasts cross-tab ad update notification');

    const promoCarousel = read('src/components/home/PromoCarousel.tsx');
    assert.ok(promoCarousel.includes('bba_ads_sync'), 'PromoCarousel subscribes to cross-tab ad broadcast');
    assert.ok(promoCarousel.includes('visibilitychange'), 'PromoCarousel refreshes when tab becomes visible');
  });
});
