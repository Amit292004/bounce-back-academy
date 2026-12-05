"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import styles from "./HeroSection.module.css";

export interface RotatingTopic {
  id: string;
  text: string;
  gradient: string;
  beamGlow: string;
}

export const ROTATING_TOPICS: RotatingTopic[] = [
  {
    id: "nbse",
    text: "NBSE Boards",
    gradient: "linear-gradient(135deg, #FF416C 0%, #FF4B2B 100%)",
    beamGlow: "rgba(255, 65, 108, 0.25)",
  },
  {
    id: "jee-neet",
    text: "JEE & NEET",
    gradient: "linear-gradient(135deg, #ec4899 0%, #d946ef 50%, #8b5cf6 100%)",
    beamGlow: "rgba(236, 72, 153, 0.18)",
  },
  {
    id: "cuet",
    text: "CUET",
    gradient: "linear-gradient(135deg, #06b6d4 0%, #38bdf8 50%, #818cf8 100%)",
    beamGlow: "rgba(6, 182, 212, 0.18)",
  },
  {
    id: "skills",
    text: "Real-World Skills",
    gradient: "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)",
    beamGlow: "rgba(245, 158, 11, 0.18)",
  },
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
    <span className={styles.animTitleWrapper} aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={current.id}
          className={styles.dynamicAccent}
          style={{
            color: 'var(--brand-orange)',
          }}
          initial={prefersReducedMotion ? { opacity: 0 } : { y: "26%", opacity: 0 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { y: "0%", opacity: 1 }}
          exit={prefersReducedMotion ? { opacity: 0 } : { y: "-26%", opacity: 0 }}
          transition={{
            duration: prefersReducedMotion ? 0.12 : 0.24,
            ease: [0.22, 1, 0.36, 1],
          }}
        >
          {current.text}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
