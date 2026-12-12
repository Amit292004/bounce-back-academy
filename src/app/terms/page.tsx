import type { Metadata } from 'next';
import Link from 'next/link';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Terms of Use',
  description:
    'Terms of Use for Bounce Back Academy. Read the terms and conditions governing the use of our learning platform.',
  alternates: {
    canonical: '/terms',
  },
};

const SECTIONS = [
  { id: 'agreement', label: '1. Agreement to Terms' },
  { id: 'educational-use', label: '2. Educational Resources' },
  { id: 'accounts', label: '3. Accounts & Conduct' },
  { id: 'intellectual-property', label: '4. Intellectual Property' },
  { id: 'premium-purchases', label: '5. Premium Store Purchases' },
  { id: 'contact', label: '6. Contact Information' },
];

export default function TermsOfUsePage() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <span className={styles.kicker}>Legal Documentation</span>
        <h1 className={styles.title}>Terms of Use</h1>
        <div className={styles.metaRow}>
          <span>Last updated: September 3, 2026</span>
          <span className={styles.metaDot} aria-hidden="true">
            ·
          </span>
          <Link href="/privacy" className={styles.metaLink}>
            View Privacy Policy
          </Link>
        </div>
      </header>

      <div className={styles.layoutGrid}>
        <aside className={styles.sidebar} aria-label="Terms of use table of contents">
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
          <section id="agreement" className={styles.section}>
            <h2 className={styles.sectionTitle}>1. Agreement to Terms</h2>
            <p className={styles.text}>
              By accessing or using <strong>Bounce Back Academy</strong>&nbsp;(&ldquo;the Platform&rdquo;), you agree to be bound by these Terms of Use and our{' '}
              <Link href="/privacy" className={styles.inlineLink}>
                Privacy Policy
              </Link>
              . If you do not agree to all of these terms, you may not access or use our services.
            </p>
          </section>

          <section id="educational-use" className={styles.section}>
            <h2 className={styles.sectionTitle}>2. Use of Educational Resources</h2>
            <p className={styles.text}>
              Bounce Back Academy provides question papers, study notes, video lectures, AI doubt assistance, and quiz materials for educational purposes only.
            </p>
            <ul className={styles.list}>
              <li className={styles.listItem}>
                Materials are provided strictly for individual student learning and self-study.
              </li>
              <li className={styles.listItem}>
                You may not redistribute, resell, or modify our proprietary study materials for commercial gain without explicit written authorization.
              </li>
            </ul>
          </section>

          <section id="accounts" className={styles.section}>
            <h2 className={styles.sectionTitle}>3. User Accounts &amp; Responsibilities</h2>
            <p className={styles.text}>When creating an account on Bounce Back Academy:</p>
            <ul className={styles.list}>
              <li className={styles.listItem}>
                You are responsible for maintaining the confidentiality of your login credentials.
              </li>
              <li className={styles.listItem}>
                You agree to provide accurate and truthful account registration details.
              </li>
              <li className={styles.listItem}>
                Abusive, offensive, or fraudulent activity on discussion forums or AI learning tools may result in account suspension.
              </li>
            </ul>
          </section>

          <section id="intellectual-property" className={styles.section}>
            <h2 className={styles.sectionTitle}>4. Intellectual Property</h2>
            <p className={styles.text}>
              All branding, graphics, original study notes, logos, and software design elements on this platform are owned by or licensed to Bounce Back Academy. All rights reserved.
            </p>
          </section>

          <section id="premium-purchases" className={styles.section}>
            <h2 className={styles.sectionTitle}>5. Premium Purchases &amp; Subscriptions</h2>
            <p className={styles.text}>
              Access to paid study notes, solved question banks, or specialized courses through our Premium Store is granted upon confirmed payment. Digital course access is individual and non-transferable.
            </p>
          </section>

          <section id="contact" className={styles.section}>
            <h2 className={styles.sectionTitle}>6. Contact Information</h2>
            <p className={styles.text}>
              For any questions regarding these Terms of Use, please reach out to us at{' '}
              <a href="mailto:bouncebackacademy.edu@gmail.com" className={styles.inlineLink}>
                bouncebackacademy.edu@gmail.com
              </a>{' '}
              or via our{' '}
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
