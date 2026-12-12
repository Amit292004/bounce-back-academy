import type { Metadata } from 'next';
import { buildCollectionPageJsonLd, serializeJsonLd, SITE_URL } from '@/lib/seo';
import StudentQuizPage from './QuizClient';

export const metadata: Metadata = {
  title: 'Practice Quizzes & Mock Tests',
  description:
    'Test your knowledge with free chapter-wise online MCQ quizzes and mock tests for NBSE Classes 8 to 12, CUET, JEE & NEET.',
  alternates: { canonical: `${SITE_URL}/quiz` },
  openGraph: {
    title: 'Practice Quizzes & Mock Tests | Bounce Back Academy',
    description:
      'Interactive online quizzes and mock tests for NBSE Classes 8 to 12 across all subjects.',
    url: `${SITE_URL}/quiz`,
    siteName: 'Bounce Back Academy',
    locale: 'en_IN',
    type: 'website',
  },
};

export default function QuizPage() {
  const jsonLd = serializeJsonLd(
    buildCollectionPageJsonLd({
      name: 'Practice Quizzes & Mock Tests – Bounce Back Academy',
      description:
        'Interactive chapter-wise MCQ quizzes and mock tests for NBSE Classes 8 to 12.',
      path: '/quiz',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'Practice Quizzes', path: '/quiz' },
      ],
    })
  );

  return (
    <>
      <script
        id="quiz-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <StudentQuizPage />
    </>
  );
}
