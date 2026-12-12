import type { Metadata } from 'next';
import { getCachedInitialVideos } from '@/lib/publicCache';
import { buildCollectionPageJsonLd, serializeJsonLd, SITE_URL } from '@/lib/seo';
import VideosClient from './VideosClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Video Lectures (Classes 8–12)',
  description:
    'Watch free video lectures for NBSE Classes 8 to 12, CUET, JEE & NEET by Amit Sharma on Bounce Back Academy.',
  alternates: { canonical: `${SITE_URL}/videos` },
  openGraph: {
    title: 'Video Lectures (Classes 8–12) | Bounce Back Academy',
    description:
      'Watch free video lectures for NBSE Classes 8 to 12, CUET, JEE & NEET by Amit Sharma.',
    url: `${SITE_URL}/videos`,
    siteName: 'Bounce Back Academy',
    locale: 'en_IN',
    type: 'website',
  },
};

export default async function VideosPage() {
  const initialVideos = await getCachedInitialVideos();
  const jsonLd = serializeJsonLd(
    buildCollectionPageJsonLd({
      name: 'Video Lectures – Bounce Back Academy',
      description:
        'Free video lectures for NBSE Classes 8 to 12, CUET, JEE & NEET.',
      path: '/videos',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'Video Lectures', path: '/videos' },
      ],
    })
  );

  return (
    <>
      <script
        id="videos-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <VideosClient initialVideos={initialVideos} />
    </>
  );
}
