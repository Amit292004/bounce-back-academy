import type { Metadata } from 'next';
import { buildCollectionPageJsonLd, serializeJsonLd, SITE_URL } from '@/lib/seo';
import PremiumStorePage from './PremiumClient';

export const metadata: Metadata = {
  title: 'Premium Study Store',
  description:
    'Unlock curated NBSE study bundles, handwritten notes, solved past board papers, and structured courses for Classes 8–12, CUET, JEE & NEET.',
  alternates: { canonical: `${SITE_URL}/premium` },
  openGraph: {
    title: 'Premium Study Store | Bounce Back Academy',
    description:
      'Unlock curated NBSE study bundles, video courses, notes, and solved question papers for Classes 8–12.',
    url: `${SITE_URL}/premium`,
    siteName: 'Bounce Back Academy',
    locale: 'en_IN',
    type: 'website',
  },
};

export default function PremiumPage() {
  const jsonLd = serializeJsonLd(
    buildCollectionPageJsonLd({
      name: 'Premium Study Store – Bounce Back Academy',
      description:
        'Curated NBSE study packages, solved board papers, and structured courses for Classes 8–12, CUET, JEE & NEET.',
      path: '/premium',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'Premium Store', path: '/premium' },
      ],
    })
  );

  return (
    <>
      <script
        id="premium-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <PremiumStorePage />
    </>
  );
}
