"use client";

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, GraduationCap, Lock, Mail, Phone, User } from 'lucide-react';
import AuthLayout from '@/components/auth/AuthLayout';
import GoogleAuthButton from '@/components/auth/GoogleAuthButton';
import { invalidateStudentCache } from '@/lib/clientCache';
import styles from '@/components/auth/Auth.module.css';
import { logger } from '@/lib/logger';

const DEFAULT_CLASS_OPTIONS = [
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11 Science',
  'Class 11 Arts',
  'Class 11 Commerce',
  'Class 12 Science',
  'Class 12 Arts',
  'Class 12 Commerce',
  'JEE & NEET',
  'CUET',
  'Other',
];

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    className: '',
    email: '',
    mobile: '',
    password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [courses, setCourses] = useState<{ id: string; name: string }[]>([]);
  const [classMenuOpen, setClassMenuOpen] = useState(false);
  const [activeOptionIndex, setActiveOptionIndex] = useState(-1);
  const classDropdownRef = useRef<HTMLDivElement | null>(null);
  const classTriggerRef = useRef<HTMLButtonElement | null>(null);
  const optionRefs = useRef<(HTMLLIElement | null)[]>([]);

  const classOptions =
    Array.isArray(courses) && courses.length > 0
      ? courses.map((c) => c.name)
      : DEFAULT_CLASS_OPTIONS;

  useEffect(() => {
    fetch('/api/student/me')
      .then((res) => res.json())
      .then((data) => {
        if (data.authenticated) router.replace('/');
        else setChecking(false);
      })
      .catch(() => setChecking(false));

    fetch('/api/admin/courses')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setCourses(data);
      })
      .catch((err) => {
        logger.error('Failed to load courses for registration:', err);
      });
  }, [router]);

  const handleGoogleSuccess = async (accessToken: string) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/student/google-auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accessToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Google Sign Up failed');
      } else {
        invalidateStudentCache();
        window.dispatchEvent(new Event('profileUpdated'));
        if (data.needsProfile) {
          router.push('/profile?complete=true');
        } else {
          router.push('/');
        }
        router.refresh();
      }
    } catch {
      setError('Something went wrong with Google Sign Up. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  useEffect(() => {
    if (!classMenuOpen) return;

    const handleOutsideClick = (event: MouseEvent) => {
      if (
        classDropdownRef.current &&
        !classDropdownRef.current.contains(event.target as Node)
      ) {
        setClassMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [classMenuOpen]);

  useEffect(() => {
    if (classMenuOpen && activeOptionIndex >= 0) {
      optionRefs.current[activeOptionIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [classMenuOpen, activeOptionIndex]);

  const selectClassOption = (value: string) => {
    setForm((prev) => ({ ...prev, className: value }));
    setClassMenuOpen(false);
    classTriggerRef.current?.focus();
  };

  const toggleClassMenu = () => {
    setClassMenuOpen((open) => {
      const nextOpen = !open;
      if (nextOpen) {
        const currentIdx = classOptions.indexOf(form.className);
        setActiveOptionIndex(currentIdx >= 0 ? currentIdx : 0);
      }
      return nextOpen;
    });
  };

  const handleClassKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!classMenuOpen) {
        const currentIdx = classOptions.indexOf(form.className);
        setActiveOptionIndex(currentIdx >= 0 ? currentIdx : 0);
        setClassMenuOpen(true);
      } else {
        setActiveOptionIndex((prev) => (prev + 1) % classOptions.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!classMenuOpen) {
        const currentIdx = classOptions.indexOf(form.className);
        setActiveOptionIndex(currentIdx >= 0 ? currentIdx : classOptions.length - 1);
        setClassMenuOpen(true);
      } else {
        setActiveOptionIndex((prev) => (prev - 1 + classOptions.length) % classOptions.length);
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (classMenuOpen) {
        e.preventDefault();
        const chosen = classOptions[activeOptionIndex];
        if (chosen) selectClassOption(chosen);
      }
    } else if (e.key === 'Escape') {
      if (classMenuOpen) {
        e.preventDefault();
        setClassMenuOpen(false);
      }
    } else if (e.key === 'Tab') {
      setClassMenuOpen(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.name.trim()) {
      setError('Full name is required');
      return;
    }
    if (!form.className) {
      setError('Please select your class or course');
      classTriggerRef.current?.focus();
      return;
    }
    if (!form.email.trim()) {
      setError('Valid email address is required');
      return;
    }
    if (!form.mobile.trim()) {
      setError('Mobile number is required');
      return;
    }
    if (form.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/student/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed');
        if (data.details) logger.error('Registration details:', data.details);
      } else {
        if (data.requiresVerification) {
          const params = new URLSearchParams({ email: form.email.trim().toLowerCase() });
          if (data.devOtp) params.set('devOtp', data.devOtp);
          router.push(`/verify-email?${params.toString()}`);
        } else {
          router.push('/login');
        }
      }
    } catch {
      setError('Something went wrong. Please check your connection and try again.');
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--background)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem', color: 'var(--secondary)', fontSize: '0.9rem', fontWeight: 500 }}>
          <div className={styles.pageSpinner} />
          <span>Verifying session…</span>
        </div>
      </div>
    );
  }

  const googleClientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '').replace(/['"]/g, '');

  return (
    <AuthLayout
      contextualBadge="STUDENT REGISTRATION"
      editorialHeadline="Build your next chapter."
      editorialSubheadline="Learn at your own pace with the resources and courses available on Bounce Back Academy."
      formTitle="Create your account."
      formSubtitle="Join Bounce Back Academy to access study resources, exam preparation, and practical learning opportunities."
      breadcrumbLabel="Create Account"
      maxWidth="wide"
    >
      <form onSubmit={handleSubmit} className={styles.form} noValidate={false}>
        {/* Responsive 2-Column Section for Name and Class */}
        <div className={styles.formGrid2}>
          {/* Full Name */}
          <div className={styles.field}>
            <label htmlFor="name" className={styles.label}>
              Full name
            </label>
            <div className={styles.inputWrapper}>
              <span className={styles.inputIcon} aria-hidden="true">
                <User size={16} strokeWidth={1.65} />
              </span>
              <input
                id="name"
                name="name"
                type="text"
                placeholder="Your name"
                autoComplete="name"
                value={form.name}
                onChange={handleChange}
                required
                maxLength={100}
                className={`${styles.input} ${styles.inputWithIcon}`}
              />
            </div>
          </div>

          {/* Class Selection */}
          <div className={styles.field}>
            <label htmlFor="className" className={styles.label}>
              Class / Course
            </label>
            <div className={styles.inputWrapper} ref={classDropdownRef}>
              <span className={styles.inputIcon} aria-hidden="true">
                <GraduationCap size={16} strokeWidth={1.65} />
              </span>
              <input type="hidden" name="className" value={form.className} />
              <button
                ref={classTriggerRef}
                type="button"
                id="className"
                role="combobox"
                aria-haspopup="listbox"
                aria-expanded={classMenuOpen}
                aria-controls="className-listbox"
                aria-required="true"
                onClick={toggleClassMenu}
                onKeyDown={handleClassKeyDown}
                className={`${styles.input} ${styles.inputWithIcon} ${styles.selectTrigger} ${classMenuOpen ? styles.selectTriggerOpen : ''}`}
              >
                <span className={styles.selectValue}>
                  {form.className || 'Select your class'}
                </span>
              </button>
              <span
                className={`${styles.selectArrow} ${classMenuOpen ? styles.selectArrowOpen : ''}`}
                aria-hidden="true"
              >
                <svg width="10" height="7" viewBox="0 0 10 7" fill="currentColor">
                  <path d="M0.5 0.75L5 6.25L9.5 0.75H0.5Z" />
                </svg>
              </span>
              {classMenuOpen && (
                <ul
                  id="className-listbox"
                  role="listbox"
                  aria-label="Class / Course"
                  className={styles.selectMenu}
                >
                  {classOptions.map((option, idx) => {
                    const isSelected = form.className === option;
                    const isActive = activeOptionIndex === idx;
                    return (
                      <li
                        key={option}
                        ref={(el) => {
                          optionRefs.current[idx] = el;
                        }}
                        role="option"
                        aria-selected={isSelected}
                        onMouseEnter={() => setActiveOptionIndex(idx)}
                        onClick={() => selectClassOption(option)}
                        className={`${styles.selectOption} ${isSelected ? styles.selectOptionSelected : ''} ${isActive ? styles.selectOptionActive : ''}`}
                      >
                        <span>{option}</span>
                        {isSelected && (
                          <Check size={14} strokeWidth={2} className={styles.selectOptionCheck} aria-hidden="true" />
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>

        {/* Responsive 2-Column Section for Email and Mobile */}
        <div className={styles.formGrid2}>
          {/* Email Address */}
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>
              Email address
            </label>
            <div className={styles.inputWrapper}>
              <span className={styles.inputIcon} aria-hidden="true">
                <Mail size={16} strokeWidth={1.65} />
              </span>
              <input
                id="email"
                name="email"
                type="email"
                placeholder="name@example.com"
                autoComplete="email"
                value={form.email}
                onChange={handleChange}
                required
                maxLength={254}
                className={`${styles.input} ${styles.inputWithIcon}`}
              />
            </div>
          </div>

          {/* Mobile Number */}
          <div className={styles.field}>
            <label htmlFor="mobile" className={styles.label}>
              Mobile number
            </label>
            <div className={styles.inputWrapper}>
              <span className={styles.inputIcon} aria-hidden="true">
                <Phone size={16} strokeWidth={1.65} />
              </span>
              <input
                id="mobile"
                name="mobile"
                type="tel"
                placeholder="10-digit number"
                autoComplete="tel"
                value={form.mobile}
                onChange={handleChange}
                required
                maxLength={20}
                className={`${styles.input} ${styles.inputWithIcon}`}
              />
            </div>
          </div>
        </div>

        {/* Password */}
        <div className={styles.field}>
          <label htmlFor="password" className={styles.label}>
            Password
          </label>
          <div className={styles.inputWrapper}>
            <span className={styles.inputIcon} aria-hidden="true">
              <Lock size={16} strokeWidth={1.65} />
            </span>
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              placeholder="At least 6 characters"
              autoComplete="new-password"
              value={form.password}
              onChange={handleChange}
              required
              minLength={6}
              maxLength={128}
              className={`${styles.input} ${styles.inputWithIcon} ${styles.inputHasToggle}`}
            />
            <button
              type="button"
              className={styles.passwordToggle}
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={0}
            >
              {showPassword ? <EyeOff size={16} strokeWidth={1.65} /> : <Eye size={16} strokeWidth={1.65} />}
            </button>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className={styles.alertError} role="alert">
            <AlertCircle size={16} strokeWidth={1.65} className={styles.alertIcon} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Create Account Primary Button */}
        <button type="submit" className={styles.submitBtn} disabled={loading}>
          {loading ? (
            <>
              <span className={styles.spinner} />
              <span>Creating account…</span>
            </>
          ) : (
            <>
              <span>Create Account</span>
              <ArrowRight size={16} strokeWidth={1.65} className={styles.submitArrow} aria-hidden="true" />
            </>
          )}
        </button>
      </form>

      {/* Alternative Social Sign In */}
      {googleClientId && (
        <>
          <div className={styles.divider}>
            <span>or</span>
          </div>

          <div className={styles.googleWrapper}>
            <GoogleOAuthProvider clientId={googleClientId}>
              <GoogleAuthButton
                label="Sign up with Google"
                disabled={loading}
                onSuccess={handleGoogleSuccess}
                onError={() => setError('Google Sign Up was cancelled or failed.')}
              />
            </GoogleOAuthProvider>
          </div>
        </>
      )}

      {/* Switch to Sign In */}
      <div className={styles.switchAuthRow}>
        <span className={styles.switchAuthPrompt}>Already have an account?</span>
        <Link href="/login" className={styles.switchAuthLink}>
          Sign in
        </Link>
      </div>
    </AuthLayout>
  );
}
