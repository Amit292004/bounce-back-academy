"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Bell,
  AlertCircle,
  Sparkles,
  Calendar,
  GraduationCap,
  ArrowRight,
  Search,
  X,
  CheckCircle2,
  Pin,
} from 'lucide-react';
import styles from './page.module.css';

export interface AnnouncementItem {
  id: string;
  message: string | null;
  imageUrl: string | null;
  type: string;
  isActive: boolean;
  priority: number;
  className?: string | null;
  createdAt: string | Date;
}

interface AnnouncementsClientProps {
  initialAnnouncements: AnnouncementItem[];
}

type FilterTab = 'all' | 'alerts' | 'classes' | 'updates';

const TAB_LABELS: Record<FilterTab, string> = {
  all: 'All notices',
  alerts: 'Official alerts',
  classes: 'Class updates',
  updates: 'General updates',
};

function stripEmojis(str?: string | null): string {
  if (!str) return '';
  return str
    .replace(
      /[\u{1F300}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{1F600}-\u{1F64F}\u{1F680}-\u{1F6FF}\u{1F1E0}-\u{1F1FF}\u{2300}-\u{23FF}\u{2B50}\u{200D}\u{FE0F}]/gu,
      ''
    )
    .trim();
}

function parseAnnouncement(message?: string | null) {
  if (!message) return { title: 'Official Announcement', body: '' };
  const clean = stripEmojis(message) || message.trim();

  const lines = clean
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length > 1) {
    return { title: lines[0], body: lines.slice(1).join('\n') };
  }

  if (clean.includes(':')) {
    const parts = clean.split(':');
    if (parts[0].trim().length > 0 && parts[0].length < 48) {
      return { title: parts[0].trim(), body: parts.slice(1).join(':').trim() };
    }
  }

  if (clean.length > 48 && clean.includes('.')) {
    const firstDot = clean.indexOf('.');
    if (firstDot > 10 && firstDot < 48) {
      return {
        title: clean.slice(0, firstDot).trim(),
        body: clean.slice(firstDot + 1).trim(),
      };
    }
  }

  return { title: clean, body: '' };
}

function formatDate(d: string | Date): string {
  try {
    const date = typeof d === 'string' ? new Date(d) : d;
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return 'Recent';
  }
}

export default function AnnouncementsClient({
  initialAnnouncements,
}: AnnouncementsClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const [selectedAnnouncement, setSelectedAnnouncement] =
    useState<AnnouncementItem | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('lastSeenAnnouncement', new Date().toISOString());
      window.dispatchEvent(new Event('announcementsSeen'));
    } catch {}
  }, []);

  useEffect(() => {
    if (!selectedAnnouncement) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedAnnouncement(null);
      }
    };

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedAnnouncement]);

  const totalCount = initialAnnouncements.length;
  const alertsCount = useMemo(
    () =>
      initialAnnouncements.filter((a) => a.type === 'BANNER' || a.priority > 0)
        .length,
    [initialAnnouncements]
  );
  const classCount = useMemo(
    () => initialAnnouncements.filter((a) => Boolean(a.className)).length,
    [initialAnnouncements]
  );
  const updatesCount = useMemo(
    () =>
      initialAnnouncements.filter(
        (a) => a.type !== 'BANNER' && a.priority <= 0 && !a.className
      ).length,
    [initialAnnouncements]
  );

  const filteredAnnouncements = useMemo(() => {
    return initialAnnouncements.filter((item) => {
      if (activeTab === 'alerts' && item.type !== 'BANNER' && item.priority <= 0) {
        return false;
      }
      if (activeTab === 'classes' && !item.className) return false;
      if (
        activeTab === 'updates' &&
        (item.type === 'BANNER' || item.priority > 0 || Boolean(item.className))
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const msg = (item.message || '').toLowerCase();
        const cls = (item.className || '').toLowerCase();
        const typ = (item.type || '').toLowerCase();
        return msg.includes(q) || cls.includes(q) || typ.includes(q);
      }

      return true;
    });
  }, [initialAnnouncements, activeTab, searchQuery]);

  const hasActiveFilter = activeTab !== 'all' || searchQuery.trim().length > 0;
  const selectedParsed = selectedAnnouncement
    ? parseAnnouncement(selectedAnnouncement.message)
    : null;
  const isSelectedAlert = selectedAnnouncement
    ? selectedAnnouncement.type === 'BANNER' || selectedAnnouncement.priority > 0
    : false;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerMain}>
          <div className={styles.headerText}>
            <div className={styles.headerTopMeta}>
              <span className={styles.boardTag}>Official Notice Board</span>
              <span className={styles.metaSep} aria-hidden="true">
                ·
              </span>
              <span className={styles.noticeTotalMeta}>
                {totalCount} {totalCount === 1 ? 'active notice' : 'active notices'}
              </span>
            </div>
            <h1 className={styles.title}>Announcements &amp; Notices</h1>
            <p className={styles.subtitle}>
              Academic circulars, exam routines, class updates, and platform notices.
            </p>
          </div>

          <div className={styles.headerActions}>
            <Link href="/dashboard" className={styles.dashboardLink}>
              <GraduationCap size={15} />
              <span>Student Dashboard</span>
            </Link>
          </div>
        </div>
      </header>

      <section className={styles.controlsSection} aria-label="Filter announcements">
        <div className={styles.toolbar}>
          <div className={styles.segmentedControl} role="tablist" aria-label="Notice categories">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'all'}
              onClick={() => setActiveTab('all')}
              className={`${styles.segmentedBtn} ${
                activeTab === 'all' ? styles.segmentedBtnActive : ''
              }`}
            >
              <Bell size={13} />
              <span>All</span>
              <span className={styles.tabCount}>{totalCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'alerts'}
              onClick={() => setActiveTab('alerts')}
              className={`${styles.segmentedBtn} ${
                activeTab === 'alerts' ? styles.segmentedBtnActive : ''
              }`}
            >
              <AlertCircle size={13} />
              <span>Alerts</span>
              <span className={styles.tabCount}>{alertsCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'classes'}
              onClick={() => setActiveTab('classes')}
              className={`${styles.segmentedBtn} ${
                activeTab === 'classes' ? styles.segmentedBtnActive : ''
              }`}
            >
              <GraduationCap size={13} />
              <span>Classes</span>
              <span className={styles.tabCount}>{classCount}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'updates'}
              onClick={() => setActiveTab('updates')}
              className={`${styles.segmentedBtn} ${
                activeTab === 'updates' ? styles.segmentedBtnActive : ''
              }`}
            >
              <Sparkles size={13} />
              <span>Updates</span>
              <span className={styles.tabCount}>{updatesCount}</span>
            </button>
          </div>

          <div className={styles.searchBox}>
            <Search size={15} className={styles.searchIcon} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notices, classes, or keywords..."
              aria-label="Search announcements"
              className={styles.searchInput}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className={styles.searchClear}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        <div className={styles.resultsBar}>
          <span className={styles.resultsCount}>
            Showing {filteredAnnouncements.length} of {totalCount}{' '}
            {totalCount === 1 ? 'notice' : 'notices'}
            {activeTab !== 'all' && ` · ${TAB_LABELS[activeTab]}`}
            {searchQuery.trim() && ` · "${searchQuery.trim()}"`}
          </span>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setSearchQuery('');
              }}
              className={styles.resetFiltersBtn}
            >
              Reset filters
            </button>
          )}
        </div>
      </section>

      {filteredAnnouncements.length > 0 ? (
        <div
          className={`${styles.cardsGrid} ${
            filteredAnnouncements.length === 1 ? styles.cardsGridSingle : ''
          }`}
        >
          {filteredAnnouncements.map((item) => {
            const { title, body } = parseAnnouncement(item.message);
            const isAlert = item.type === 'BANNER' || item.priority > 0;
            const isPinned = item.priority > 0;

            return (
              <article
                key={item.id}
                className={`${styles.announcementCard} ${
                  isAlert ? styles.announcementCardAlert : ''
                }`}
              >
                <button
                  type="button"
                  className={styles.cardButton}
                  onClick={() => setSelectedAnnouncement(item)}
                  aria-label={`Read notice: ${title}`}
                >
                  {item.imageUrl && (
                    <div className={styles.imageWrapper}>
                      <img
                        src={item.imageUrl}
                        alt={title}
                        className={styles.cardImage}
                        loading="lazy"
                      />
                    </div>
                  )}

                  <div className={styles.cardInner}>
                    <div className={styles.cardTopRow}>
                      <div className={styles.cardIconAndBadges}>
                        <div
                          className={`${styles.noticeIcon} ${
                            isAlert ? styles.noticeIconAlert : styles.noticeIconUpdate
                          }`}
                        >
                          {isAlert ? <AlertCircle size={16} /> : <Bell size={16} />}
                        </div>

                        <div className={styles.badgeGroup}>
                          <span
                            className={`${styles.kindBadge} ${
                              isAlert ? styles.kindBadgeAlert : styles.kindBadgeUpdate
                            }`}
                          >
                            {isAlert ? 'Official Alert' : 'Update'}
                          </span>

                          {item.className && (
                            <span className={styles.classBadge}>
                              <GraduationCap size={11} />
                              <span>{item.className}</span>
                            </span>
                          )}

                          {isPinned && (
                            <span className={styles.pinnedBadge}>
                              <Pin size={10} />
                              <span>Priority</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <time
                        className={styles.dateMeta}
                        dateTime={new Date(item.createdAt).toISOString()}
                        suppressHydrationWarning
                      >
                        <Calendar size={12} />
                        <span>{formatDate(item.createdAt)}</span>
                      </time>
                    </div>

                    <h2 className={styles.cardTitle}>{title}</h2>

                    {body && <p className={styles.cardBodyText}>{body}</p>}

                    <div className={styles.cardFooter}>
                      <span className={styles.cardSourceMeta}>
                        Bounce Back Academy
                      </span>
                      <span className={styles.cardActionHint}>
                        <span>{body || item.imageUrl ? 'Read full notice' : 'View notice'}</span>
                        <ArrowRight size={13} className={styles.cardActionArrow} />
                      </span>
                    </div>
                  </div>
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <Bell size={22} />
          </div>
          <h2 className={styles.emptyTitle}>
            {totalCount === 0 ? 'No notices published yet' : 'No matching notices found'}
          </h2>
          <p className={styles.emptyText}>
            {totalCount === 0
              ? 'Official academic circulars, exam schedules, and platform updates will appear here.'
              : 'Try adjusting your category tab or search keywords to view other active notices.'}
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setSearchQuery('');
              }}
              className={styles.emptyResetBtn}
            >
              Show all notices
            </button>
          )}
        </div>
      )}

      {selectedAnnouncement && selectedParsed && (
        <div
          className={styles.modalOverlay}
          onClick={() => setSelectedAnnouncement(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="announcement-modal-title"
        >
          <div
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div className={styles.modalHeaderLeft}>
                <div
                  className={`${styles.noticeIcon} ${
                    isSelectedAlert ? styles.noticeIconAlert : styles.noticeIconUpdate
                  }`}
                >
                  {isSelectedAlert ? <AlertCircle size={16} /> : <Bell size={16} />}
                </div>

                <div>
                  <div className={styles.badgeGroup}>
                    <span
                      className={`${styles.kindBadge} ${
                        isSelectedAlert ? styles.kindBadgeAlert : styles.kindBadgeUpdate
                      }`}
                    >
                      {selectedAnnouncement.type === 'BANNER'
                        ? 'Official Alert'
                        : 'Academic Notice'}
                    </span>
                    {selectedAnnouncement.className && (
                      <span className={styles.classBadge}>
                        <GraduationCap size={11} />
                        <span>{selectedAnnouncement.className}</span>
                      </span>
                    )}
                  </div>
                  <div className={styles.modalDateMeta}>
                    <Calendar size={12} />
                    <span suppressHydrationWarning>
                      {formatDate(selectedAnnouncement.createdAt)}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                className={styles.modalCloseBtn}
                onClick={() => setSelectedAnnouncement(null)}
                aria-label="Close notice modal"
              >
                <X size={16} />
              </button>
            </div>

            {selectedAnnouncement.imageUrl && (
              <div className={styles.modalImageWrapper}>
                <img
                  src={selectedAnnouncement.imageUrl}
                  alt={selectedParsed.title}
                  className={styles.modalImage}
                />
              </div>
            )}

            <div className={styles.modalBody}>
              <h2 id="announcement-modal-title" className={styles.modalTitle}>
                {selectedParsed.title}
              </h2>
              {selectedParsed.body ? (
                <div className={styles.modalText}>{selectedParsed.body}</div>
              ) : (
                <div className={styles.modalTextMuted}>
                  Direct announcement issued by Bounce Back Academy.
                </div>
              )}
            </div>

            <div className={styles.modalFooter}>
              <div className={styles.modalStatus}>
                <CheckCircle2 size={14} />
                <span>Verified official notice</span>
              </div>
              <button
                type="button"
                className={styles.modalCloseActionBtn}
                onClick={() => setSelectedAnnouncement(null)}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
