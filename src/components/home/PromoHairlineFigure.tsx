"use client";

import React from 'react';
import styles from './PromoCarousel.module.css';

interface PromoHairlineFigureProps {
  variant: 'alert' | 'ai' | 'study' | 'sponsored';
  isHovered?: boolean;
}

/**
 * Isometric hairline figure (2:1 projection, opaque ground plates, dim inner creases,
 * single-accent active edge) sized for the PromoCarousel text-slide visual slot.
 */
export default function PromoHairlineFigure({ variant, isHovered = false }: PromoHairlineFigureProps) {
  return (
    <svg
      viewBox="0 0 140 96"
      width="116"
      height="80"
      fill="none"
      aria-hidden="true"
      className={`${styles.hairlineSvg} ${isHovered ? styles.hairlineActive : ''}`}
    >
      {variant === 'alert' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Bottom paper slab */}
          <path
            d="M28 60 L70 39 L112 60 L70 81 Z"
            fill="var(--surface)"
            stroke="var(--surface-border-strong)"
            strokeWidth="1.2"
          />
          {/* Middle paper slab */}
          <path
            d="M28 49 L70 28 L112 49 L70 70 Z"
            fill="var(--surface)"
            stroke="var(--surface-border-strong)"
            strokeWidth="1.2"
          />
          {/* Top lifted question sheet */}
          <g className={styles.hairlineLift}>
            <path
              d="M28 38 L70 17 L112 38 L70 59 Z"
              fill="var(--surface-card)"
              stroke="var(--foreground)"
              strokeWidth="1.4"
            />
            <path
              d="M46 37 L69 25.5 M53 41.5 L83 26.5 M61 46 L86 33.5"
              stroke="var(--muted)"
              strokeWidth="1.15"
            />
            <path
              d="M70 17 L112 38 L70 59"
              className={styles.hairlineAccentEdge}
              strokeWidth="1.45"
            />
          </g>
        </g>
      )}

      {variant === 'ai' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Base isometric plinth */}
          <path
            d="M32 62 L70 43 L108 62 L70 81 Z"
            fill="var(--surface)"
            stroke="var(--surface-border-strong)"
            strokeWidth="1.2"
          />
          <path
            d="M32 62 L32 68 L70 87 L108 68 L108 62"
            fill="var(--surface)"
            stroke="var(--surface-border-strong)"
            strokeWidth="1.2"
          />
          {/* Middle derivation plane */}
          <path
            d="M40 48 L70 33 L100 48 L70 63 Z"
            fill="var(--surface-card)"
            stroke="var(--foreground)"
            strokeWidth="1.25"
          />
          {/* Upper floating crystal prism */}
          <g className={styles.hairlineLift}>
            <path
              d="M48 31 L70 20 L92 31 L70 42 Z"
              fill="var(--surface-elevated)"
              stroke="var(--foreground)"
              strokeWidth="1.4"
            />
            <path
              d="M48 31 L48 39 L70 50 L92 39 L92 31"
              fill="var(--surface-card)"
              stroke="var(--foreground)"
              strokeWidth="1.35"
            />
            <path d="M70 42 L70 50" stroke="var(--muted)" strokeWidth="1.15" />
            <path
              d="M70 20 L92 31 L70 42"
              className={styles.hairlineAccentEdge}
              strokeWidth="1.45"
            />
          </g>
        </g>
      )}

      {variant === 'study' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Back cover */}
          <path
            d="M24 54 L70 31 L116 54 L70 77 Z"
            fill="var(--surface)"
            stroke="var(--surface-border-strong)"
            strokeWidth="1.2"
          />
          {/* Left folio */}
          <path
            d="M27 48 L69 27 L69 62 L27 68 Z"
            fill="var(--surface-card)"
            stroke="var(--foreground)"
            strokeWidth="1.3"
          />
          <path d="M36 52 L60 40 M36 58 L60 46" stroke="var(--muted)" strokeWidth="1.1" />
          {/* Right lifted folio */}
          <g className={styles.hairlineLift}>
            <path
              d="M69 27 L111 45 L111 65 L69 62 Z"
              fill="var(--surface-elevated)"
              stroke="var(--foreground)"
              strokeWidth="1.4"
            />
            <path d="M77 38 L100 48 M77 45 L100 55" stroke="var(--muted)" strokeWidth="1.1" />
            <path
              d="M69 27 L111 45"
              className={styles.hairlineAccentEdge}
              strokeWidth="1.45"
            />
          </g>
        </g>
      )}

      {variant === 'sponsored' && (
        <g strokeLinecap="round" strokeLinejoin="round">
          {/* Step 1 */}
          <path
            d="M28 66 L52 54 L76 66 L52 78 Z"
            fill="var(--surface)"
            stroke="var(--surface-border-strong)"
            strokeWidth="1.2"
          />
          {/* Step 2 */}
          <path
            d="M46 54 L70 42 L94 54 L70 66 Z"
            fill="var(--surface-card)"
            stroke="var(--foreground)"
            strokeWidth="1.3"
          />
          {/* Summit milestone */}
          <g className={styles.hairlineLift}>
            <path
              d="M64 36 L88 24 L112 36 L88 48 Z"
              fill="var(--surface-elevated)"
              stroke="var(--foreground)"
              strokeWidth="1.4"
            />
            <path
              d="M64 36 L64 46 L88 58 L112 46 L112 36"
              fill="var(--surface-card)"
              stroke="var(--foreground)"
              strokeWidth="1.35"
            />
            <path
              d="M88 24 L112 36 L88 48"
              className={styles.hairlineAccentEdge}
              strokeWidth="1.45"
            />
          </g>
        </g>
      )}
    </svg>
  );
}
