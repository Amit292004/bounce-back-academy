import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  PRIMARY_SITELINKS,
  buildSiteGraphJsonLd,
  buildHomePageJsonLd,
  buildBreadcrumbJsonLd,
  buildCollectionPageJsonLd,
  SITE_URL,
} from '../src/lib/seo.ts';

describe('Sitelinks & Search Engine Architecture Suite', () => {
  test('PRIMARY_SITELINKS defines clean, canonical top-level destinations', () => {
    const paths = PRIMARY_SITELINKS.map((item) => item.path);
    assert.ok(paths.includes('/notes'));
    assert.ok(paths.includes('/papers'));
    assert.ok(paths.includes('/videos'));
    assert.ok(paths.includes('/courses'));
    assert.ok(paths.includes('/ai-tutor'));
    assert.ok(paths.includes('/quiz'));
    assert.ok(paths.includes('/library'));
    assert.ok(paths.includes('/premium'));

    // Ensure no redirect aliases or duplicate routes sneak into sitelinks
    assert.ok(!paths.includes('/school'));
    assert.ok(!paths.includes('/exams'));
    assert.ok(!paths.includes('/skills'));
    assert.ok(!paths.includes('/ask'));
  });

  test('buildSiteGraphJsonLd emits WebSite SearchAction, Organization, and SiteNavigationElement entries', () => {
    const graph = buildSiteGraphJsonLd();
    const website = graph.find((node) => node['@type'] === 'WebSite');
    assert.ok(website, 'WebSite node missing');
    assert.equal(website.potentialAction.target.urlTemplate, `${SITE_URL}/library?q={search_term_string}`);

    const org = graph.find((node) => node['@type'] === 'EducationalOrganization');
    assert.ok(org, 'EducationalOrganization node missing');

    const navNodes = graph.filter((node) => node['@type'] === 'SiteNavigationElement');
    assert.equal(navNodes.length, PRIMARY_SITELINKS.length);
    assert.ok(navNodes.some((n) => n.url === `${SITE_URL}/notes` && n.name === 'Study Notes'));
  });

  test('buildHomePageJsonLd emits WebPage with significantLink and ItemList of sitelinks', () => {
    const [homePage] = buildHomePageJsonLd();
    assert.equal(homePage['@type'], 'WebPage');
    assert.equal(homePage.mainEntity['@type'], 'ItemList');
    assert.equal(homePage.mainEntity.itemListElement.length, PRIMARY_SITELINKS.length);
  });

  test('buildBreadcrumbJsonLd and buildCollectionPageJsonLd build valid BreadcrumbList', () => {
    const breadcrumb = buildBreadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Study Notes', path: '/notes' },
    ]);
    assert.equal(breadcrumb['@type'], 'BreadcrumbList');
    assert.equal(breadcrumb.itemListElement[0].item, `${SITE_URL}/`);
    assert.equal(breadcrumb.itemListElement[1].item, `${SITE_URL}/notes`);

    const collection = buildCollectionPageJsonLd({
      name: 'Study Notes',
      description: 'NBSE study notes',
      path: '/notes',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'Study Notes', path: '/notes' },
      ],
    });
    assert.equal(collection.length, 2);
    assert.equal(collection[1]['@type'], 'CollectionPage');
  });

  test('sitemap.ts excludes redirect aliases and includes fallback class hubs', () => {
    const sitemapSource = fs.readFileSync(path.resolve('src/app/sitemap.ts'), 'utf8');
    assert.ok(!sitemapSource.includes('`${base}/school`'), 'sitemap must not include redirect /school');
    assert.ok(!sitemapSource.includes('`${base}/exams`'), 'sitemap must not include redirect /exams');
    assert.ok(!sitemapSource.includes('`${base}/skills`'), 'sitemap must not include redirect /skills');
    assert.ok(!sitemapSource.includes('`${base}/ask`'), 'sitemap must not include duplicate /ask');
    assert.ok(sitemapSource.includes('DEFAULT_COURSE_HUBS'), 'sitemap must include fallback course hubs');
  });

  test('Navbar renders desktop dropdown links in SSR HTML and links logo to canonical /', () => {
    const navbarSource = fs.readFileSync(path.resolve('src/components/layout/Navbar.tsx'), 'utf8');
    assert.ok(!navbarSource.includes('/?noredirect=true'), 'Logo must link to canonical /');
    assert.ok(!navbarSource.includes('{megaOpen && ('), 'Mega menu links must stay mounted in SSR DOM');
    assert.ok(navbarSource.includes('styles.megaHidden'), 'Mega menu toggles visibility via CSS');
  });

  test('/ask consolidates canonical authority to /ai-tutor', () => {
    const askPageSource = fs.readFileSync(path.resolve('src/app/ask/page.tsx'), 'utf8');
    assert.ok(askPageSource.includes('/ai-tutor'), '/ask canonical should point to /ai-tutor');
    assert.ok(askPageSource.includes('index: false'), '/ask should be noindex to prevent duplicate sitelink cannibalization');
  });
});
