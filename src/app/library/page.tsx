import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { buildCollectionPageJsonLd, serializeJsonLd, SITE_URL } from '@/lib/seo';
import LibraryClient from './LibraryClient';

export const metadata: Metadata = {
  title: 'Study Library',
  description:
    'Search and discover all free NBSE study notes, question papers, video lectures, and online quizzes across Classes 8–12, CUET, JEE & NEET.',
  alternates: {
    canonical: `${SITE_URL}/library`,
  },
  openGraph: {
    title: 'Study Library | Bounce Back Academy',
    description:
      'Universal search across NBSE study notes, question papers, video lectures, and practice quizzes.',
    url: `${SITE_URL}/library`,
    siteName: 'Bounce Back Academy',
    locale: 'en_IN',
    type: 'website',
  },
};

function LibraryFallback() {
  return (
    <main style={{ maxWidth: 960, margin: '0 auto', padding: '4rem 1.25rem' }}>
      <h1>Study Library</h1>
      <p style={{ marginTop: '0.75rem', opacity: 0.78 }}>
        Browse free NBSE study notes, previous year question papers, video lectures, and online practice quizzes for Classes 8 to 12, CUET, JEE, and NEET.
      </p>
      <nav aria-label="Study Library sections" style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginTop: '1.5rem' }}>
        <Link href="/notes">Study Notes</Link>
        <Link href="/papers">Question Papers</Link>
        <Link href="/videos">Video Lectures</Link>
        <Link href="/quiz">Practice Quizzes</Link>
        <Link href="/courses">Courses &amp; Class Hubs</Link>
      </nav>
    </main>
  );
}

export default function LibraryPage() {
  const jsonLd = serializeJsonLd(
    buildCollectionPageJsonLd({
      name: 'Study Library – Bounce Back Academy',
      description:
        'Search all NBSE study notes, question papers, video lectures, and quizzes.',
      path: '/library',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'Study Library', path: '/library' },
      ],
    })
  );

  return (
    <>
      <script
        id="library-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <Suspense fallback={<LibraryFallback />}>
        <LibraryClient />
      </Suspense>
    </>
  );
}
