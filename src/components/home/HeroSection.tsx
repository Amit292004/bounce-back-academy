"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Bot,
} from 'lucide-react';
import styles from './HeroSection.module.css';
import AnimatedTitle from './AnimatedTitle';
import PromoCarousel from './PromoCarousel';
import { HeroAdData } from '@/lib/adConfig';
import { fetchPublicAnalytics, fetchStudentMe } from '@/lib/clientCache';

interface Stats {
  users: number;
  papers: number;
  notes: number;
  videos: number;
  activeNow: number;
}

interface HeroSectionProps {
  userClass?: string | null;
  initialHeroAd?: HeroAdData | null;
  initialHeroAds?: HeroAdData[];
  initialStats?: Stats;
}

function AnimatedNumber({ value, isLoading }: { value: number; isLoading: boolean }) {
  if (isLoading) return <span className={styles.skeletonNum} />;
  return <span>{value.toLocaleString()}+</span>;
}

export default function HeroSection({ userClass: initialUserClass, initialHeroAd, initialHeroAds, initialStats }: HeroSectionProps) {
  const [stats, setStats] = useState<Stats>(
    initialStats || { users: 0, papers: 0, notes: 0, videos: 0, activeNow: 0 }
  );
  const [loading, setLoading] = useState(!initialStats);
  const [userClass, setUserClass] = useState<string | null>(initialUserClass || null);
  const [, setActiveTopicIndex] = useState(0);

  useEffect(() => {
    const hasInitialData =
      initialStats &&
      (initialStats.users > 0 || initialStats.papers > 0 || initialStats.notes > 0);

    const refreshStats = () => {
      fetchPublicAnalytics<Stats>()
        .then(d => {
          if (d) setStats(d);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    };

    let statsTimer: number | undefined;
    if (hasInitialData) {
      statsTimer = window.setTimeout(refreshStats, 5000);
    } else {
      refreshStats();
    }

    const syncClass = async (force = false) => {
      try {
        const data = await fetchStudentMe(force);
        if (data.authenticated && data.class && data.class !== 'Not Selected') {
          setUserClass(data.class);
          localStorage.setItem('selectedClass', data.class);
          document.cookie = `selected_class=${encodeURIComponent(data.class)}; path=/; max-age=31536000; SameSite=Lax`;
          return;
        }
      } catch {}

      const stored = localStorage.getItem('selectedClass');
      if (stored && stored !== 'Not Selected') {
        setUserClass(stored);
      }
    };

    syncClass();

    const handleProfileUpdate = () => {
      syncClass(true);
    };

    const handleClassChange = (e: CustomEvent<string>) => {
      if (e?.detail) {
        setUserClass(e.detail);
      } else {
        syncClass();
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'selectedClass') {
        if (e.newValue && e.newValue !== 'Not Selected') {
          setUserClass(e.newValue);
        } else {
          setUserClass(null);
        }
      }
    };

    window.addEventListener('profileUpdated', handleProfileUpdate);
    window.addEventListener('classChanged', handleClassChange as EventListener);
    window.addEventListener('storage', handleStorage);

    return () => {
      if (statsTimer !== undefined) window.clearTimeout(statsTimer);
      window.removeEventListener('profileUpdated', handleProfileUpdate);
      window.removeEventListener('classChanged', handleClassChange as EventListener);
      window.removeEventListener('storage', handleStorage);
    };
  }, [initialStats]);

  const classDisplayName = userClass
    ? (userClass.toLowerCase().startsWith('class') || ['cuet', 'jee', 'neet', 'skills'].includes(userClass.toLowerCase())
        ? (userClass.toLowerCase() === 'skills' ? 'Practical Skills' : userClass)
        : `Class ${userClass}`)
    : null;

  return (
    <section className={styles.hero}>
      <div className={styles.noise} />

      <div className={styles.container}>
        {/* Main Hero Card (Above-the-fold on mobile, contents on desktop) */}
        <div className={styles.mainHeroCard}>

          {/* ─── Left Column: Proposition, Headline, Subtitle, CTAs ─── */}
          <div className={styles.leftCol}>
            {/* Live student activity indicator */}
            <div className={styles.liveChip}>
              <span className={styles.liveDot} aria-hidden="true" />
              <span className={styles.liveText}>
                {loading ? '—' : stats.activeNow} {stats.activeNow === 1 ? 'student' : 'students'} studying right now
              </span>
            </div>

            {/* Headline */}
            <h1 className={styles.headline}>
              <span className={styles.headlineLead}>The smartest way to prepare for</span>
              <span className={styles.headlineSubject}>
                <AnimatedTitle onIndexChange={setActiveTopicIndex} />
              </span>
            </h1>

            {/* Supporting description */}
            <p className={styles.sub}>
              Free question papers, study notes, video lectures, real-world skills, and AI-powered doubt solving for Classes 8–12, CUET, JEE &amp; NEET.
            </p>

            {/* CTAs */}
            <div className={styles.ctas}>
              <Link
                href={userClass ? `/class/${encodeURIComponent(userClass)}` : '/school'}
                className={styles.ctaPrimary}
              >
                <span>{classDisplayName ? `${classDisplayName} Dashboard` : 'School Learning Hub'}</span>
                <ArrowRight size={16} strokeWidth={2.5} />
              </Link>

              <div className={styles.ctaSecondaryGroup}>
                <Link
                  href={userClass ? `/papers?class=${encodeURIComponent(userClass)}` : '/papers'}
                  className={styles.ctaGhost}
                >
                  Explore Papers
                </Link>

                <Link href="/ai-tutor" className={styles.ctaGhost}>
                  <Bot size={14} strokeWidth={2} />
                  <span>AI Tutor</span>
                  <span className={styles.freeBadge}>FREE</span>
                </Link>
              </div>
            </div>
          </div>

          {/* ─── Numerical Analytics KPI Strip ─── */}
          <div className={styles.statsBar}>
            {[
              { label: 'Students enrolled', value: stats.users },
              { label: 'Past papers', value: stats.papers },
              { label: 'Study notes', value: stats.notes },
              { label: 'Video lectures', value: stats.videos },
            ].map((s, i) => (
              <div key={s.label} className={styles.statCell}>
                <span className={styles.statNum}>
                  <AnimatedNumber value={s.value} isLoading={loading} />
                </span>
                <span className={styles.statLabel}>{s.label}</span>
                {i < 3 && <div className={styles.statDivider} />}
              </div>
            ))}
          </div>

        </div>

        {/* ─── Mobile Divider between Hero Card and Promo Carousel ─── */}
        <div className={styles.mobileDivider} />

        {/* ─── Right Column: Advertisement & Promo Carousel ─── */}
        <div className={styles.rightCol}>
          <PromoCarousel userClass={userClass} initialAd={initialHeroAd} initialAds={initialHeroAds} />
        </div>
      </div>
    </section>
  );
}
