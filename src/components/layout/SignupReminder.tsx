"use client";

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, X } from 'lucide-react';
import { fetchPublicBranding, fetchStudentMe } from '@/lib/clientCache';
import styles from './SignupReminder.module.css';

const ENTER_EASE = [0.22, 1, 0.36, 1] as const;
const EXIT_EASE = [0.4, 0, 1, 1] as const;

export default function SignupReminder() {
  const [visible, setVisible] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(true); // default true = hidden until confirmed logged-out
  const [siteLogo, setSiteLogo] = useState<string | null>(null);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const checkAuth = async () => {
      try {
        const data = await fetchStudentMe();
        if (data.authenticated === true) {
          setIsLoggedIn(true); // logged in -> never show banner
          return;
        }
        setIsLoggedIn(false);
      } catch {
        setIsLoggedIn(true); // network error -> assume logged in, don't annoy users
      }
    };

    const loadBranding = async () => {
      try {
        const data = await fetchPublicBranding();
        if (data.siteLogo) {
          setSiteLogo(data.siteLogo);
        }
      } catch {
        // Fallback to local /logo.png
      }
    };

    checkAuth();
    loadBranding();
  }, []);

  useEffect(() => {
    if (isLoggedIn) return; // logged in -> do nothing
    if (sessionStorage.getItem('signup_reminder_dismissed')) return; // already dismissed
    const timer = setTimeout(() => setVisible(true), 5000);
    return () => clearTimeout(timer);
  }, [isLoggedIn]);

  const handleDismiss = useCallback(() => {
    setVisible(false);
    sessionStorage.setItem('signup_reminder_dismissed', 'true');
  }, []);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, handleDismiss]);

  if (isLoggedIn) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="signup-reminder"
          className={styles.outer}
          role="region"
          aria-label="Account signup reminder"
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.97 }}
          animate={
            prefersReducedMotion
              ? { opacity: 1, transition: { duration: 0.18 } }
              : {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  transition: { duration: 0.26, ease: ENTER_EASE },
                }
          }
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0.12 } }
              : {
                  opacity: 0,
                  y: 10,
                  scale: 0.98,
                  transition: { duration: 0.16, ease: EXIT_EASE },
                }
          }
        >
          <div className={styles.card}>
            <div className={styles.iconWrap}>
              <Image
                src={siteLogo || "/logo.png"}
                alt="Bounce Back Academy Logo"
                width={26}
                height={26}
                className={styles.iconImg}
              />
            </div>

            <div className={styles.body}>
              <p className={styles.title}>Save your study progress</p>
              <p className={styles.sub}>
                Keep notes, past papers, and test history across devices.
              </p>
            </div>

            <div className={styles.actions}>
              <Link href="/register" onClick={handleDismiss} className={styles.cta}>
                <span>Create account</span>
                <ArrowRight size={14} className={styles.ctaIcon} aria-hidden="true" />
              </Link>

              <button
                type="button"
                onClick={handleDismiss}
                className={styles.closeBtn}
                aria-label="Dismiss signup reminder"
                title="Dismiss"
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
