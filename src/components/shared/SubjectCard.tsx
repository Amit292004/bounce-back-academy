'use client';

import React from 'react';
import {
  BookOpen,
  FileText,
  Video as VideoIcon,
  Trophy,
  ChevronRight,
  Calculator,
  Atom,
  FlaskConical,
  Globe2,
  Code2,
  Languages,
} from 'lucide-react';
import styles from './SubjectCard.module.css';

interface SubjectCardProps {
  id: string;
  name: string;
  chaptersCount: number;
  notesCount: number;
  videosCount: number;
  papersCount: number;
  quizzesCount: number;
  onClick: () => void;
  featured?: boolean;
}

export function getSubjectMeta(name: string) {
  const n = name.toLowerCase();
  if (n.includes('math')) {
    return {
      icon: <Calculator size={24} aria-hidden="true" />,
      bg: 'var(--accent-soft)',
      color: 'var(--accent-text)',
      category: 'STEM',
    };
  }
  if (n.includes('physics')) {
    return {
      icon: <Atom size={24} aria-hidden="true" />,
      bg: 'var(--accent-soft)',
      color: 'var(--accent-text)',
      category: 'Science',
    };
  }
  if (n.includes('chemistry') || n.includes('science')) {
    return {
      icon: <FlaskConical size={24} aria-hidden="true" />,
      bg: 'var(--accent-soft)',
      color: 'var(--accent-text)',
      category: 'Science',
    };
  }
  if (n.includes('computer')) {
    return {
      icon: <Code2 size={24} aria-hidden="true" />,
      bg: 'var(--accent-soft)',
      color: 'var(--accent-text)',
      category: 'Technology',
    };
  }
  if (n.includes('social')) {
    return {
      icon: <Globe2 size={24} aria-hidden="true" />,
      bg: 'var(--accent-soft)',
      color: 'var(--accent-text)',
      category: 'Humanities',
    };
  }
  if (n.includes('english') || n.includes('hindi')) {
    return {
      icon: <Languages size={24} aria-hidden="true" />,
      bg: 'var(--accent-soft)',
      color: 'var(--accent-text)',
      category: 'Languages',
    };
  }
  return {
    icon: <BookOpen size={24} aria-hidden="true" />,
    bg: 'var(--accent-soft)',
    color: 'var(--accent-text)',
    category: 'General',
  };
}

export default function SubjectCard({
  name,
  chaptersCount,
  notesCount,
  videosCount,
  papersCount,
  quizzesCount,
  onClick,
}: SubjectCardProps) {
  const meta = getSubjectMeta(name);
  const totalResources = notesCount + videosCount + papersCount + quizzesCount;

  return (
    <div
      className={styles.card}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
      aria-label={`Open ${name} subject. ${chaptersCount} chapters, ${totalResources} resources available.`}
    >
      <div className={styles.cardTop}>
        <div
          className={styles.iconWrapper}
          style={{ background: meta.bg, color: meta.color }}
        >
          {meta.icon}
        </div>
        <span className={styles.badge}>{meta.category}</span>
      </div>

      <div className={styles.cardBody}>
        <h3 className={styles.title}>{name}</h3>
        <p className={styles.stats}>
          {chaptersCount > 0
            ? `${chaptersCount} Chapter${chaptersCount > 1 ? 's' : ''}`
            : 'Curriculum Resources'}{' '}
          · {totalResources} Material{totalResources !== 1 ? 's' : ''}
        </p>

        <div className={styles.breakdownPills}>
          {notesCount > 0 && (
            <span className={styles.pill} title={`${notesCount} Notes`}>
              <FileText size={14} /> {notesCount} Notes
            </span>
          )}
          {videosCount > 0 && (
            <span className={styles.pill} title={`${videosCount} Lectures`}>
              <VideoIcon size={14} /> {videosCount} Videos
            </span>
          )}
          {papersCount > 0 && (
            <span className={styles.pill} title={`${papersCount} Papers`}>
              <BookOpen size={14} /> {papersCount} Papers
            </span>
          )}
          {quizzesCount > 0 && (
            <span className={styles.pill} title={`${quizzesCount} Quizzes`}>
              <Trophy size={14} /> {quizzesCount} Quizzes
            </span>
          )}
        </div>
      </div>

      <div className={styles.cardFooter}>
        <span className={styles.actionText}>
          Explore Subject
          <ChevronRight size={18} className={styles.arrow} />
        </span>
      </div>
    </div>
  );
}
