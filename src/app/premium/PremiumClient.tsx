"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { 
  FaCoins, FaTimes, FaCheckCircle, FaBookOpen, 
  FaPlayCircle, FaSearch, FaFileAlt, FaGraduationCap,
  FaBoxOpen
} from 'react-icons/fa';
import styles from './page.module.css';
import { getDriveImageUrl } from '@/lib/driveImage';
import { calculateDiscountPercent } from '@/lib/utils';
import { logger } from '@/lib/logger';
import { fetchPublicList } from '@/lib/clientCache';
import { useCart } from '@/context/CartContext';
import AddToCartButton from '@/components/cart/AddToCartButton';

interface PremiumItem {
  id: string;
  title: string;
  description: string;
  type: string;
  price: number;
  originalPrice: number | null;
  imageUrl: string | null;
  features: string | null;
  resourceId: string | null;
  unlocked: boolean;
  className?: string | null;
}

interface CourseOption {
  id: string;
  name: string;
}

interface MaterialTypeOption {
  code: string;
  name: string;
}

const STATIC_FALLBACK_PACKAGES: PremiumItem[] = [
  {
    id: 'pack-notes-10',
    title: 'Class 10 Board Notes Package',
    description: 'Expert, color-coded study notes covering all chapters of Class 10 Science and Mathematics. Includes solved examples.',
    type: 'NOTE',
    price: 99,
    originalPrice: 499,
    imageUrl: null,
    features: 'Direct High-Speed PDF Download | Chapterwise Bullet Points | Formulas Cheat-sheet included',
    resourceId: 'static-maths-10',
    unlocked: false
  },
  {
    id: 'pack-pyq-12',
    title: 'Class 12 Physics Premium PYQs',
    description: 'Highly requested Previous Year Question papers from 2016-2025 with step-by-step verified expert solutions.',
    type: 'PYQ',
    price: 149,
    originalPrice: 799,
    imageUrl: null,
    features: 'Verified Expert Written Solution | Quick MCQ Hints | Includes 2026 Term Prep Mock Test',
    resourceId: 'static-science-10',
    unlocked: false
  },
  {
    id: 'pack-course-full',
    title: 'Class 9-12 Foundation Mathematics Course',
    description: 'Comprehensive mathematics crash course designed to establish core arithmetic and algebraic concepts for board prep.',
    type: 'COURSE',
    price: 499,
    originalPrice: 1999,
    imageUrl: null,
    features: '40+ HD Video Lectures | Collapsible Chapterwise Worksheets | Direct Doubt Solver Support',
    resourceId: '',
    unlocked: false
  }
];

export default function PremiumStorePage() {
  const [items, setItems] = useState<PremiumItem[]>([]);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [selectedClassFilter, setSelectedClassFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [materialTypes, setMaterialTypes] = useState<MaterialTypeOption[]>([]);
  const { isEnrolled } = useCart();

  useEffect(() => {
    let active = true;

    async function loadStoreData() {
      try {
        const res = await fetch('/api/premium');
        if (!active) return;
        if (res.ok) {
          const data = await res.json();
          if (active) {
            setItems(Array.isArray(data) && data.length > 0 ? data : STATIC_FALLBACK_PACKAGES);
          }
        } else {
          setItems(STATIC_FALLBACK_PACKAGES);
        }
      } catch (err) {
        logger.error('Failed to load store items:', err);
        if (active) {
          setItems(STATIC_FALLBACK_PACKAGES);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    async function loadClasses() {
      try {
        const list = await fetchPublicList('/api/admin/courses', 'bb_courses');
        if (active) {
          setCourses(Array.isArray(list) ? (list as CourseOption[]) : []);
        }
      } catch (err) {
        logger.error('Failed to load courses:', err);
      }
    }

    async function loadMaterialTypes() {
      try {
        const list = await fetchPublicList('/api/admin/material-types', 'bb_material_types');
        if (active) {
          setMaterialTypes(Array.isArray(list) ? (list as MaterialTypeOption[]) : []);
        }
      } catch (err) {
        logger.error('Failed to load material types:', err);
      }
    }

    void loadStoreData();
    void loadClasses();
    void loadMaterialTypes();

    return () => {
      active = false;
    };
  }, []);

  const getTypeLabel = (code: string) => {
    const matched = materialTypes.find(mt => mt.code === code);
    if (matched) return matched.name;
    if (code === 'NOTE') return 'Study Notes';
    if (code === 'PYQ') return 'Board PYQ';
    if (code === 'COURSE') return 'Full Course';
    if (code === 'LECTURE') return 'Lecture';
    return code;
  };

  const getTypeStyle = (code: string) => {
    if (code === 'NOTE') {
      return {
        color: 'var(--track-amber-text)',
        soft: 'var(--track-amber-soft)',
        border: 'var(--track-amber-border)',
      };
    }
    if (code === 'PYQ') {
      return {
        color: 'var(--track-sage-text)',
        soft: 'var(--track-sage-soft)',
        border: 'var(--track-sage-border)',
      };
    }
    if (code === 'COURSE') {
      return {
        color: 'var(--track-gold-text)',
        soft: 'var(--track-gold-soft)',
        border: 'var(--track-gold-border)',
      };
    }
    if (code === 'LECTURE') {
      return {
        color: 'var(--track-cobalt-text)',
        soft: 'var(--track-cobalt-soft)',
        border: 'var(--track-cobalt-border)',
      };
    }
    return {
      color: 'var(--accent-text)',
      soft: 'var(--accent-soft)',
      border: 'var(--accent-border)',
    };
  };

  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {
      all: items.length,
      NOTE: 0,
      PYQ: 0,
      COURSE: 0,
      LECTURE: 0,
    };
    for (const item of items) {
      counts[item.type] = (counts[item.type] || 0) + 1;
    }
    return counts;
  }, [items]);

  const filteredItems = items.filter(item => {
    const matchesType = selectedFilter === 'all' || item.type === selectedFilter;
    const matchesClass = selectedClassFilter === 'all' || (() => {
      if (!item.className) return false;
      const normalize = (name: string) => name.toLowerCase().replace('class', '').trim();
      return normalize(item.className) === normalize(selectedClassFilter);
    })();
    const qText = search.trim().toLowerCase();
    const matchesSearch = !qText || 
      item.title.toLowerCase().includes(qText) || 
      item.description.toLowerCase().includes(qText) ||
      (item.className && item.className.toLowerCase().includes(qText));
    return matchesType && matchesClass && matchesSearch;
  });

  const hasFilters = search.trim() !== '' || selectedFilter !== 'all' || selectedClassFilter !== 'all';

  if (loading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '1rem', opacity: 0.7 }}>
        <div style={{ width: '40px', height: '40px', border: '3px solid var(--surface-border)', borderTopColor: 'var(--foreground)', borderRadius: '50%', animation: 'spin 1s linear infinite' }} />
        <p>Loading e-learning marketplace...</p>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* 1. Header */}
      <div className={styles.header}>
        <div className={styles.eyebrow}>
          <span className={styles.eyebrowDot} />
          <span>Premium Study Store</span>
        </div>
        <h1 className={styles.title}>Premium Store</h1>
        <p className={styles.subtitle}>
          Verified full chapter revision notes, past examination blueprint packs, masterclasses, and foundation video courses.
        </p>
      </div>

      {/* 2. Mode Toggle + Search Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.segmentedControl} role="tablist" aria-label="Store category filter">
          <button
            type="button"
            role="tab"
            aria-selected={selectedFilter === 'all'}
            onClick={() => setSelectedFilter('all')}
            className={`${styles.segmentedBtn} ${selectedFilter === 'all' ? styles.segmentedBtnActive : ''}`}
          >
            <FaCoins size={12} aria-hidden="true" />
            <span>All Items</span>
            <span className={styles.tabCount}>{typeCounts.all}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedFilter === 'NOTE'}
            onClick={() => setSelectedFilter('NOTE')}
            className={`${styles.segmentedBtn} ${selectedFilter === 'NOTE' ? styles.segmentedBtnActive : ''}`}
          >
            <FaBookOpen size={12} aria-hidden="true" />
            <span>Notes</span>
            {typeCounts.NOTE > 0 && <span className={styles.tabCount}>{typeCounts.NOTE}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedFilter === 'PYQ'}
            onClick={() => setSelectedFilter('PYQ')}
            className={`${styles.segmentedBtn} ${selectedFilter === 'PYQ' ? styles.segmentedBtnActive : ''}`}
          >
            <FaFileAlt size={12} aria-hidden="true" />
            <span>Board PYQs</span>
            {typeCounts.PYQ > 0 && <span className={styles.tabCount}>{typeCounts.PYQ}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedFilter === 'COURSE'}
            onClick={() => setSelectedFilter('COURSE')}
            className={`${styles.segmentedBtn} ${selectedFilter === 'COURSE' ? styles.segmentedBtnActive : ''}`}
          >
            <FaGraduationCap size={13} aria-hidden="true" />
            <span>Courses</span>
            {typeCounts.COURSE > 0 && <span className={styles.tabCount}>{typeCounts.COURSE}</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedFilter === 'LECTURE'}
            onClick={() => setSelectedFilter('LECTURE')}
            className={`${styles.segmentedBtn} ${selectedFilter === 'LECTURE' ? styles.segmentedBtnActive : ''}`}
          >
            <FaPlayCircle size={12} aria-hidden="true" />
            <span>Lectures</span>
            {typeCounts.LECTURE > 0 && <span className={styles.tabCount}>{typeCounts.LECTURE}</span>}
          </button>
        </div>

        <div className={styles.searchBox}>
          <FaSearch className={styles.searchIcon} aria-hidden="true" />
          <input
            type="text"
            placeholder="Search premium packages, subjects or notes…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className={styles.searchInput}
            aria-label="Search premium store"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className={styles.searchClear}
              aria-label="Clear search"
            >
              <FaTimes size={13} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* 3. SaaS Filter Bar */}
      <div className={styles.filterBarWrapper}>
        <div className={styles.filterBar}>
          <div className={styles.filterBarIcon}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
            </svg>
          </div>

          <div className={styles.filterBarSegment}>
            <span className={styles.filterBarLabel}>Class</span>
            <select
              value={selectedClassFilter}
              onChange={(e) => setSelectedClassFilter(e.target.value)}
              className={styles.filterBarSelect}
            >
              <option value="all">All Classes</option>
              {courses.map((c) => (
                <option key={c.id} value={c.name}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className={styles.filterBarSegment}>
            <span className={styles.filterBarLabel}>Category</span>
            <select
              value={selectedFilter}
              onChange={(e) => setSelectedFilter(e.target.value)}
              className={styles.filterBarSelect}
            >
              <option value="all">All Categories</option>
              {(materialTypes.length > 0 ? materialTypes : [
                { name: 'Study Notes', code: 'NOTE' },
                { name: 'Board PYQ', code: 'PYQ' },
                { name: 'Full Course', code: 'COURSE' },
                { name: 'Lecture', code: 'LECTURE' }
              ]).map((mt) => (
                <option key={mt.code} value={mt.code}>{mt.name}</option>
              ))}
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              className={styles.clearSegment}
              onClick={() => {
                setSearch('');
                setSelectedFilter('all');
                setSelectedClassFilter('all');
              }}
            >
              <FaTimes size={10} aria-hidden="true" /> Clear
            </button>
          )}
        </div>
      </div>

      {/* 4. Results Bar */}
      <div className={styles.resultsBar}>
        <span className={styles.resultsCount}>
          {filteredItems.length} premium item{filteredItems.length !== 1 ? 's' : ''} available
          {search ? ` matching "${search}"` : ''}
        </span>
      </div>

      {/* 5. Items Grid */}
      <div className={styles.storeGrid}>
        {filteredItems.map((item) => {
          const featuresList = item.features ? item.features.split('|').map(f => f.trim()).filter(Boolean) : [];
          const typeStyle = getTypeStyle(item.type);
          const isUnlocked = item.unlocked || isEnrolled(item.id);
          const hasDiscount = typeof item.originalPrice === 'number' && item.originalPrice > item.price;
          const discountPct = calculateDiscountPercent(item.price, item.originalPrice);
          const imgSrc = getDriveImageUrl(item.imageUrl);
          const cleanDescription = item.description.replace(/\s+/g, ' ').trim();

          const getIcon = (size = 15) => {
            if (item.type === 'NOTE') return <FaBookOpen size={size} aria-hidden="true" />;
            if (item.type === 'PYQ') return <FaFileAlt size={size} aria-hidden="true" />;
            if (item.type === 'COURSE') return <FaGraduationCap size={size} aria-hidden="true" />;
            if (item.type === 'LECTURE') return <FaPlayCircle size={size} aria-hidden="true" />;
            return <FaCoins size={size} aria-hidden="true" />;
          };

          return (
            <article
              key={item.id}
              className={`${styles.productCard} ${isUnlocked ? styles.productCardEnrolled : ''}`}
            >
              {/* Product Banner */}
              <Link
                href={`/premium/${item.id}`}
                className={styles.imageLink}
                aria-label={`View details for ${item.title}`}
              >
                <div className={styles.imageWrapper}>
                  {imgSrc && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imgSrc}
                      alt={item.title}
                      className={styles.cardCoverImg}
                      onError={(e) => {
                        const t = e.currentTarget as HTMLImageElement;
                        t.style.display = 'none';
                        const sib = t.nextElementSibling as HTMLElement;
                        if (sib) sib.style.display = 'flex';
                      }}
                    />
                  )}
                  <div
                    className={styles.cardCoverPlaceholder}
                    style={{
                      display: imgSrc ? 'none' : 'flex',
                    }}
                  >
                    <div
                      className={styles.placeholderIconRing}
                      style={{
                        color: typeStyle.color,
                        background: typeStyle.soft,
                        borderColor: typeStyle.border,
                      }}
                    >
                      {getIcon(24)}
                    </div>
                    <span className={styles.placeholderLabel}>
                      Premium {getTypeLabel(item.type)}
                    </span>
                  </div>
                </div>
              </Link>

              <div className={styles.cardTop}>
                <div
                  className={styles.cardIconBox}
                  style={{
                    color: typeStyle.color,
                    background: typeStyle.soft,
                    borderColor: typeStyle.border,
                  }}
                >
                  {getIcon(15)}
                </div>
                <div className={styles.cardBadges}>
                  <span
                    className={styles.cardTypeBadge}
                    style={{
                      color: typeStyle.color,
                      borderColor: typeStyle.border,
                      background: typeStyle.soft,
                    }}
                  >
                    {getTypeLabel(item.type)}
                  </span>
                  {item.className && (
                    <span className={styles.cardBadge}>
                      {item.className.toLowerCase().includes('class') ? item.className : `Class ${item.className}`}
                    </span>
                  )}
                </div>
              </div>

              <Link href={`/premium/${item.id}`} className={styles.cardTitleLink}>
                <h3 className={styles.cardTitle} title={item.title}>
                  {item.title}
                </h3>
              </Link>
              <p className={styles.cardDesc} title={cleanDescription}>
                {cleanDescription}
              </p>

              {featuresList.length > 0 && (
                <ul className={styles.featuresList}>
                  {featuresList.slice(0, 2).map((feat, index) => (
                    <li key={index} className={styles.featureItem}>
                      <FaCheckCircle className={styles.checkIcon} aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              )}

              <div className={styles.cardDivider} />

              <div className={styles.pricingRow}>
                <div className={styles.priceCol}>
                  <span className={styles.priceLabel}>Access Plan</span>
                  <div className={styles.priceValues}>
                    <span className={styles.priceVal}>
                      {item.price === 0 ? 'Free' : `₹${item.price}`}
                    </span>
                    {hasDiscount && (
                      <span className={styles.priceOriginal}>₹{item.originalPrice}</span>
                    )}
                  </div>
                </div>
                {isUnlocked ? (
                  <span className={styles.enrolledBadge}>
                    <FaCheckCircle size={11} aria-hidden="true" />
                    <span>Enrolled</span>
                  </span>
                ) : hasDiscount && item.price > 0 && discountPct > 0 ? (
                  <span className={styles.discountBadge}>{discountPct}% OFF</span>
                ) : item.price === 0 ? (
                  <span className={styles.discountBadge}>Free Access</span>
                ) : null}
              </div>

              <AddToCartButton
                course={{
                  id: item.id,
                  title: item.title,
                  description: item.description,
                  price: item.price,
                  originalPrice: item.originalPrice,
                  type: item.type,
                  imageUrl: item.imageUrl,
                  className: item.className,
                  features: item.features,
                  alreadyEnrolled: isUnlocked,
                }}
                showViewDetails={true}
                variant="compact"
              />
            </article>
          );
        })}

        {filteredItems.length === 0 && (
          <div className={styles.emptyState}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '0.85rem', opacity: 0.6 }}>
              <FaBoxOpen size={36} aria-hidden="true" />
            </div>
            <h3 className={styles.emptyStateTitle}>No packages found</h3>
            <p className={styles.emptyStateText}>
              {search
                ? `No premium items match "${search}". Try a different keyword or reset filters.`
                : 'No paid packages listed in this category yet. Check back soon for new releases!'}
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedFilter('all');
                setSelectedClassFilter('all');
              }}
              className={styles.clearEmptyBtn}
            >
              Clear Filters
            </button>
          </div>
        )}
      </div>

    </div>
  );
}
