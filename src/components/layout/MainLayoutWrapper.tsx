"use client";

import React, { Suspense, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Navbar from './Navbar';
import Footer from './Footer';
import SignupReminder from './SignupReminder';
import GlobalBottomNav from './GlobalBottomNav';
import RouteProgressBar from './RouteProgressBar';

export default function MainLayoutWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin');
  const isAskRoute = pathname === '/ask' || pathname === '/ai-tutor';
  const isWatchRoute = pathname === '/watch' || pathname?.startsWith('/watch/');
  const isAuthRoute =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/verify-email' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password';
  
  const hideLayout = isAdminRoute || isAskRoute || isAuthRoute;
  const hideChrome = hideLayout || isWatchRoute;
  const showGlobalBottomNav = !isAdminRoute && !isAuthRoute && !isAskRoute && !isWatchRoute;
  const prevPathnameRef = useRef(pathname);
  const isPopStateRef = useRef(false);

  useEffect(() => {
    const markPopState = () => {
      isPopStateRef.current = true;
    };
    const clearPopState = () => {
      isPopStateRef.current = false;
    };
    window.addEventListener('popstate', markPopState, { passive: true });
    window.addEventListener('hashchange', clearPopState, { passive: true });
    document.addEventListener('click', clearPopState, { capture: true, passive: true });
    return () => {
      window.removeEventListener('popstate', markPopState);
      window.removeEventListener('hashchange', clearPopState);
      document.removeEventListener('click', clearPopState, { capture: true });
    };
  }, []);

  // Ensure route transitions open cleanly at y=0 instead of staying scrolled
  // near the footer when streaming dynamic pages or server redirects settle.
  useEffect(() => {
    if (prevPathnameRef.current === pathname) return;
    prevPathnameRef.current = pathname;

    const isPop = isPopStateRef.current;
    isPopStateRef.current = false;

    if (isPop || window.location.hash) return;

    const resetScrollTop = () => {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    };

    resetScrollTop();
    const rafId = window.requestAnimationFrame(() => {
      if (!window.location.hash && window.scrollY > 0) {
        resetScrollTop();
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname]);

  useEffect(() => {
    // Generate or get session ID for real-time tracking
    let sessionId = localStorage.getItem('bba_session_id');
    if (!sessionId) {
      sessionId = 'sess_' + Math.random().toString(36).substring(2, 15);
      localStorage.setItem('bba_session_id', sessionId);
    }

    const sendHeartbeat = async () => {
      try {
        await fetch('/api/analytics/heartbeat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ sessionId }),
        });
      } catch {
        // Silently fail heartbeats
      }
    };

    sendHeartbeat();
    const interval = setInterval(sendHeartbeat, 120000); // Heartbeat every 2 minutes
    return () => clearInterval(interval);
  }, []);

  return (
    <>
      <Suspense fallback={null}>
        <RouteProgressBar />
      </Suspense>
      {!hideChrome && <Navbar />}
      <main 
        className={showGlobalBottomNav ? "global-mobile-padded" : ""} 
        style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
      >
        {children}
      </main>
      {!hideChrome && <Footer />}
      {!isAdminRoute && !isAuthRoute && !isWatchRoute && <SignupReminder />}
      {showGlobalBottomNav && <GlobalBottomNav />}
    </>
  );
}
