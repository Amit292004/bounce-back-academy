import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import { verifyToken } from '@/lib/auth';
import HeroSection from '@/components/home/HeroSection';
import FeaturesGrid from '@/components/home/FeaturesGrid';
import TestimonialsSection from '@/components/home/TestimonialsSection';
import ClassExamFinder from '@/components/home/ClassExamFinder';
import HowItWorksSection from '@/components/home/HowItWorksSection';
import FaqSection from '@/components/home/FaqSection';
import AnnouncementBadge from '@/components/home/AnnouncementBadge';
import HomeScrollEffects from '@/components/home/HomeScrollEffects';
import { Megaphone } from 'lucide-react';
import styles from './page.module.css';
import React from 'react';
import { logger } from '@/lib/logger';
import type { Metadata } from 'next';
import { getActiveHeroAd, getActiveHeroAds } from '@/lib/adConfig';
import { getCachedHeroAds, getCachedHomePublicData } from '@/lib/publicCache';
import { buildHomePageJsonLd, serializeJsonLd } from '@/lib/seo';

export const metadata: Metadata = {
  title: {
    absolute: 'Bounce Back Academy | Affordable Quality Education & Skills',
  },
  description:
    'Free NBSE study notes, past question papers, high-performance video lectures, AI doubt solving, and practical skill courses for Classes 8–12, JEE, NEET, and CUET.',
  alternates: {
    canonical: '/',
  },
};

export const dynamic = 'force-dynamic';

export default async function Home() {
  let userClass: string | null = null;
  let bannerMessage: string | null = null;
  let initialStats = { users: 0, papers: 0, notes: 0, videos: 0, activeNow: 0 };
  let initialHeroAds = getActiveHeroAds();
  let initialHeroAd = getActiveHeroAd();

  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;
    const selectedClassCookie = cookieStore.get('selected_class')?.value;

    if (selectedClassCookie) {
      const decoded = decodeURIComponent(selectedClassCookie);
      if (decoded && decoded !== 'Not Selected') {
        userClass = decoded;
      }
    }

    if (!userClass && token) {
      const payload = await verifyToken(token);
      if (payload?.userId) {
        const user = await prisma.user.findUnique({
          where: { id: payload.userId as string },
          select: { class: true },
        });
        if (user?.class && user.class !== 'Not Selected') {
          userClass = user.class;
        }
      }
    }

    const [publicData, resolvedHeroAds] = await Promise.all([
      getCachedHomePublicData(),
      getCachedHeroAds(),
    ]);
    bannerMessage = publicData.bannerMessage;
    initialStats = {
      users: publicData.users,
      papers: publicData.papers,
      notes: publicData.notes,
      videos: publicData.videos,
      activeNow: publicData.activeNow,
    };
    if (resolvedHeroAds.length > 0) {
      initialHeroAds = resolvedHeroAds;
      initialHeroAd = resolvedHeroAds[0];
    }
  } catch (error) {
    logger.error('Failed to fetch initial data:', error);
  }

  const homeJsonLd = serializeJsonLd(buildHomePageJsonLd());

  return (
    <div className={styles.page} data-home-page>
      <script
        id="home-json-ld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: homeJsonLd }}
      />
      <HomeScrollEffects />
      {/* Top Banner */}
      {bannerMessage && (
        <div className={styles.banner}>
          <Megaphone size={14} className={styles.bannerIcon} />
          <span>{bannerMessage}</span>
          <AnnouncementBadge />
        </div>
      )}

      {/* ── 1. Hero ── */}
      <HeroSection userClass={userClass} initialHeroAd={initialHeroAd} initialHeroAds={initialHeroAds} initialStats={initialStats} />

      {/* ── Separator ── */}
      <div className={styles.sep} />

      {/* ── 2. Compact Class & Exam Finder ── */}
      <ClassExamFinder />

      {/* ── Separator ── */}
      <div className={styles.sep} />

      {/* ── 3. Key Platform Utilities (Your Learning Toolkit) ── */}
      <FeaturesGrid />

      {/* ── Separator ── */}
      <div className={styles.sep} />

      {/* ── 4. How It Works ── */}
      <HowItWorksSection />

      {/* ── Separator ── */}
      <div className={styles.sep} />

      {/* ── 5. Verified Student Testimonials ── */}
      <TestimonialsSection />

      {/* ── Separator ── */}
      <div className={styles.sep} />

      {/* ── 6. Educational FAQs ── */}
      <FaqSection />

      {/* ── Separator ── */}
      <div className={styles.sep} />

      {/* ── 7. Community & Social ── */}
      <section className={styles.connectSection} aria-labelledby="community-heading">
        <div className={styles.sectionHead}>
          <p className={styles.eyebrow}>Community &amp; Support</p>
          <h2 className={styles.sectionTitle} id="community-heading">Connect with Bounce Back Academy</h2>
          <p className={styles.sectionSub}>
            Join our student community across YouTube and Instagram, or reach out directly to our support desk.
          </p>
        </div>

        <div className={styles.connectGrid}>
          <a href="https://www.youtube.com/@BounceBackAcademy" target="_blank" rel="noopener noreferrer" className={styles.connectCard} aria-label="Bounce Back Academy YouTube channel">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" style={{ color: 'var(--brand-youtube)' }} aria-hidden="true"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/></svg>
            <div>
              <div className={styles.connectName}>YouTube Channel</div>
              <div className={styles.connectDesc}>Free video lectures &amp; NBSE exam tips</div>
            </div>
            <svg className={styles.connectArrow} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M7 7h10v10"/></svg>
          </a>
          <a href="https://www.instagram.com/bouncebackacdemy" target="_blank" rel="noopener noreferrer" className={styles.connectCard} aria-label="Bounce Back Academy Instagram">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" style={{ color: 'var(--brand-instagram)' }} aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>
            <div>
              <div className={styles.connectName}>Instagram</div>
              <div className={styles.connectDesc}>Study motivation &amp; exam updates</div>
            </div>
            <svg className={styles.connectArrow} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17L17 7M7 7h10v10"/></svg>
          </a>
          <Link href="/contact" className={styles.connectCard} aria-label="Contact Desk">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--foreground)', opacity: 0.7 }} aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
            <div>
              <div className={styles.connectName}>Contact Desk</div>
              <div className={styles.connectDesc}>Questions or suggestions</div>
            </div>
            <svg className={styles.connectArrow} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </Link>
          <Link href="/feedback" className={styles.connectCard} aria-label="Support Tickets">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" style={{ color: 'var(--foreground)', opacity: 0.7 }} aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
            <div>
              <div className={styles.connectName}>Support Tickets</div>
              <div className={styles.connectDesc}>Get help or report issues</div>
            </div>
            <svg className={styles.connectArrow} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
          </Link>
        </div>
      </section>
    </div>
  );
}
