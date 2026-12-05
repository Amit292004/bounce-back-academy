"use client";

import React, { Suspense, useEffect } from 'react';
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
  const isAuthRoute =
    pathname === '/login' ||
    pathname === '/register' ||
    pathname === '/verify-email' ||
    pathname === '/forgot-password' ||
    pathname === '/reset-password';
  
  const hideLayout = isAdminRoute || isAskRoute || isAuthRoute;
  const showGlobalBottomNav = !isAdminRoute && !isAuthRoute && !isAskRoute;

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
      {!hideLayout && <Navbar />}
      <main 
        className={showGlobalBottomNav ? "global-mobile-padded" : ""} 
        style={{ flex: 1, display: 'flex', flexDirection: 'column' }}
      >
        {children}
      </main>
      {!hideLayout && <Footer />}
      {!isAdminRoute && !isAuthRoute && <SignupReminder />}
      {showGlobalBottomNav && <GlobalBottomNav />}
    </>
  );
}
