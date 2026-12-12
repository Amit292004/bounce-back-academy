import type { Metadata } from 'next';
import { buildCollectionPageJsonLd, serializeJsonLd, SITE_URL } from '@/lib/seo';
import AskClient from '../ask/AskClient';

export const metadata: Metadata = {
  title: 'AI Tutor – 24/7 Doubt Solver',
  description:
    'Instant step-by-step AI solutions for NBSE, CBSE, JEE, NEET, and CUET. Solve Mathematics derivations, Physics equations, and Chemistry doubts free.',
  alternates: { canonical: `${SITE_URL}/ai-tutor` },
  openGraph: {
    title: 'AI Tutor – 24/7 Doubt Solver | Bounce Back Academy',
    description:
      'Instant step-by-step solutions for NBSE, CBSE, JEE, NEET, and CUET. Free 24/7 academic AI tutor.',
    url: `${SITE_URL}/ai-tutor`,
    siteName: 'Bounce Back Academy',
    locale: 'en_IN',
    type: 'website',
  },
};

export default function AITutorPage() {
  const jsonLd = serializeJsonLd(
    buildCollectionPageJsonLd({
      name: 'AI Tutor – 24/7 Doubt Solver | Bounce Back Academy',
      description:
        'Free 24/7 AI academic doubt solver for NBSE Classes 8–12, JEE, NEET, and CUET.',
      path: '/ai-tutor',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'AI Tutor', path: '/ai-tutor' },
      ],
    })
  );

  return (
    <>
      <script
        id="ai-tutor-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <AskClient />
    </>
  );
}
