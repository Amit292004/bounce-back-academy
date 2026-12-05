"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Lightweight GPU-composited top navigation progress bar (transform scaleX only)
 * giving instant tactile feedback during App Router page transitions.
 */
export default function RouteProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname}?${searchParams?.toString() || ''}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);
  const prevRouteRef = useRef(routeKey);
  const timerRef = useRef<number | null>(null);
  const hideRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (hideRef.current !== null) {
      window.clearTimeout(hideRef.current);
      hideRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (prevRouteRef.current !== routeKey) {
      prevRouteRef.current = routeKey;
      clearTimers();
      hideRef.current = window.setTimeout(() => {
        setProgress(1);
        hideRef.current = window.setTimeout(() => {
          setVisible(false);
          setProgress(0);
        }, 160);
      }, 0);
    }
  }, [routeKey, clearTimers]);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
        return;
      }

      const anchor = (e.target as HTMLElement | null)?.closest('a');
      if (!anchor) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const href = anchor.getAttribute('href');
      if (!href || !href.startsWith('/')) return;

      const targetUrl = new URL(href, window.location.origin);
      const nextKey = `${targetUrl.pathname}?${targetUrl.searchParams.toString()}`;
      if (nextKey === prevRouteRef.current) return;

      clearTimers();
      setVisible(true);
      setProgress(0.24);

      timerRef.current = window.setInterval(() => {
        setProgress((prev) => {
          if (prev >= 0.88) return prev;
          return prev + (0.9 - prev) * 0.16;
        });
      }, 140);
    };

    document.addEventListener('click', handleClick, { capture: true, passive: true });
    return () => {
      clearTimers();
      document.removeEventListener('click', handleClick, { capture: true });
    };
  }, [clearTimers]);

  if (!visible && progress === 0) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '2.5px',
        zIndex: 99999,
        pointerEvents: 'none',
        opacity: visible ? 1 : 0,
        transition: 'opacity 180ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          background: 'linear-gradient(90deg, var(--brand-orange, #f97316), #fb923c)',
          transformOrigin: 'left center',
          transform: `scaleX(${progress})`,
          transition: 'transform 160ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />
    </div>
  );
}
