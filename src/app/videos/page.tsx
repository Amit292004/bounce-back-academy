import type { Metadata } from 'next';
import { getCachedInitialVideos } from '@/lib/publicCache';
import VideosClient from './VideosClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Free Video Lectures – NBSE Classes 8–12, JEE & NEET',
  description:
    'Watch free video lectures for NBSE Classes 8 to 12, CUET, JEE & NEET by Amit Sharma. Maths, Science and more — all on Bounce Back Academy.',
  alternates: { canonical: 'https://bouncebackacademy.vercel.app/videos' },
  openGraph: {
    title: 'Free Video Lectures – NBSE Classes 8–12, JEE & NEET | Bounce Back Academy',
    description:
      'Watch free video lectures for NBSE Classes 8 to 12, CUET, JEE & NEET by Amit Sharma.',
    url: 'https://bouncebackacademy.vercel.app/videos',
    type: 'website',
  },
};

export default async function VideosPage() {
  const initialVideos = await getCachedInitialVideos();
  return <VideosClient initialVideos={initialVideos} />;
}
