"use client";

import React, { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import styles from './SearchTrigger.module.css';

interface DesktopSearchTriggerProps {
  onClick: () => void;
  placeholder?: string;
  className?: string;
}

export function DesktopSearchTrigger({
  onClick,
  placeholder = 'Search',
  className = '',
}: DesktopSearchTriggerProps) {
  const [shortcutText, setShortcutText] = useState('Ctrl K');

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      const isMac = navigator.platform.toUpperCase().includes('MAC') ||
        navigator.userAgent.toUpperCase().includes('MAC');
      setShortcutText(isMac ? '⌘ K' : 'Ctrl K');
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <button
      type="button"
      className={`${styles.desktopTrigger} ${className}`.trim()}
      onClick={onClick}
      aria-label="Open Universal Search (Press Ctrl K)"
      title={`Open Universal Search (${shortcutText})`}
    >
      <span className={styles.triggerLeft}>
        <Search size={14} strokeWidth={1.75} className={styles.searchIcon} aria-hidden="true" />
        <span className={styles.triggerText}>{placeholder}</span>
      </span>
      <kbd className={styles.shortcutBadge}>{shortcutText}</kbd>
    </button>
  );
}

interface MobileSearchTriggerProps {
  onClick: () => void;
  className?: string;
}

export function MobileSearchTrigger({
  onClick,
  className = '',
}: MobileSearchTriggerProps) {
  return (
    <button
      type="button"
      className={`${styles.mobileIconBtn} ${className}`.trim()}
      onClick={onClick}
      aria-label="Search courses, notes, and subjects"
      title="Search platform"
    >
      <Search size={18} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

interface MobileMenuSearchTriggerProps {
  onClick: () => void;
  placeholder?: string;
}

export function MobileMenuSearchTrigger({
  onClick,
  placeholder = 'Search notes, papers, exams',
}: MobileMenuSearchTriggerProps) {
  return (
    <button
      type="button"
      className={styles.mobileMenuTrigger}
      onClick={onClick}
      aria-label="Open Universal Search"
    >
      <Search size={16} strokeWidth={1.75} className={styles.searchIcon} aria-hidden="true" />
      <span className={styles.mobileMenuTriggerText}>{placeholder}</span>
      <kbd className={styles.shortcutBadge}>Search</kbd>
    </button>
  );
}
