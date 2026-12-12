"use client";

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/**
 * Lightweight, layout-preserving scroll choreography for below-the-fold home sections.
 * Keeps elements visible at rest (opacity: 1 if JS/animations are disabled) and uses
 * GPU-composited transform + subtle opacity settling with automatic useGSAP cleanup.
 */
export default function HomeScrollEffects() {
  useGSAP(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const sections = gsap.utils.toArray<HTMLElement>(
        '[data-home-page] > section:not(:first-of-type)'
      );
      if (sections.length === 0) return;

      ScrollTrigger.batch(sections, {
        once: true,
        start: 'top 90%',
        onEnter: (batch) => {
          gsap.fromTo(
            batch,
            { y: 14, opacity: 0.9 },
            {
              y: 0,
              opacity: 1,
              duration: 0.46,
              ease: 'power3.out',
              stagger: 0.06,
              force3D: true,
              clearProps: 'transform,opacity',
              overwrite: 'auto',
            }
          );
        },
      });
    });

    return () => {
      mm.revert();
    };
  });

  return null;
}
