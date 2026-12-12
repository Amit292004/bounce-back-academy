'use client';

import React from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronDown,
  LayoutGrid,
  BookOpen,
  Star,
  Bell,
  GraduationCap,
} from 'lucide-react';
import styles from './LearningWorkspaceHeader.module.css';

export type WorkspaceTab = 'home' | 'study' | 'premium' | 'notices';

interface LearningWorkspaceHeaderProps {
  className: string;
  displayTitle: string;
  activeTab: WorkspaceTab;
  onTabChange: (tab: WorkspaceTab) => void;
  onOpenClassSwitcher: () => void;
  backHref?: string;
  backLabel?: string;
  counts?: {
    study?: number;
    premium?: number;
    notices?: number;
  };
}

export default function LearningWorkspaceHeader({
  className,
  displayTitle,
  activeTab,
  onTabChange,
  onOpenClassSwitcher,
  backHref = '/school',
  backLabel = 'Back to School Learning',
  counts,
}: LearningWorkspaceHeaderProps) {
  const upper = className.toUpperCase();
  const isSkills = ['SKILLS', 'PRACTICAL SKILLS', 'PRACTICAL-SKILLS'].includes(upper);
  const isSpecialExam = ['CUET', 'JEE', 'NEET'].includes(upper);

  const categoryBadge = isSkills
    ? 'Career & Tech'
    : isSpecialExam
      ? 'Competitive Prep'
      : className.includes('10')
        ? 'HSLC Board'
        : className.includes('12')
          ? 'HSSLC Board'
          : 'NBSE Curriculum';

  const subtitle = isSkills
    ? 'Practical career competencies, AI tools, and programming fundamentals'
    : isSpecialExam
      ? 'Comprehensive syllabus notes, mock test papers, and high-yield video lectures'
      : `Official syllabus notes, solved board papers, and video lessons for ${displayTitle}`;

  const resolvedBackHref = isSkills ? '/#class-finder' : isSpecialExam ? '/exams' : backHref;
  const resolvedBackLabel = isSkills
    ? 'Back to Curriculum Directory'
    : isSpecialExam
      ? 'Back to Competitive Exams'
      : backLabel;

  const tabs: Array<{
    id: WorkspaceTab;
    label: string;
    shortLabel: string;
    icon: React.ReactNode;
    count?: number;
  }> = [
    { id: 'home', label: 'Overview', shortLabel: 'Overview', icon: <LayoutGrid size={16} /> },
    {
      id: 'study',
      label: 'Study Material',
      shortLabel: 'Study',
      icon: <BookOpen size={16} />,
      count: counts?.study,
    },
    {
      id: 'premium',
      label: 'Premium Store',
      shortLabel: 'Premium',
      icon: <Star size={16} />,
      count: counts?.premium,
    },
    {
      id: 'notices',
      label: 'Notices',
      shortLabel: 'Notices',
      icon: <Bell size={16} />,
      count: counts?.notices,
    },
  ];

  return (
    <header className={styles.workspaceHeader}>
      <div className={styles.headerCard}>
        <div className={styles.topRow}>
          <div className={styles.topBar}>
            <div className={styles.identityHead}>
              <Link
                href={resolvedBackHref}
                className={styles.backBtn}
                title={resolvedBackLabel}
                aria-label={resolvedBackLabel}
              >
                <ChevronLeft size={18} />
              </Link>

              <div className={styles.titleBlock}>
                <div className={styles.titleRow}>
                  <h1 className={styles.className}>{displayTitle}</h1>
                  <span className={styles.badgeDesktop}>{categoryBadge}</span>
                </div>
              </div>
            </div>

            <button
              type="button"
              className={styles.switchClassBtn}
              onClick={onOpenClassSwitcher}
              aria-label={`Change class or exam from ${displayTitle}`}
            >
              <GraduationCap size={15} className={styles.switchIcon} aria-hidden="true" />
              <span className={styles.switchLabelDesktop}>Change Class</span>
              <span className={styles.switchLabelMobile} aria-hidden="true">
                Switch
              </span>
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          </div>

          <div className={styles.metaRow}>
            <span className={styles.badgeMobile}>{categoryBadge}</span>
            <p className={styles.subtitle}>{subtitle}</p>
          </div>
        </div>

        <nav className={styles.tabsRow} aria-label="Class workspace navigation">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            const hasCount = typeof tab.count === 'number' && tab.count > 0;
            const ariaLabel = hasCount ? `${tab.label} (${tab.count})` : tab.label;

            return (
              <button
                key={tab.id}
                type="button"
                className={`${styles.tabBtn} ${isActive ? styles.tabBtnActive : ''}`}
                onClick={() => onTabChange(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={ariaLabel}
              >
                <span className={styles.tabTop}>
                  <span className={styles.tabIconWrap} aria-hidden="true">
                    {tab.icon}
                  </span>
                  {hasCount && <span className={styles.tabCountInline}>{tab.count}</span>}
                </span>
                <span className={styles.labelFull}>{tab.label}</span>
                <span className={styles.labelShort} aria-hidden="true">
                  {tab.shortLabel}
                </span>
                {hasCount && <span className={styles.tabCountDesktop}>{tab.count}</span>}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
