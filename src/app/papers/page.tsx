import type { Metadata } from 'next';
import { getCachedInitialPapers } from '@/lib/publicCache';
import { buildCollectionPageJsonLd, serializeJsonLd, SITE_URL } from '@/lib/seo';
import PapersClient from './PapersClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Question Papers (NBSE PYQs)',
  description:
    'Download free NBSE past question papers and model papers from 2016 onwards for Classes 8, 9, 10, 11 & 12.',
  alternates: { canonical: `${SITE_URL}/papers` },
  openGraph: {
    title: 'Question Papers (NBSE PYQs) | Bounce Back Academy',
    description:
      'Download free NBSE past question papers for Classes 8 to 12 across Maths, Science, English, and more.',
    url: `${SITE_URL}/papers`,
    siteName: 'Bounce Back Academy',
    locale: 'en_IN',
    type: 'website',
  },
};

export default async function PapersPage() {
  const initialPapers = await getCachedInitialPapers();
  const jsonLd = serializeJsonLd(
    buildCollectionPageJsonLd({
      name: 'NBSE Question Papers – Bounce Back Academy',
      description:
        'Free NBSE previous year question papers and model papers for Classes 8 to 12.',
      path: '/papers',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'Question Papers', path: '/papers' },
      ],
    })
  );

  return (
    <>
      <script
        id="papers-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <PapersClient initialPapers={initialPapers} />
    </>
  );
}
