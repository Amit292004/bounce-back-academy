"use client";

import React, { useEffect, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion, MotionConfig, useReducedMotion } from 'framer-motion';
import { Home, GraduationCap, BookOpen, Bot, UserCheck } from 'lucide-react';
import styles from './GlobalBottomNav.module.css';
import ClassSwitcherModal from './ClassSwitcherModal';

export default function GlobalBottomNav() {
  const pathname = usePathname();
  const router = useRouter();

  const [currentHash, setCurrentHash] = useState('');
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [isKeyboardOpen, setIsKeyboardOpen] = useState(false);

  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  const isClassRoute = pathname?.startsWith('/class/');
  const currentClass = isClassRoute ? decodeURIComponent(pathname.split('/')[2]) : undefined;

  useEffect(() => {
    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable) &&
        !['checkbox', 'radio', 'button', 'submit', 'color', 'file'].includes(
          (target as HTMLInputElement).type || ''
        )
      ) {
        setIsKeyboardOpen(true);
      }
    };

    const handleFocusOut = () => {
      setIsKeyboardOpen(false);
    };

    window.addEventListener('focusin', handleFocusIn);
    window.addEventListener('focusout', handleFocusOut);
    return () => {
      window.removeEventListener('focusin', handleFocusIn);
      window.removeEventListener('focusout', handleFocusOut);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;

    const handleHashChange = () => setCurrentHash(window.location.hash);
    const rafId = window.requestAnimationFrame(handleHashChange);

    window.addEventListener('hashchange', handleHashChange, { passive: true });
    window.addEventListener('popstate', handleHashChange, { passive: true });
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('hashchange', handleHashChange);
      window.removeEventListener('popstate', handleHashChange);
    };
  }, [pathname, mounted]);

  const savedClass = mounted
    ? (() => {
        try {
          const saved = localStorage.getItem('selectedClass');
          return saved && saved !== 'Not Selected' ? saved : null;
        } catch {
          return null;
        }
      })()
    : null;

  const targetClass = currentClass || (mounted ? savedClass : null);
  const prefersReducedMotion = useReducedMotion();

  const tabs = [
    { href: '/?noredirect=true', label: 'Home',      icon: <Home size={18} strokeWidth={1.65} aria-hidden="true" /> },
    { href: '/school',           label: 'Classes',   icon: <GraduationCap size={18} strokeWidth={1.65} aria-hidden="true" /> },
    { href: '/courses',          label: 'Courses',   icon: <BookOpen size={18} strokeWidth={1.65} aria-hidden="true" /> },
    { href: '/ai-tutor',         label: 'AI Tutor',  icon: <Bot size={18} strokeWidth={1.65} aria-hidden="true" /> },
    { href: '/dashboard',        label: 'Dashboard', icon: <UserCheck size={18} strokeWidth={1.65} aria-hidden="true" /> },
  ];

  return (
    <MotionConfig reducedMotion="user">
      <nav
        className={`${styles.bottomNav} ${isKeyboardOpen ? styles.bottomNavHidden : ''}`}
        aria-label="Mobile Bottom Navigation"
      >
        {tabs.map((tab) => {
          const isClassesTab = tab.href === '/school' || tab.href.includes('#class-finder');
          const isHomeTab = tab.href.startsWith('/?noredirect=true');
          const isCoursesTab = tab.href === '/courses';
          const isAiTab = tab.href === '/ai-tutor' || tab.href === '/ask';
          const isDashboardTab = tab.href === '/dashboard';

          const isActive = isHomeTab
            ? pathname === '/' && currentHash !== '#class-finder'
            : isClassesTab
            ? pathname?.startsWith('/school') || isClassRoute
            : isCoursesTab
            ? pathname?.startsWith('/courses') || pathname?.startsWith('/exams') || pathname?.startsWith('/skills')
            : isAiTab
            ? pathname === '/ask' || pathname === '/ai-tutor'
            : isDashboardTab
            ? pathname?.startsWith('/dashboard') || pathname?.startsWith('/profile')
            : pathname?.startsWith(tab.href);

          return (
            <Link
              key={tab.label}
              href={tab.href}
              aria-current={isActive ? 'page' : undefined}
              onClick={(e) => {
                if (isClassesTab) {
                  e.preventDefault();
                  if (targetClass) {
                    router.push(`/class/${encodeURIComponent(targetClass)}`);
                  } else {
                    router.push('/school');
                  }
                } else {
                  setCurrentHash('');
                }
              }}
              className={`${styles.navTab} ${isActive ? styles.navTabActive : ''}`}
            >
              {mounted && isActive && (
                <motion.span
                  layoutId="global-bottom-nav-indicator"
                  className={styles.activeIndicator}
                  aria-hidden="true"
                  transition={
                    prefersReducedMotion
                      ? { duration: 0.01 }
                      : { type: 'spring', stiffness: 420, damping: 34 }
                  }
                />
              )}
              <span className={styles.navIconWrap}>{tab.icon}</span>
              <span className={styles.navLabel}>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      {isSwitcherOpen && (
        <ClassSwitcherModal
          isOpen={isSwitcherOpen}
          currentClass={targetClass || undefined}
          onClose={() => setIsSwitcherOpen(false)}
        />
      )}
    </MotionConfig>
  );
}
