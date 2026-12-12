import type { Metadata } from 'next';
import { getCachedInitialNotes } from '@/lib/publicCache';
import { buildCollectionPageJsonLd, serializeJsonLd, SITE_URL } from '@/lib/seo';
import NotesClient from './NotesClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Study Notes (Classes 8–12)',
  description:
    'Download free NBSE study notes for Classes 8, 9, 10, 11 & 12 — Maths, Science, English, CUET, JEE & NEET by Amit Sharma.',
  alternates: { canonical: `${SITE_URL}/notes` },
  openGraph: {
    title: 'Study Notes (Classes 8–12) | Bounce Back Academy',
    description:
      'Download free chapter-wise NBSE study notes for Classes 8 to 12, CUET, JEE & NEET.',
    url: `${SITE_URL}/notes`,
    siteName: 'Bounce Back Academy',
    locale: 'en_IN',
    type: 'website',
  },
};

export default async function NotesPage() {
  const initialNotes = await getCachedInitialNotes();
  const jsonLd = serializeJsonLd(
    buildCollectionPageJsonLd({
      name: 'Study Notes – Bounce Back Academy',
      description:
        'Free chapter-wise NBSE study notes for Classes 8 to 12, CUET, JEE, and NEET.',
      path: '/notes',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'Study Notes', path: '/notes' },
      ],
    })
  );

  return (
    <>
      <script
        id="notes-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <NotesClient initialNotes={initialNotes} />
    </>
  );
}
