import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import AllReviewsPage, { type Review } from './ReviewsClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Student Reviews',
  description:
    'Read genuine student reviews and testimonials about Bounce Back Academy. See what students say about NBSE coaching for Classes 8–12 by Amit Sharma.',
  alternates: { canonical: 'https://bouncebackacademy.vercel.app/reviews' },
  openGraph: {
    title: 'Student Reviews – Bounce Back Academy',
    description:
      'Read genuine student reviews and testimonials about Bounce Back Academy NBSE coaching.',
    url: 'https://bouncebackacademy.vercel.app/reviews',
    type: 'website',
  },
};

export default async function ReviewsPage() {
  let initialReviews: Review[] = [];
  try {
    const raw = await prisma.review.findMany({
      where: { approved: true },
      orderBy: { createdAt: 'desc' },
    });
    const seen = new Set<string>();
    initialReviews = raw
      .filter((r) => {
        const norm = (r.quote || '').trim().replace(/\s+/g, ' ').toLowerCase();
        if (norm.length < 20 || seen.has(norm)) return false;
        seen.add(norm);
        return true;
      })
      .map((r) => ({
        id: r.id,
        name: r.name,
        className: r.className,
        quote: r.quote,
        score: r.score || undefined,
      }));
  } catch {
    // Client will fetch fallback reviews if DB is unavailable
  }
  return <AllReviewsPage initialReviews={initialReviews} />;
}
