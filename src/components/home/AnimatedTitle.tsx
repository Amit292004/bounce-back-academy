"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from "framer-motion";
import styles from "./HeroSection.module.css";

export interface RotatingTopic {
  id: string;
  text: string;
}

export const ROTATING_TOPICS: RotatingTopic[] = [
  { id: "nbse", text: "NBSE Boards" },
  { id: "jee-neet", text: "JEE & NEET" },
  { id: "cuet", text: "CUET" },
  { id: "skills", text: "Real-World Skills" },
];

interface AnimatedTitleProps {
  onIndexChange?: (index: number) => void;
}

export default function AnimatedTitle({ onIndexChange }: AnimatedTitleProps) {
  const [index, setIndex] = useState(0);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    const interval = setInterval(() => {
      setIndex((prev) => (prev + 1) % ROTATING_TOPICS.length);
    }, 2800);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (onIndexChange) {
      onIndexChange(index);
    }
  }, [index, onIndexChange]);

  const safeIndex = index % ROTATING_TOPICS.length;
  const current = ROTATING_TOPICS[safeIndex] || ROTATING_TOPICS[0];

  return (
    <MotionConfig reducedMotion="user">
      <span className={styles.animTitleWrapper} aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={current.id}
            className={styles.dynamicAccent}
            style={{
              color: 'var(--brand-orange)',
            }}
            initial={prefersReducedMotion ? { opacity: 0 } : { y: "22%", opacity: 0 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { y: "0%", opacity: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { y: "-22%", opacity: 0 }}
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.26,
              ease: [0.22, 1, 0.36, 1],
            }}
          >
            {current.text}
          </motion.span>
        </AnimatePresence>
      </span>
    </MotionConfig>
  );
}
