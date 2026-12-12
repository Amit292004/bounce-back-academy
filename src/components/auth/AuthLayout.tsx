"use client";

import React, { useSyncExternalStore } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, ArrowRight, BookOpen } from 'lucide-react';
import { GrainGradient } from '@paper-design/shaders-react';
import { motion, useReducedMotion } from 'framer-motion';
import ThemeToggle from '@/components/ThemeToggle';
import styles from './AuthLayout.module.css';

export interface AuthLayoutProps {
  contextualBadge?: string;
  title?: string;
  subtitle?: string;
  formTitle?: string;
  formSubtitle?: string;
  editorialHeadline?: string;
  editorialSubheadline?: string;
  breadcrumbLabel?: string;
  maxWidth?: 'sm' | 'md' | 'wide' | 'default';
  children: React.ReactNode;
}

const subscribe = () => () => {};
const SHADER_COLORS = ['#FFFFFF', '#FC7819', '#FC7819', '#FFFFFF'];

function formatSentenceCase(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export default function AuthLayout({
  contextualBadge = 'STUDENT ACCOUNT',
  title,
  subtitle,
  formTitle,
  formSubtitle,
  editorialHeadline,
  editorialSubheadline,
  breadcrumbLabel,
  maxWidth = 'default',
  children,
}: AuthLayoutProps) {
  const currentYear = new Date().getFullYear();
  const shouldReduceMotion = useReducedMotion();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);

  const effectiveFormTitle = formTitle || title || 'Welcome back.';
  const effectiveFormSubtitle = formSubtitle !== undefined ? formSubtitle : subtitle;
  const effectiveHeadline = editorialHeadline || 'Your next chapter starts here.';
  const effectiveSubheadline =
    editorialSubheadline ||
    'Access study resources, prepare for competitive exams, and develop practical skills with Bounce Back Academy.';
  const effectiveBreadcrumb = breadcrumbLabel || effectiveFormTitle;
  const formattedContext = contextualBadge ? formatSentenceCase(contextualBadge) : '';

  const isWide = maxWidth === 'md' || maxWidth === 'wide';

  return (
    <div className={styles.splitShell}>
      {/* Left 40% Showcase Panel (21st.dev solaceui/auth-section-1 GrainGradient) */}
      <aside className={styles.brandPanel} aria-label="Brand Overview">
        {mounted ? (
          <GrainGradient
            speed={shouldReduceMotion ? 0 : 0.75}
            scale={1}
            rotation={0}
            offsetX={0}
            offsetY={0}
            softness={0.5}
            intensity={0.5}
            noise={0.25}
            shape="corners"
            frame={2854.5}
            colors={SHADER_COLORS}
            colorBack="#00000000"
            className={styles.shaderCanvas}
          />
        ) : (
          <div className={styles.brandGlowFallback} aria-hidden="true" />
        )}
        <div className={styles.brandScrim} aria-hidden="true" />

        <div className={styles.brandPanelInner}>
          <div className={styles.brandHeader}>
            <Link href="/" className={styles.brandLogoRow} title="Bounce Back Academy">
              <div className={styles.logoBadge}>
                <Image
                  src="/branding/bba-official-logo-transparent.png"
                  alt="Bounce Back Academy"
                  width={26}
                  height={26}
                  className={styles.logoImg}
                  priority
                />
              </div>
              <span className={styles.brandTitle}>Bounce Back Academy</span>
            </Link>

            <Link href="/" className={styles.brandBackHome} title="Return to homepage">
              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Home</span>
            </Link>
          </div>

          <div className={styles.editorialBlock}>
            <h2 className={styles.editorialHeadline}>{effectiveHeadline}</h2>
            <p className={styles.editorialSub}>{effectiveSubheadline}</p>
          </div>

          <div className={styles.brandBottomGroup}>
            <Link href="/library" className={styles.brandActionPill}>
              <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />
              <span>Explore free study library</span>
              <ArrowRight size={15} strokeWidth={1.75} aria-hidden="true" />
            </Link>

            <div className={styles.brandFooter}>
              <span>Classes 8 to 12, NBSE, CUET, JEE and NEET</span>
              <span>© {currentYear}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Right 60% Form Canvas (Full-height sleek split pane matching auth-section-1) */}
      <main className={styles.formPanel}>
        <header className={styles.desktopTopNav}>
          <nav className={styles.desktopBreadcrumb} aria-label="Breadcrumb">
            <Link href="/" className={styles.breadcrumbHomeLink}>
              Bounce Back Academy
            </Link>
            <span className={styles.slash} aria-hidden="true">/</span>
            <span className={styles.currentSection}>{effectiveBreadcrumb}</span>
          </nav>

          <ThemeToggle variant="monochrome" />
        </header>

        <header className={styles.mobileHeader}>
          <Link href="/" className={styles.mobileLogoRow} title="Bounce Back Academy">
            <div className={styles.mobileLogoBadge}>
              <Image
                src="/branding/bba-official-logo-transparent.png"
                alt=""
                width={22}
                height={22}
                className={styles.mobileLogoImg}
                priority
              />
            </div>
            <span className={styles.mobileBrandName}>Bounce Back Academy</span>
          </Link>

          <div className={styles.mobileActions}>
            <ThemeToggle variant="monochrome" />
            <Link href="/" className={styles.mobileBackLink} title="Return to homepage" aria-label="Back to home">
              <ArrowLeft size={14} strokeWidth={1.75} aria-hidden="true" />
              <span>Home</span>
            </Link>
          </div>
        </header>

        <div className={styles.formCanvas}>
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className={`${styles.formSurface} ${isWide ? styles.formSurfaceWide : ''}`}
          >
            <div className={styles.formHeader}>
              {formattedContext && (
                <p className={styles.contextualLabel}>{formattedContext}</p>
              )}
              <h1 className={styles.formTitle}>{effectiveFormTitle}</h1>
              {effectiveFormSubtitle && (
                <p className={styles.formSubtitle}>{effectiveFormSubtitle}</p>
              )}
            </div>

            {children}
          </motion.div>

          <footer className={styles.canvasFooter}>
            <div className={styles.footerLinks}>
              <Link href="/terms" className={styles.footerLink}>Terms of service</Link>
              <Link href="/privacy" className={styles.footerLink}>Privacy policy</Link>
              <Link href="/contact" className={styles.footerLink}>Contact support</Link>
            </div>
            <p className={styles.footerCopy}>
              © {currentYear} Bounce Back Academy
            </p>
          </footer>
        </div>
      </main>
    </div>
  );
}
