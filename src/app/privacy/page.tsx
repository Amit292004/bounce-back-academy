import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Privacy Policy for Bounce Back Academy. Read how we collect, protect, and manage your account and study data.',
  alternates: {
    canonical: '/privacy',
  },
};

const SECTIONS = [
  { id: 'introduction', label: '1. Introduction' },
  { id: 'information-collected', label: '2. Information We Collect' },
  { id: 'how-we-use', label: '3. How We Use Your Information' },
  { id: 'security-sharing', label: '4. Data Security & Sharing' },
  { id: 'cookies', label: '5. Cookies & Preferences' },
  { id: 'contact', label: '6. Contact Us' },
];

export default function PrivacyPolicyPage() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <span className={styles.kicker}>Legal Documentation</span>
        <h1 className={styles.title}>Privacy Policy</h1>
        <div className={styles.metaRow}>
          <span>Last updated: September 3, 2026</span>
          <span className={styles.metaDot} aria-hidden="true">
            ·
          </span>
          <Link href="/terms" className={styles.metaLink}>
            View Terms of Use
          </Link>
        </div>
      </header>

      <div className={styles.layoutGrid}>
        <aside className={styles.sidebar} aria-label="Privacy policy table of contents">
          <nav className={styles.tocCard}>
            <div className={styles.tocTitle}>On this page</div>
            <ul className={styles.tocList}>
              {SECTIONS.map((sec) => (
                <li key={sec.id}>
                  <a href={`#${sec.id}`} className={styles.tocLink}>
                    {sec.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <article className={styles.contentCard}>
          <section id="introduction" className={styles.section}>
            <h2 className={styles.sectionTitle}>1. Introduction</h2>
            <p className={styles.text}>
              Welcome to <strong>Bounce Back Academy</strong>&nbsp;(&ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;). We are committed to protecting your personal information and your right to privacy. This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you visit our website or use our learning services.
            </p>
          </section>

          <section id="information-collected" className={styles.section}>
            <h2 className={styles.sectionTitle}>2. Information We Collect</h2>
            <p className={styles.text}>
              We collect personal information that you voluntarily provide to us when registering for an account, accessing study materials, participating in quizzes, or contacting us.
            </p>
            <ul className={styles.list}>
              <li className={styles.listItem}>
                <strong>Account Information:</strong> Name, email address, phone number, and class or grade details.
              </li>
              <li className={styles.listItem}>
                <strong>Usage Data:</strong> Pages visited, quiz scores, bookmarked study notes, and interactions with AI learning tools.
              </li>
              <li className={styles.listItem}>
                <strong>Device &amp; Diagnostic Data:</strong> IP address, browser type, and device identifiers used to keep the platform reliable and responsive.
              </li>
            </ul>
          </section>

          <section id="how-we-use" className={styles.section}>
            <h2 className={styles.sectionTitle}>3. How We Use Your Information</h2>
            <p className={styles.text}>We use the information we collect to:</p>
            <ul className={styles.list}>
              <li className={styles.listItem}>
                Provide, maintain, and improve our educational resources and platform features.
              </li>
              <li className={styles.listItem}>
                Track study progress, quiz performance, and saved favorites across sessions.
              </li>
              <li className={styles.listItem}>
                Deliver important notifications regarding course updates, exam routines, and announcements.
              </li>
              <li className={styles.listItem}>
                Respond to student support inquiries and feedback.
              </li>
            </ul>
          </section>

          <section id="security-sharing" className={styles.section}>
            <h2 className={styles.sectionTitle}>4. Data Security &amp; Sharing</h2>
            <p className={styles.text}>
              Your privacy is paramount. We do not sell, rent, or trade your personal information with third parties. We implement technical and administrative security safeguards to protect your data against unauthorized access, loss, or alteration.
            </p>
          </section>

          <section id="cookies" className={styles.section}>
            <h2 className={styles.sectionTitle}>5. Cookies &amp; Preferences</h2>
            <p className={styles.text}>
              We use cookies and local session storage to remember your preferences (such as selected class grade and color theme) and keep your account authenticated securely.
            </p>
          </section>

          <section id="contact" className={styles.section}>
            <h2 className={styles.sectionTitle}>6. Contact Us</h2>
            <p className={styles.text}>
              If you have questions or concerns about this Privacy Policy or your data, please email us at{' '}
              <a href="mailto:bouncebackacademy.edu@gmail.com" className={styles.inlineLink}>
                bouncebackacademy.edu@gmail.com
              </a>{' '}
              or visit our{' '}
              <Link href="/contact" className={styles.inlineLink}>
                Contact Page
              </Link>
              .
            </p>
          </section>
        </article>
      </div>
    </div>
  );
}
