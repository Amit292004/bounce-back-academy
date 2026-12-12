import React from 'react';
import type { Metadata } from 'next';
import prisma from '@/lib/prisma';
import { absoluteUrl, buildCollectionPageJsonLd, DEFAULT_COURSE_HUBS, serializeJsonLd, SITE_URL } from '@/lib/seo';
import CoursesClient from './CoursesClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Courses & Class Hubs',
  description:
    'Explore syllabus-aligned courses, past papers, notes, and video modules for Classes 8–12, CUET, JEE, NEET, and Practical Skills.',
  alternates: {
    canonical: `${SITE_URL}/courses`,
  },
  openGraph: {
    title: 'Courses & Class Hubs | Bounce Back Academy',
    description:
      'Explore syllabus-aligned courses and class hubs for Classes 8–12, CUET, JEE, and NEET.',
    url: `${SITE_URL}/courses`,
    siteName: 'Bounce Back Academy',
    locale: 'en_IN',
    type: 'website',
  },
};

export default async function CoursesPage() {
  let courses: any[] = [];
  let premiumItems: any[] = [];

  try {
    const [rawCourses, rawPremium] = await Promise.all([
      prisma.course.findMany({ orderBy: { createdAt: 'asc' } }),
      prisma.premiumItem.findMany({
        where: { isActive: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    courses = rawCourses.map((c) => ({
      ...c,
      createdAt: c.createdAt?.toISOString ? c.createdAt.toISOString() : c.createdAt,
      // Hub destination route: /class/[name]
      hubPath: `/class/${encodeURIComponent(c.name)}`,
    }));

    premiumItems = rawPremium.map((p) => ({
      ...p,
      createdAt: p.createdAt?.toISOString ? p.createdAt.toISOString() : p.createdAt,
    }));
  } catch (err) {
    console.error('Error fetching courses page data:', err);
  }

  const hubNames = courses.length > 0 ? courses.map((c) => c.name) : DEFAULT_COURSE_HUBS;
  const jsonLd = serializeJsonLd([
    ...buildCollectionPageJsonLd({
      name: 'Courses & Class Hubs – Bounce Back Academy',
      description:
        'Explore syllabus-aligned courses and learning hubs for Classes 8–12, CUET, JEE, NEET, and Practical Skills.',
      path: '/courses',
      crumbs: [
        { name: 'Home', path: '/' },
        { name: 'Courses', path: '/courses' },
      ],
    }),
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'Bounce Back Academy Class & Exam Hubs',
      itemListElement: hubNames.map((name, idx) => ({
        '@type': 'ListItem',
        position: idx + 1,
        item: {
          '@type': 'Course',
          name: `${name} Study Hub`,
          description: `Complete study material, notes, question papers, and lectures for ${name}.`,
          url: absoluteUrl(`/class/${encodeURIComponent(name)}`),
          provider: {
            '@id': `${SITE_URL}/#organization`,
          },
        },
      })),
    },
  ]);

  // Renders curriculum hubs that link to /class/[name] and featured courses
  return (
    <>
      <script
        id="courses-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd }}
      />
      <CoursesClient initialCourses={courses} initialPremiumItems={premiumItems} />
    </>
  );
}
