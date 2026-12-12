"use client";

import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useState, useEffect, useRef } from 'react';
import { AnimatePresence, motion, MotionConfig, useReducedMotion } from 'framer-motion';
import {
  ShoppingCart,
  Compass,
  BookOpen,
  FileText,
  HelpCircle,
  Video,
  Bot,
  Bell,
  CheckSquare,
  MessageSquare,
  Bookmark,
  Star,
  Layers,
  LayoutDashboard,
  User,
  UserCircle2,
  LogOut,
  Search,
  Menu,
  X,
  ChevronDown,
  ChevronRight,
} from 'lucide-react';
import { useCart } from '@/context/CartContext';
import ThemeToggle from '@/components/ThemeToggle';
import {
  fetchPublicBranding,
  fetchStudentMe,
  getCachedStudentMe,
  invalidateStudentCache,
} from '@/lib/clientCache';
import {
  UniversalSearchModal,
  DesktopSearchTrigger,
  useUniversalSearch,
} from '@/components/search';
import styles from './Navbar.module.css';

interface AuthState {
  authenticated: boolean;
  email?: string;
  name?: string;
  image?: string | null;
}

interface NavItem {
  label: string;
  href: string;
  desc: string;
  icon: React.ReactNode;
}

const resources: NavItem[] = [
  {
    label: 'Question Papers',
    href: '/papers',
    desc: 'Past papers from 2016 onwards',
    icon: <FileText size={16} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    label: 'Study Notes',
    href: '/notes',
    desc: 'Structured notes for every chapter',
    icon: <BookOpen size={16} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    label: 'Video Lectures',
    href: '/videos',
    desc: 'Video lessons organized by subject',
    icon: <Video size={16} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    label: 'Study Library',
    href: '/library',
    desc: 'Search notes, papers, and videos',
    icon: <Search size={16} strokeWidth={1.75} aria-hidden="true" />,
  },
];

const platform: NavItem[] = [
  {
    label: 'Quiz & Tests',
    href: '/quiz',
    desc: 'Timed MCQ practice assessments',
    icon: <CheckSquare size={16} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    label: 'Premium Store',
    href: '/premium',
    desc: 'Curated packs, papers, and courses',
    icon: <Layers size={16} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    label: 'Discussion Forum',
    href: '/forum',
    desc: 'Ask doubts and exchange notes',
    icon: <MessageSquare size={16} strokeWidth={1.75} aria-hidden="true" />,
  },
  {
    label: 'Saved Favourites',
    href: '/favorites',
    desc: 'Your bookmarked papers and notes',
    icon: <Bookmark size={16} strokeWidth={1.75} aria-hidden="true" />,
  },
];

export default function Navbar() {
  const { itemCount, openCart } = useCart();
  const { isOpen: searchOpen, openSearch, closeSearch } = useUniversalSearch();
  const pathname = usePathname();
  const [prevPathname, setPrevPathname] = useState(pathname);
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [auth, setAuth] = useState<AuthState>({ authenticated: false });
  const [scrolled, setScrolled] = useState(false);
  const [siteLogo, setSiteLogo] = useState<string | null>(null);
  const [hasNewAnnouncement, setHasNewAnnouncement] = useState(false);
  const [megaOpen, setMegaOpen] = useState<'resources' | 'platform' | null>(null);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [failedAvatarUrl, setFailedAvatarUrl] = useState<string | null>(null);
  const [libraryExpanded, setLibraryExpanded] = useState(false);
  const megaRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const prefersReducedMotion = useReducedMotion();

  const avatarError = Boolean(auth.image?.trim() && failedAvatarUrl === auth.image.trim());

  useEffect(() => {
    const checkAnnouncements = async () => {
      const cached = sessionStorage.getItem('bb_announcement_checked');
      if (cached) return;
      try {
        const res = await fetch('/api/announcements/latest');
        const data = await res.json();
        if (data?.latestCreatedAt) {
          const lastSeen = localStorage.getItem('lastSeenAnnouncement');
          if (!lastSeen || new Date(data.latestCreatedAt) > new Date(lastSeen)) {
            setHasNewAnnouncement(true);
          }
          sessionStorage.setItem('bb_announcement_checked', 'true');
        }
      } catch { }
    };
    const loadBranding = async () => {
      try {
        const data = await fetchPublicBranding();
        if (data.siteLogo) {
          setSiteLogo(data.siteLogo);
        }
      } catch { }
    };
    loadBranding();
    checkAnnouncements();
    const onAnnouncementsSeen = () => setHasNewAnnouncement(false);
    window.addEventListener('announcementsSeen', onAnnouncementsSeen);
    return () => {
      window.removeEventListener('announcementsSeen', onAnnouncementsSeen);
    };
  }, []);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const cached = getCachedStudentMe();
      if (cached) {
        setAuth(cached);
      }
    });

    const checkAuth = async (force = false) => {
      try {
        const data = await fetchStudentMe(force);
        setAuth(data);
      } catch {
        setAuth({ authenticated: false });
      }
    };
    checkAuth(false);
    const onProfileUpdated = () => {
      invalidateStudentCache();
      checkAuth(true);
    };
    window.addEventListener('profileUpdated', onProfileUpdated);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('profileUpdated', onProfileUpdated);
    };
  }, [pathname]);

  useEffect(() => {
    let rafId = 0;
    const updateScrolled = () => {
      rafId = 0;
      const next = window.scrollY > 12;
      setScrolled((prev) => (prev === next ? prev : next));
    };

    const handleScroll = () => {
      if (rafId !== 0) return;
      rafId = window.requestAnimationFrame(updateScrolled);
    };

    updateScrolled();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (megaRef.current && !megaRef.current.contains(e.target as Node)) {
        setMegaOpen(null);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        if (megaOpen) setMegaOpen(null);
        if (userMenuOpen) setUserMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen, megaOpen, userMenuOpen]);

  useEffect(() => {
    if (menuOpen) {
      document.body.classList.add('mobile-drawer-open');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.classList.remove('mobile-drawer-open');
      document.body.style.overflow = '';
    }
    return () => {
      document.body.classList.remove('mobile-drawer-open');
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setMegaOpen(null);
    setUserMenuOpen(false);
    setMenuOpen(false);
  }

  const handleLogout = async () => {
    await fetch('/api/student/logout', { method: 'POST' });
    document.cookie = "selected_class=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    localStorage.removeItem('selectedClass');
    invalidateStudentCache();
    setAuth({ authenticated: false });
    setMenuOpen(false);
    router.push('/login');
  };

  const isActive = (href: string) =>
    pathname === href || (href !== '/' && pathname.startsWith(href + '/'));

  const isResourcesActive = () => resources.some(item => isActive(item.href));
  const isPlatformActive = () => platform.some(item => isActive(item.href));

  return (
    <MotionConfig reducedMotion="user">
      <header className={`${styles.header} ${scrolled ? styles.scrolled : ''}`}>
        <div className={styles.inner}>
          {/* Brand Wordmark */}
          <Link href="/" className={styles.logoLink} aria-label="Bounce Back Academy home">
            <Image src={siteLogo || '/logo.png'} alt="" width={30} height={30} className={styles.logoImg} />
            <span className={styles.logoText}>Bounce Back Academy</span>
          </Link>

          {/* Desktop Navigation */}
          <nav className={styles.desktopNav} aria-label="Main navigation" ref={megaRef}>
            <button
              type="button"
              className={`${styles.navBtn} ${megaOpen === 'resources' || isResourcesActive() ? styles.navBtnActive : ''}`}
              onClick={() => setMegaOpen(megaOpen === 'resources' ? null : 'resources')}
              aria-expanded={megaOpen === 'resources'}
              aria-haspopup="menu"
            >
              <span>Resources</span>
              <ChevronDown size={14} strokeWidth={1.75} className={`${styles.chevron} ${megaOpen === 'resources' ? styles.chevronOpen : ''}`} aria-hidden="true" />
            </button>

            <button
              type="button"
              className={`${styles.navBtn} ${megaOpen === 'platform' || isPlatformActive() ? styles.navBtnActive : ''}`}
              onClick={() => setMegaOpen(megaOpen === 'platform' ? null : 'platform')}
              aria-expanded={megaOpen === 'platform'}
              aria-haspopup="menu"
            >
              <span>Platform</span>
              <ChevronDown size={14} strokeWidth={1.75} className={`${styles.chevron} ${megaOpen === 'platform' ? styles.chevronOpen : ''}`} aria-hidden="true" />
            </button>

            <Link href="/courses" className={`${styles.navLink} ${isActive('/courses') ? styles.navLinkActive : ''}`}>
              Courses
            </Link>

            <Link
              href="/ai-tutor"
              className={`${styles.navLink} ${isActive('/ask') || isActive('/ai-tutor') ? styles.navLinkActive : ''}`}
            >
              AI Tutor
            </Link>

            <Link href="/announcements" className={`${styles.navLink} ${isActive('/announcements') ? styles.navLinkActive : ''}`}>
              <span>Announcements</span>
              {hasNewAnnouncement && <span className={styles.dot} role="status" aria-label="New announcements available" />}
            </Link>

            {(['resources', 'platform'] as const).map((group) => {
              const isOpen = megaOpen === group;
              const items = group === 'resources' ? resources : platform;
              return (
                <div
                  key={group}
                  className={`${styles.mega} ${isOpen ? styles.megaOpen : styles.megaHidden}`}
                  role="menu"
                  aria-label={group === 'resources' ? 'Resources menu' : 'Platform menu'}
                  aria-hidden={!isOpen}
                >
                  <div className={styles.megaGrid}>
                    {items.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={styles.megaItem}
                        role="menuitem"
                        tabIndex={isOpen ? undefined : -1}
                        onClick={() => setMegaOpen(null)}
                      >
                        <div className={styles.megaIcon}>{item.icon}</div>
                        <div className={styles.megaText}>
                          <div className={styles.megaLabel}>{item.label}</div>
                          <div className={styles.megaDesc}>{item.desc}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </nav>

          {/* Desktop Search */}
          <div className={styles.desktopSearchWrap}>
            <DesktopSearchTrigger onClick={openSearch} placeholder="Search..." />
          </div>

          {/* Desktop Auth & Controls */}
          <div className={styles.desktopAuth}>
            {auth.authenticated ? (
              <div className={styles.userMenuContainer} ref={userMenuRef}>
                <button
                  type="button"
                  className={`${styles.userTriggerBtn} ${userMenuOpen ? styles.userTriggerActive : ''}`}
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="true"
                  aria-label="User account menu"
                >
                  {auth.image?.trim() && !avatarError ? (
                    <Image
                      src={auth.image.trim()}
                      alt=""
                      width={24}
                      height={24}
                      className={styles.avatarImg}
                      onError={() => setFailedAvatarUrl(auth.image?.trim() || null)}
                    />
                  ) : (
                    <UserCircle2 size={18} strokeWidth={1.75} className={styles.avatarPlaceholder} aria-hidden="true" />
                  )}
                  <span className={styles.userName}>{auth.name || auth.email || 'Account'}</span>
                  <ChevronDown size={13} strokeWidth={1.75} className={`${styles.userChevron} ${userMenuOpen ? styles.chevronOpen : ''}`} aria-hidden="true" />
                </button>

                {userMenuOpen && (
                  <div className={styles.userDropdownMenu} role="menu">
                    <div className={styles.userDropdownHeader}>
                      <div className={styles.userDropdownAvatarWrap}>
                        {auth.image?.trim() && !avatarError ? (
                          <Image src={auth.image.trim()} alt="" width={36} height={36} className={styles.userDropdownAvatar} />
                        ) : (
                          <UserCircle2 size={28} strokeWidth={1.5} className={styles.userDropdownPlaceholder} aria-hidden="true" />
                        )}
                      </div>
                      <div className={styles.userDropdownInfo}>
                        <div className={styles.userDropdownName}>{auth.name || 'Student'}</div>
                        {auth.email && <div className={styles.userDropdownEmail}>{auth.email}</div>}
                      </div>
                    </div>

                    <div className={styles.userDropdownDivider} />

                    <div className={styles.userDropdownList}>
                      <Link
                        href="/dashboard"
                        className={`${styles.userDropdownItem} ${styles.userDropdownItemPrimary}`}
                        onClick={() => setUserMenuOpen(false)}
                        role="menuitem"
                      >
                        <span className={styles.userDropdownIcon}>
                          <LayoutDashboard size={15} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className={styles.userDropdownItemContent}>
                          <span className={styles.userDropdownItemLabel}>Dashboard</span>
                          <span className={styles.userDropdownItemDesc}>Progress and recent lessons</span>
                        </div>
                      </Link>

                      <Link
                        href="/profile"
                        className={styles.userDropdownItem}
                        onClick={() => setUserMenuOpen(false)}
                        role="menuitem"
                      >
                        <span className={styles.userDropdownIcon}>
                          <User size={15} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className={styles.userDropdownItemContent}>
                          <span className={styles.userDropdownItemLabel}>My Profile</span>
                          <span className={styles.userDropdownItemDesc}>Class and account settings</span>
                        </div>
                      </Link>

                      <Link
                        href="/favorites"
                        className={styles.userDropdownItem}
                        onClick={() => setUserMenuOpen(false)}
                        role="menuitem"
                      >
                        <span className={styles.userDropdownIcon}>
                          <Bookmark size={15} strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className={styles.userDropdownItemContent}>
                          <span className={styles.userDropdownItemLabel}>Saved Favourites</span>
                          <span className={styles.userDropdownItemDesc}>Bookmarked notes and papers</span>
                        </div>
                      </Link>
                    </div>

                    <div className={styles.userDropdownDivider} />

                    <div className={styles.userDropdownFooter}>
                      <button
                        type="button"
                        onClick={() => {
                          setUserMenuOpen(false);
                          handleLogout();
                        }}
                        className={styles.userDropdownLogout}
                        role="menuitem"
                      >
                        <LogOut size={15} strokeWidth={1.75} aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link href="/login" className={styles.authBtnGhost}>Sign In</Link>
                <Link href="/register" className={styles.authBtn}>Create Account</Link>
              </>
            )}

            <button
              type="button"
              onClick={openCart}
              className={styles.cartIconBtn}
              aria-label={`Open shopping cart (${itemCount} items)`}
              title="Shopping Cart"
            >
              <ShoppingCart size={16} strokeWidth={1.75} aria-hidden="true" />
              {itemCount > 0 && <span className={styles.cartBadge}>{itemCount}</span>}
            </button>

            <ThemeToggle variant="monochrome" />
          </div>

          {/* Mobile Actions */}
          <div className={styles.mobileActions}>
            <button
              type="button"
              onClick={openSearch}
              className={styles.mobileActionBtn}
              aria-label="Search"
              title="Search"
            >
              <Search size={18} strokeWidth={1.65} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={openCart}
              className={styles.mobileActionBtn}
              aria-label={`Open shopping cart (${itemCount} items)`}
              title="Shopping Cart"
            >
              <ShoppingCart size={18} strokeWidth={1.65} aria-hidden="true" />
              {itemCount > 0 && <span className={styles.cartBadge}>{itemCount}</span>}
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen(!menuOpen)}
              className={styles.mobileMenuBtn}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X size={18} strokeWidth={1.65} aria-hidden="true" /> : <Menu size={18} strokeWidth={1.65} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Backdrop */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              key="mobile-drawer-backdrop"
              className={styles.drawerBackdrop}
              onClick={() => setMenuOpen(false)}
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
            />
          )}
        </AnimatePresence>

        {/* Mobile Navigation Drawer */}
        <div
          className={`${styles.mobileDrawer} ${menuOpen ? styles.mobileDrawerOpen : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
          aria-hidden={!menuOpen}
        >
          {/* Region 1: Drawer Header */}
          <div className={styles.drawerHeader}>
            <Link
              href="/"
              className={styles.drawerLogoLink}
              onClick={() => setMenuOpen(false)}
            >
              <Image
                src={siteLogo || '/logo.png'}
                alt=""
                width={28}
                height={28}
                className={styles.drawerLogoImg}
              />
              <span className={styles.drawerLogoText}>Bounce Back Academy</span>
            </Link>

            <div className={styles.drawerHeaderActions}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  openCart();
                }}
                className={styles.drawerActionBtn}
                aria-label={`Open shopping cart (${itemCount} items)`}
                title="Shopping Cart"
              >
                <ShoppingCart size={16} strokeWidth={1.65} aria-hidden="true" />
                {itemCount > 0 && <span className={styles.drawerCartBadge}>{itemCount}</span>}
              </button>
              <ThemeToggle variant="monochrome" />
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className={styles.drawerCloseBtn}
                aria-label="Close navigation menu"
                title="Close menu"
              >
                <X size={16} strokeWidth={1.65} aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Region 2: Scrollable Drawer Body */}
          <div className={styles.drawerBody}>
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                openSearch();
              }}
              className={styles.drawerSearchBox}
            >
              <Search size={15} strokeWidth={1.65} className={styles.drawerSearchIcon} aria-hidden="true" />
              <span className={styles.drawerSearchPlaceholder}>Search notes, papers, courses</span>
              <ChevronRight size={14} strokeWidth={1.65} className={styles.drawerSearchTrailing} aria-hidden="true" />
            </button>

            <div className={styles.drawerGroup}>
              <div className={styles.drawerGroupHeader}>
                <span className={styles.drawerGroupLabel}>Learning</span>
              </div>
              <div className={styles.drawerNavList}>
                <Link
                  href="/courses"
                  onClick={() => setMenuOpen(false)}
                  className={`${styles.drawerNavItem} ${isActive('/courses') ? styles.drawerNavItemActive : ''}`}
                >
                  <span className={styles.drawerNavIcon}><Compass size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span className={styles.drawerNavTitle}>Courses</span>
                </Link>

                <div className={styles.drawerExpandableGroup}>
                  <div className={styles.drawerExpandableRow}>
                    <Link
                      href="/library"
                      onClick={() => setMenuOpen(false)}
                      className={`${styles.drawerNavItem} ${styles.drawerNavMainItem} ${isActive('/library') ? styles.drawerNavItemActive : ''}`}
                    >
                      <span className={styles.drawerNavIcon}><BookOpen size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                      <span className={styles.drawerNavTitle}>Study Library</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => setLibraryExpanded(!libraryExpanded)}
                      className={styles.drawerSubmenuToggle}
                      aria-label={libraryExpanded ? 'Collapse study resources' : 'Expand study resources'}
                      aria-expanded={libraryExpanded}
                    >
                      <ChevronDown
                        size={15}
                        strokeWidth={1.65}
                        className={`${styles.drawerChevron} ${libraryExpanded ? styles.drawerChevronRotated : ''}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <AnimatePresence initial={false}>
                    {libraryExpanded && (
                      <motion.div
                        key="drawer-library-submenu"
                        className={styles.drawerSubmenuWrap}
                        initial={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        animate={prefersReducedMotion ? { opacity: 1 } : { height: 'auto', opacity: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                        transition={{ duration: prefersReducedMotion ? 0.01 : 0.2, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <div className={styles.drawerSubmenu}>
                          <Link
                            href="/notes"
                            onClick={() => setMenuOpen(false)}
                            className={`${styles.drawerSubItem} ${isActive('/notes') ? styles.drawerSubItemActive : ''}`}
                          >
                            <span className={styles.drawerSubIcon}><FileText size={15} strokeWidth={1.65} aria-hidden="true" /></span>
                            <span className={styles.drawerSubTitle}>Study Notes</span>
                          </Link>
                          <Link
                            href="/papers"
                            onClick={() => setMenuOpen(false)}
                            className={`${styles.drawerSubItem} ${isActive('/papers') ? styles.drawerSubItemActive : ''}`}
                          >
                            <span className={styles.drawerSubIcon}><HelpCircle size={15} strokeWidth={1.65} aria-hidden="true" /></span>
                            <span className={styles.drawerSubTitle}>Question Papers</span>
                          </Link>
                          <Link
                            href="/videos"
                            onClick={() => setMenuOpen(false)}
                            className={`${styles.drawerSubItem} ${isActive('/videos') ? styles.drawerSubItemActive : ''}`}
                          >
                            <span className={styles.drawerSubIcon}><Video size={15} strokeWidth={1.65} aria-hidden="true" /></span>
                            <span className={styles.drawerSubTitle}>Video Lectures</span>
                          </Link>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>

            <div className={styles.drawerDivider} />

            <div className={styles.drawerGroup}>
              <div className={styles.drawerGroupHeader}>
                <span className={styles.drawerGroupLabel}>Campus</span>
              </div>
              <div className={styles.drawerNavList}>
                <Link
                  href="/ai-tutor"
                  onClick={() => setMenuOpen(false)}
                  className={`${styles.drawerNavItem} ${isActive('/ask') || isActive('/ai-tutor') ? styles.drawerNavItemActive : ''}`}
                >
                  <span className={styles.drawerNavIcon}><Bot size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span className={styles.drawerNavTitle}>AI Tutor</span>
                </Link>

                <Link
                  href="/announcements"
                  onClick={() => setMenuOpen(false)}
                  className={`${styles.drawerNavItem} ${isActive('/announcements') ? styles.drawerNavItemActive : ''}`}
                >
                  <span className={styles.drawerNavIcon}><Bell size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span className={styles.drawerNavTitle}>Announcements</span>
                  {hasNewAnnouncement && <span className={styles.drawerDot} aria-hidden="true" />}
                </Link>

                <Link
                  href="/quiz"
                  onClick={() => setMenuOpen(false)}
                  className={`${styles.drawerNavItem} ${isActive('/quiz') ? styles.drawerNavItemActive : ''}`}
                >
                  <span className={styles.drawerNavIcon}><CheckSquare size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span className={styles.drawerNavTitle}>Quiz &amp; Tests</span>
                </Link>

                <Link
                  href="/forum"
                  onClick={() => setMenuOpen(false)}
                  className={`${styles.drawerNavItem} ${isActive('/forum') ? styles.drawerNavItemActive : ''}`}
                >
                  <span className={styles.drawerNavIcon}><MessageSquare size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span className={styles.drawerNavTitle}>Discussion Forum</span>
                </Link>

                <Link
                  href="/favorites"
                  onClick={() => setMenuOpen(false)}
                  className={`${styles.drawerNavItem} ${isActive('/favorites') ? styles.drawerNavItemActive : ''}`}
                >
                  <span className={styles.drawerNavIcon}><Bookmark size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span className={styles.drawerNavTitle}>Saved Favourites</span>
                </Link>

                <Link
                  href="/reviews"
                  onClick={() => setMenuOpen(false)}
                  className={`${styles.drawerNavItem} ${isActive('/reviews') ? styles.drawerNavItemActive : ''}`}
                >
                  <span className={styles.drawerNavIcon}><Star size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span className={styles.drawerNavTitle}>Student Reviews</span>
                </Link>

                <Link
                  href="/premium"
                  onClick={() => setMenuOpen(false)}
                  className={`${styles.drawerNavItem} ${isActive('/premium') ? styles.drawerNavItemActive : ''}`}
                >
                  <span className={styles.drawerNavIcon}><Layers size={16} strokeWidth={1.65} aria-hidden="true" /></span>
                  <span className={styles.drawerNavTitle}>Premium Store</span>
                </Link>
              </div>
            </div>
          </div>

          {/* Region 3: Compact Account Footer */}
          <div className={styles.drawerFooter}>
            {auth.authenticated ? (
              <div className={styles.drawerAccountCard}>
                <div className={styles.drawerAccountHeader}>
                  <div className={styles.drawerAccountAvatar}>
                    {auth.image?.trim() && !avatarError ? (
                      <Image src={auth.image.trim()} alt="" width={34} height={34} className={styles.drawerAccountAvatarImg} />
                    ) : (
                      <UserCircle2 size={22} strokeWidth={1.5} className={styles.avatarPlaceholder} aria-hidden="true" />
                    )}
                  </div>
                  <div className={styles.drawerAccountInfo}>
                    <span className={styles.drawerAccountName}>{auth.name || 'Student'}</span>
                    {auth.email && <span className={styles.drawerAccountEmail}>{auth.email}</span>}
                  </div>
                </div>

                <div className={styles.drawerAccountGrid}>
                  <Link
                    href="/dashboard"
                    onClick={() => setMenuOpen(false)}
                    className={`${styles.drawerAccountBtn} ${isActive('/dashboard') ? styles.drawerAccountBtnActive : ''}`}
                  >
                    <LayoutDashboard size={14} strokeWidth={1.65} aria-hidden="true" />
                    <span>Dashboard</span>
                  </Link>
                  <Link
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                    className={`${styles.drawerAccountBtn} ${isActive('/profile') ? styles.drawerAccountBtnActive : ''}`}
                  >
                    <User size={14} strokeWidth={1.65} aria-hidden="true" />
                    <span>Profile</span>
                  </Link>
                  <Link
                    href="/contact"
                    onClick={() => setMenuOpen(false)}
                    className={`${styles.drawerAccountBtn} ${isActive('/contact') ? styles.drawerAccountBtnActive : ''}`}
                  >
                    <HelpCircle size={14} strokeWidth={1.65} aria-hidden="true" />
                    <span>Support</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className={styles.drawerLogoutBtn}
                  >
                    <LogOut size={14} strokeWidth={1.65} aria-hidden="true" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className={styles.drawerGuestCard}>
                <div className={styles.drawerGuestActions}>
                  <Link
                    href="/login"
                    onClick={() => setMenuOpen(false)}
                    className={styles.drawerGuestLoginBtn}
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMenuOpen(false)}
                    className={styles.drawerGuestRegisterBtn}
                  >
                    Create Account
                  </Link>
                </div>
                <div className={styles.drawerGuestFooter}>
                  <Link
                    href="/contact"
                    onClick={() => setMenuOpen(false)}
                    className={styles.drawerSupportLink}
                  >
                    <HelpCircle size={14} strokeWidth={1.65} aria-hidden="true" />
                    <span>Contact Support</span>
                  </Link>
                  <Link
                    href="/feedback"
                    onClick={() => setMenuOpen(false)}
                    className={styles.drawerSupportLink}
                  >
                    <span>Send Feedback</span>
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>
      <div className={styles.headerSpacer} aria-hidden="true" />
      <UniversalSearchModal isOpen={searchOpen} onClose={closeSearch} />
    </MotionConfig>
  );
}
