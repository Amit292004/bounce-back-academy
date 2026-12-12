"use client";

import React, { useState } from 'react';
import Image from 'next/image';
import {
  FaPhoneAlt,
  FaEnvelope,
  FaWhatsapp,
  FaInstagram,
  FaTelegramPlane,
  FaYoutube,
  FaLinkedin,
} from 'react-icons/fa';
import { ArrowUpRight, BookOpen, Copy, Check } from 'lucide-react';
import styles from './page.module.css';

export default function ContactClient() {
  const [copiedField, setCopiedField] = useState<'phone' | 'email' | null>(null);

  const handleCopy = async (value: string, field: 'phone' | 'email') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2000);
    } catch {
      // Clipboard unavailable in restricted contexts
    }
  };

  const socialLinks = [
    {
      name: 'WhatsApp',
      desc: 'Direct chat for admissions & queries',
      url: 'https://wa.me/917628024274',
      icon: <FaWhatsapp />,
      accentClass: styles.iconWhatsapp,
    },
    {
      name: 'Instagram',
      desc: 'Study motivation & exam updates',
      url: 'https://www.instagram.com/bouncebackacdemy',
      icon: <FaInstagram />,
      accentClass: styles.iconInstagram,
    },
    {
      name: 'Telegram',
      desc: 'Quick notes & direct updates',
      url: 'https://t.me/amit292004',
      icon: <FaTelegramPlane />,
      accentClass: styles.iconTelegram,
    },
    {
      name: 'YouTube',
      desc: 'Free video lectures & NBSE tips',
      url: 'https://www.youtube.com/@BounceBackAcademy',
      icon: <FaYoutube />,
      accentClass: styles.iconYoutube,
    },
    {
      name: 'LinkedIn',
      desc: 'Connect with Amit Sharma',
      url: 'https://www.linkedin.com/in/amit-sharma-142a26359/',
      icon: <FaLinkedin />,
      accentClass: styles.iconLinkedin,
    },
  ];

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <span className={styles.kicker}>Support &amp; Admissions</span>
        <h1 className={styles.title}>Contact Us</h1>
        <p className={styles.subtitle}>
          Reach out directly for NBSE coaching inquiries, study material guidance, or technical support.
        </p>
      </header>

      <div className={styles.topGrid}>
        <div className={styles.leftCol}>
          <div className={styles.profileCard} itemScope itemType="https://schema.org/Person">
            <div className={styles.profileHeader}>
              <div className={styles.profileImageContainer}>
                <Image
                  src="/amit-sharma.jpg"
                  alt="Amit Sharma - Founder, Bounce Back Academy"
                  width={96}
                  height={96}
                  className={styles.profileImage}
                  itemProp="image"
                  priority
                />
              </div>

              <div className={styles.profileMeta}>
                <h2 className={styles.profileName} itemProp="name">
                  Amit Sharma
                </h2>
                <p className={styles.profileRole} itemProp="jobTitle">
                  Founder, Bounce Back Academy
                </p>
                <span className={styles.profileBadge}>NBSE Classes 8–12 &amp; Competitive Prep</span>
              </div>
            </div>

            <div className={styles.contactDetails}>
              <div className={styles.contactActionRow}>
                <a
                  href="tel:+917628024274"
                  className={styles.contactPill}
                  itemProp="telephone"
                >
                  <span className={styles.contactIconBox}>
                    <FaPhoneAlt size={14} aria-hidden="true" />
                  </span>
                  <span className={styles.contactInfoText}>
                    <span className={styles.contactLabel}>Phone &amp; WhatsApp</span>
                    <span className={styles.contactValue}>+91 7628024274</span>
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('+91 7628024274', 'phone')}
                  className={styles.copyBtn}
                  aria-label="Copy phone number"
                  title="Copy phone number"
                >
                  {copiedField === 'phone' ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>

              <div className={styles.contactActionRow}>
                <a
                  href="mailto:bouncebackacademy.edu@gmail.com"
                  className={styles.contactPill}
                  itemProp="email"
                >
                  <span className={styles.contactIconBox}>
                    <FaEnvelope size={14} aria-hidden="true" />
                  </span>
                  <span className={styles.contactInfoText}>
                    <span className={styles.contactLabel}>Official Email</span>
                    <span className={styles.contactValue}>bouncebackacademy.edu@gmail.com</span>
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => handleCopy('bouncebackacademy.edu@gmail.com', 'email')}
                  className={styles.copyBtn}
                  aria-label="Copy email address"
                  title="Copy email address"
                >
                  {copiedField === 'email' ? <Check size={14} /> : <Copy size={14} />}
                </button>
              </div>
            </div>
          </div>

          <div className={styles.noteBanner}>
            <div className={styles.noteIcon}>
              <BookOpen size={17} aria-hidden="true" />
            </div>
            <p className={styles.noteText}>
              Online live classes are focused on <span className={styles.highlightSubject}>Mathematics</span> and{' '}
              <span className={styles.highlightSubject}>Science</span> across NBSE board classes.
            </p>
          </div>
        </div>

        <div className={styles.rightCol}>
          <div className={styles.panelCard}>
            <div className={styles.panelHeader}>
              <h2 className={styles.panelTitle}>Official Channels</h2>
              <p className={styles.panelSub}>
                Connect directly via messaging or follow our study feeds.
              </p>
            </div>

            <div className={styles.socialList}>
              {socialLinks.map((link) => (
                <a
                  key={link.name}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.socialItem}
                >
                  <div className={`${styles.socialIconWrapper} ${link.accentClass}`} aria-hidden="true">
                    {link.icon}
                  </div>
                  <div className={styles.socialInfo}>
                    <span className={styles.socialName}>{link.name}</span>
                    <span className={styles.socialHandle}>{link.desc}</span>
                  </div>
                  <ArrowUpRight size={16} className={styles.socialArrow} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        </div>
      </div>

      <section className={styles.faqSection} aria-labelledby="contact-faq-heading">
        <div className={styles.sectionHead}>
          <span className={styles.kicker}>Quick Answers</span>
          <h2 id="contact-faq-heading" className={styles.sectionTitle}>
            Frequently Asked Questions
          </h2>
          <p className={styles.sectionSub}>
            Key details on reaching our team, tuition batches, and platform support.
          </p>
        </div>

        <div className={styles.faqList}>
          <div className={styles.faqItem}>
            <h3 className={styles.faqQuestion}>Who is the founder of Bounce Back Academy?</h3>
            <p className={styles.faqAnswer}>
              <strong>Amit Sharma</strong> is the Founder and Educator at Bounce Back Academy, delivering specialized NBSE coaching and curated study resources for Classes 8 to 12.
            </p>
          </div>
          <div className={styles.faqItem}>
            <h3 className={styles.faqQuestion}>What is the direct contact number?</h3>
            <p className={styles.faqAnswer}>
              You can call or message Amit Sharma directly on WhatsApp at{' '}
              <a href="tel:+917628024274" className={styles.textLink}>
                +91 7628024274
              </a>{' '}
              for admissions and general inquiries.
            </p>
          </div>
          <div className={styles.faqItem}>
            <h3 className={styles.faqQuestion}>What is the official support email address?</h3>
            <p className={styles.faqAnswer}>
              Send course inquiries, study requests, or feedback to{' '}
              <a href="mailto:bouncebackacademy.edu@gmail.com" className={styles.textLink}>
                bouncebackacademy.edu@gmail.com
              </a>
              .
            </p>
          </div>
          <div className={styles.faqItem}>
            <h3 className={styles.faqQuestion}>Which classes and subjects are covered?</h3>
            <p className={styles.faqAnswer}>
              Live online tuition focuses on <strong>Mathematics</strong> and <strong>Science</strong> for NBSE Classes 8–12, alongside self-paced notes, PYQs, and preparation resources for JEE, NEET, and CUET.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
