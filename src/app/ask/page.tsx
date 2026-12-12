import type { Metadata } from 'next';
import { SITE_URL } from '@/lib/seo';
import AskClient from './AskClient';

export const metadata: Metadata = {
  title: 'AI Tutor – 24/7 Doubt Solver',
  description:
    'Ask your NBSE doubts and get step-by-step answers for Maths, Science, JEE, NEET, and CUET at Bounce Back Academy.',
  alternates: { canonical: `${SITE_URL}/ai-tutor` },
  robots: {
    index: false,
    follow: true,
  },
};

export default function AskPage() {
  return <AskClient />;
}
