import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { getWatchLink, getViewLink } from '../src/lib/utils.ts';

describe('Dedicated Video Player (/watch) Architecture & Routing Suite', () => {
  test('getWatchLink constructs clean /watch URLs for public, premium, and direct videos', () => {
    assert.equal(getWatchLink({ id: 'vid_123' }), '/watch?id=vid_123');
    assert.equal(
      getWatchLink({ premiumId: 'course_1', contentId: 'lec_9' }),
      '/watch?premiumId=course_1&contentId=lec_9'
    );

    const directUrl = getWatchLink({
      url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      title: 'Calculus Basics',
      subtitle: 'Class 12 · Maths',
      pdfUrl: 'https://example.com/notes.pdf',
    });
    assert.ok(directUrl.startsWith('/watch?'));
    const sp = new URLSearchParams(directUrl.split('?')[1]);
    assert.equal(sp.get('url'), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    assert.equal(sp.get('title'), 'Calculus Basics');
    assert.equal(sp.get('subtitle'), 'Class 12 · Maths');
    assert.equal(sp.get('pdf'), 'https://example.com/notes.pdf');

    assert.equal(getWatchLink({}), '');
    assert.equal(getViewLink('https://example.com/test.pdf'), '/view?url=https%3A%2F%2Fexample.com%2Ftest.pdf');
  });

  test('dedicated /watch route files exist and configure non-indexed viewer layout', () => {
    const watchDir = path.resolve('src/app/watch');
    for (const file of ['page.tsx', 'layout.tsx', 'loading.tsx', 'WatchClient.tsx', 'page.module.css']) {
      assert.ok(fs.existsSync(path.join(watchDir, file)), `Missing src/app/watch/${file}`);
    }

    const layoutContent = fs.readFileSync(path.join(watchDir, 'layout.tsx'), 'utf8');
    assert.ok(layoutContent.includes('index: false'), 'WatchLayout should mark watch pages non-indexed like ViewLayout');
  });

  test('watch server page gates premium videos behind purchase check and validates direct URLs', () => {
    const pageContent = fs.readFileSync(path.resolve('src/app/watch/page.tsx'), 'utf8');
    assert.ok(pageContent.includes('prisma.purchase.findUnique'), 'Must verify purchase for premium lectures');
    assert.ok(pageContent.includes("mode: 'locked'"), 'Must return locked mode when user has not purchased');
    assert.ok(pageContent.includes('validateAllowedMediaUrl'), 'Must validate non-YouTube direct media URLs');
  });

  test('MainLayoutWrapper hides site chrome on /watch while preserving auth exclusion contract', () => {
    const wrapperContent = fs.readFileSync(path.resolve('src/components/layout/MainLayoutWrapper.tsx'), 'utf8');
    assert.ok(wrapperContent.includes("pathname === '/watch'"), 'Must detect /watch route');
    assert.ok(wrapperContent.includes('isWatchRoute'), 'Must exclude /watch from global navbar/footer/bottom nav');
  });

  test('student-facing video entry points route to /watch instead of inline video modals', () => {
    const filesToCheck = [
      'src/app/videos/VideosClient.tsx',
      'src/app/library/LibraryClient.tsx',
      'src/app/favorites/page.tsx',
      'src/app/class/[classId]/ClassDashboard.tsx',
      'src/app/premium/[id]/page.tsx',
      'src/app/api/search/route.ts',
    ];

    for (const relPath of filesToCheck) {
      const content = fs.readFileSync(path.resolve(relPath), 'utf8');
      assert.ok(content.includes('getWatchLink'), `${relPath} must use getWatchLink to navigate to /watch`);
      assert.ok(!content.includes('<PWVideoPlayer'), `${relPath} should not embed inline PWVideoPlayer modal`);
    }
  });
});
