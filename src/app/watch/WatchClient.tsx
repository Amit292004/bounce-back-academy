'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Bot,
  CheckCircle2,
  ChevronRight,
  Columns2,
  FileText,
  Gauge,
  HelpCircle,
  Layers,
  ListVideo,
  Lock,
  Maximize,
  Minimize,
  Minus,
  Play,
  Plus,
  RectangleHorizontal,
  Share2,
  Trash2,
  Video as VideoIcon,
} from 'lucide-react';
import PWVideoPlayer, { type PWPlaybackState } from '@/components/video/PWVideoPlayer';
import InteractionButtons from '@/components/InteractionButtons';
import ThemeToggle from '@/components/ThemeToggle';
import { getViewLink } from '@/lib/utils';
import {
  getVideoBookmarks,
  saveVideoBookmarks,
  recordStudyAction,
  saveLastActivity,
  type VideoBookmarkItem,
} from '@/lib/studyProgress';
import styles from './page.module.css';

export interface WatchVideoData {
  id?: string;
  title: string;
  subtitle: string;
  youtubeUrl?: string;
  directSrc?: string;
  pdfUrl?: string | null;
  category?: string;
  subjectName?: string | null;
  chapterId?: string | null;
  chapterName?: string | null;
  lectureNumber?: number;
  description?: string | null;
  likesCount?: number;
  sharesCount?: number;
  favoritesCount?: number;
  isLiked?: boolean;
  isFavorited?: boolean;
  premiumId?: string;
  contentId?: string;
  isCompleted?: boolean;
}

export interface WatchPlaylistItem {
  id: string;
  title: string;
  href: string;
  youtubeUrl: string;
  lectureNumber: number;
  subtitle?: string;
  isCompleted?: boolean;
}

export interface WatchRelatedResource {
  id: string;
  kind: 'NOTE' | 'PAPER' | 'QUIZ';
  title: string;
  subtitle: string;
  href: string;
}

export interface WatchClientProps {
  mode: 'video' | 'premium' | 'direct' | 'empty' | 'locked';
  video: WatchVideoData | null;
  playlist: WatchPlaylistItem[];
  playlistHeading: string;
  playlistSub: string;
  relatedResources?: WatchRelatedResource[];
  isAuthenticated: boolean;
  backHref: string;
  backLabel: string;
  currentHref: string;
  lockedCourseTitle?: string;
}

const SPEED_PRESETS = [0.75, 1, 1.25, 1.5, 2];
const SPEED_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

function getYoutubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?/\s]{11})/
  );
  return match ? match[1] : null;
}

function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  }
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

export default function WatchClient({
  mode,
  video,
  playlist,
  playlistHeading,
  playlistSub,
  relatedResources = [],
  isAuthenticated,
  backHref,
  backLabel,
  currentHref,
  lockedCourseTitle,
}: WatchClientProps) {
  const router = useRouter();
  const [theaterMode, setTheaterMode] = useState(false);
  const [activeTab, setActiveTab] = useState<'queue' | 'bookmarks' | 'resources'>(
    playlist.length > 1 ? 'queue' : relatedResources.length > 0 ? 'resources' : 'bookmarks'
  );
  const [isCompleted, setIsCompleted] = useState(Boolean(video?.isCompleted));
  const [completing, setCompleting] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);
  const [localCompletedMap, setLocalCompletedMap] = useState<Record<string, boolean>>({});
  const [bookmarks, setBookmarks] = useState<VideoBookmarkItem[]>([]);
  const [bookmarkNote, setBookmarkNote] = useState('');
  const [playbackState, setPlaybackState] = useState<PWPlaybackState>({
    currentTime: 0,
    duration: 0,
    playbackRate: 1,
    isPlaying: false,
    isFullscreen: false,
  });
  const [seekRequest, setSeekRequest] = useState<{ time: number; seq: number } | null>(null);
  const [rateRequest, setRateRequest] = useState<{ rate: number; seq: number } | null>(null);
  const [shortcutsSeq, setShortcutsSeq] = useState(0);
  const [fullscreenSeq, setFullscreenSeq] = useState(0);

  const seqRef = useRef(0);
  const trackedKeyRef = useRef<string>('');
  const bookmarkInputRef = useRef<HTMLInputElement>(null);

  const videoStorageKey = useMemo(() => {
    if (!video) return 'lecture';
    if (video.contentId || video.id) return video.contentId || video.id || 'lecture';
    return (video.youtubeUrl || video.directSrc || video.title)
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(-40) || 'lecture';
  }, [video]);

  // Load local class completion map & video bookmarks after mount
  useEffect(() => {
    if (!video) return;
    let active = true;
    const category = video.category;
    const videoId = video.id;

    Promise.resolve().then(() => {
      if (!active) return;
      try {
        setBookmarks(getVideoBookmarks(videoStorageKey));
        if (mode === 'video' && category && videoId) {
          const saved = localStorage.getItem(`completed_${category}`);
          if (saved) {
            const parsed = JSON.parse(saved) as Record<string, boolean>;
            setLocalCompletedMap(parsed);
            setIsCompleted(Boolean(parsed[videoId]));
          }
        }
      } catch {
        // ignore storage errors
      }
    });

    return () => {
      active = false;
    };
  }, [mode, video, videoStorageKey]);

  // Record study activity & last watched item once per video load
  useEffect(() => {
    if (!video || (mode !== 'video' && mode !== 'premium' && mode !== 'direct')) return;
    const trackKey = video.contentId || video.id || video.youtubeUrl || video.directSrc || video.title;
    if (!trackKey || trackedKeyRef.current === trackKey) return;
    trackedKeyRef.current = trackKey;

    recordStudyAction(20);
    saveLastActivity({
      type: 'VIDEO',
      id: video.contentId || video.id || trackKey,
      title: video.title,
      subtitle: video.subtitle,
      href: currentHref,
      className: video.category,
      subject: video.subjectName || undefined,
    });
  }, [mode, video, currentHref]);

  // Page-level keyboard shortcuts (T for Theater, B to focus Bookmark input)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName || '';
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || target?.isContentEditable) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 't') {
        e.preventDefault();
        setTheaterMode((prev) => !prev);
      } else if (key === 'b') {
        e.preventDefault();
        setActiveTab('bookmarks');
        setTimeout(() => bookmarkInputRef.current?.focus(), 20);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const videoPdfUrl = video?.pdfUrl;
  const videoTitle = video?.title;
  const notesViewerHref = useMemo(() => {
    if (!videoPdfUrl || videoPdfUrl === '#') return null;
    const base = getViewLink(videoPdfUrl);
    if (base.startsWith('/view')) {
      return `${base}&title=${encodeURIComponent(`${videoTitle || 'Lecture'} - Notes`)}`;
    }
    return base;
  }, [videoPdfUrl, videoTitle]);

  const askDoubtHref = useMemo(() => {
    if (!video) return '/ai-tutor';
    const timeContext =
      playbackState.currentTime > 0 ? ` at ${formatClock(playbackState.currentTime)}` : '';
    const q = encodeURIComponent(
      `Explain the concept from lecture "${video.title}"${video.subtitle ? ` (${video.subtitle})` : ''}${timeContext}: `
    );
    return `/ai-tutor?doubt=${q}`;
  }, [video, playbackState.currentTime]);

  const activeItemId = video?.contentId || video?.id || '';
  const activePlaylistIdx = playlist.findIndex((p) => p.id === activeItemId);
  const nextVideo =
    activePlaylistIdx >= 0 && activePlaylistIdx < playlist.length - 1
      ? playlist[activePlaylistIdx + 1]
      : null;

  const totalResourceCount = relatedResources.length + (notesViewerHref ? 1 : 0);

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(backHref);
    }
  };

  const handlePlaybackStateChange = useCallback((next: PWPlaybackState) => {
    setPlaybackState(next);
  }, []);

  const triggerSpeedChange = useCallback((rate: number) => {
    const clamped = Math.max(0.25, Math.min(3, rate));
    seqRef.current += 1;
    setRateRequest({ rate: clamped, seq: seqRef.current });
  }, []);

  const stepSpeed = useCallback(
    (dir: -1 | 1) => {
      const idx = SPEED_STEPS.findIndex((r) => Math.abs(r - playbackState.playbackRate) < 0.05);
      if (idx !== -1) {
        const nextIdx = Math.max(0, Math.min(SPEED_STEPS.length - 1, idx + dir));
        triggerSpeedChange(SPEED_STEPS[nextIdx]);
      } else {
        triggerSpeedChange(playbackState.playbackRate + dir * 0.25);
      }
    },
    [playbackState.playbackRate, triggerSpeedChange]
  );

  const triggerSeek = useCallback((timeInSeconds: number) => {
    seqRef.current += 1;
    setSeekRequest({ time: Math.max(0, Math.floor(timeInSeconds)), seq: seqRef.current });
  }, []);

  const handleAddBookmark = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const ts = Math.max(0, Math.floor(playbackState.currentTime));
    const label =
      bookmarkNote.trim() ||
      (ts > 0 ? `Key moment @ ${formatClock(ts)}` : `${video?.title || 'Lecture'} takeaway`);
    const entry: VideoBookmarkItem = {
      id: `bm_${Date.now()}`,
      timestamp: ts,
      label,
      createdAt: new Date().toISOString(),
    };
    const next = [entry, ...bookmarks];
    setBookmarks(next);
    saveVideoBookmarks(videoStorageKey, next);
    setBookmarkNote('');
    recordStudyAction(10);
  };

  const handleDeleteBookmark = (bmId: string) => {
    const next = bookmarks.filter((b) => b.id !== bmId);
    setBookmarks(next);
    saveVideoBookmarks(videoStorageKey, next);
  };

  const handleQuickBookmark = () => {
    setActiveTab('bookmarks');
    setTimeout(() => bookmarkInputRef.current?.focus(), 20);
  };

  const handleToggleComplete = async () => {
    if (!video || completing) return;

    if (mode === 'premium' && video.premiumId && video.contentId) {
      setCompleting(true);
      const nextState = !isCompleted;
      setIsCompleted(nextState);
      try {
        const res = await fetch(`/api/premium/${video.premiumId}/complete`, {
          method: nextState ? 'POST' : 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contentId: video.contentId }),
        });
        if (!res.ok) {
          setIsCompleted(!nextState);
        } else if (nextState) {
          recordStudyAction(20);
        }
      } catch {
        setIsCompleted(!nextState);
      } finally {
        setCompleting(false);
      }
      return;
    }

    if (mode === 'video' && video.category && video.id) {
      const nextState = !isCompleted;
      const updated = { ...localCompletedMap, [video.id]: nextState };
      setIsCompleted(nextState);
      setLocalCompletedMap(updated);
      if (nextState) recordStudyAction(20);
      try {
        localStorage.setItem(`completed_${video.category}`, JSON.stringify(updated));
      } catch {
        // ignore
      }
    }
  };

  const handleShareDirect = async () => {
    try {
      const shareUrl = window.location.href;
      if (navigator.share) {
        await navigator.share({
          title: video?.title || 'Bounce Back Academy Lecture',
          text: `Watch "${video?.title || 'this lecture'}" on Bounce Back Academy`,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2000);
      }
    } catch {
      // cancelled share
    }
  };

  if (mode === 'locked') {
    return (
      <div className={styles.stateShell}>
        <div className={styles.stateIconBox}>
          <Lock size={24} strokeWidth={1.75} />
        </div>
        <h1 className={styles.stateTitle}>Course Enrollment Required</h1>
        <p className={styles.stateDesc}>
          {lockedCourseTitle
            ? `"${lockedCourseTitle}" is a premium course lecture. Enroll or sign in with an enrolled account to watch it.`
            : 'Please sign in or unlock this course to watch its video lectures.'}
        </p>
        <div className={styles.stateActions}>
          <Link href={backHref} className="btn-primary">
            <ArrowLeft size={14} /> {backLabel}
          </Link>
          <Link href="/login" className="btn-secondary">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  if (mode === 'empty' || !video) {
    return (
      <div className={styles.stateShell}>
        <div className={styles.stateIconBox}>
          <VideoIcon size={24} strokeWidth={1.75} />
        </div>
        <h1 className={styles.stateTitle}>Video Not Found</h1>
        <p className={styles.stateDesc}>
          No playable lecture was specified or this video is no longer available. Choose a lesson from the video lectures library.
        </p>
        <div className={styles.stateActions}>
          <button type="button" onClick={handleBack} className="btn-secondary">
            <ArrowLeft size={14} /> Go Back
          </button>
          <Link href="/videos" className="btn-primary">
            Browse Video Lectures
          </Link>
        </div>
      </div>
    );
  }

  const hasValidMedia = Boolean(getYoutubeId(video.youtubeUrl) || video.directSrc);
  const currentSpeed = playbackState.playbackRate || 1;
  const formattedSpeed = currentSpeed === 1 ? '1.0x' : `${currentSpeed}x`;

  return (
    <div className={styles.pageShell}>
      <div className={styles.accentStripe} />

      {/* ── Full-Width Studio Header ── */}
      <header className={styles.topHeader}>
        <div className={styles.headerLeft}>
          <button
            type="button"
            onClick={handleBack}
            className={styles.backBtn}
            aria-label="Go back"
            title="Go back"
          >
            <ArrowLeft size={16} strokeWidth={1.75} />
          </button>

          <div className={styles.headerMeta}>
            <div className={styles.headerBreadcrumbs}>
              {video.category && <span className={styles.headerContextTag}>{video.category}</span>}
              {video.subjectName && <span className={styles.headerSubjectTag}>{video.subjectName}</span>}
              {!video.category && !video.subjectName && (
                <span className={styles.headerContextTag}>{video.subtitle || 'Video Lecture'}</span>
              )}
            </div>
            <p className={styles.headerTitle} title={video.title}>
              {video.title}
            </p>
          </div>
        </div>

        <div className={styles.headerRight}>
          <button
            type="button"
            onClick={() => setTheaterMode((prev) => !prev)}
            className={`${styles.headerBtn} ${styles.theaterToggleBtn} ${theaterMode ? styles.headerBtnActive : ''}`}
            title={theaterMode ? 'Switch to split studio view (T)' : 'Switch to full-bleed theater mode (T)'}
            aria-pressed={theaterMode}
          >
            {theaterMode ? <Columns2 size={14} strokeWidth={1.75} /> : <RectangleHorizontal size={14} strokeWidth={1.75} />}
            <span>{theaterMode ? 'Split View' : 'Theater'}</span>
          </button>

          {notesViewerHref && (
            notesViewerHref.startsWith('/view') ? (
              <Link href={notesViewerHref} className={styles.headerBtn} title="Open Lecture Notes in PDF Viewer">
                <FileText size={14} strokeWidth={1.75} />
                <span className={styles.hideMobileText}>Notes PDF</span>
              </Link>
            ) : (
              <a
                href={notesViewerHref}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.headerBtn}
                title="Open Lecture Notes PDF"
              >
                <FileText size={14} strokeWidth={1.75} />
                <span className={styles.hideMobileText}>Notes PDF</span>
              </a>
            )
          )}

          <Link href={backHref} className={styles.headerBtn}>
            <ListVideo size={14} strokeWidth={1.75} />
            <span className={styles.hideMobileText}>{backLabel}</span>
          </Link>

          <ThemeToggle variant="monochrome" />
        </div>
      </header>

      {/* ── Full-Width CSS Grid Studio Workspace (keeps player mounted across Theater toggles) ── */}
      <div className={`${styles.workspace} ${theaterMode ? styles.workspaceTheater : ''}`}>
        <div className={styles.playerSlot}>
          <div className={`${styles.playerStage} ${theaterMode ? styles.playerStageTheater : ''}`}>
            {hasValidMedia ? (
              <PWVideoPlayer
                video={{
                  id: video.contentId || video.id,
                  title: video.title,
                  youtubeLink: video.youtubeUrl,
                  pdfUrl: video.pdfUrl,
                  lectureNumber: video.lectureNumber,
                }}
                src={video.directSrc}
                youtubeUrl={video.youtubeUrl}
                title={video.title}
                subtitle={video.subtitle}
                pdfNotesUrl={video.pdfUrl}
                autoPlay={true}
                hideHeaderMeta={true}
                studioMode={true}
                seekRequest={seekRequest}
                rateRequest={rateRequest}
                shortcutsTriggerSeq={shortcutsSeq}
                fullscreenTriggerSeq={fullscreenSeq}
                onPlaybackStateChange={handlePlaybackStateChange}
              />
            ) : (
              <div className={styles.playerFallback}>
                <VideoIcon size={34} strokeWidth={1.5} />
                <p className={styles.fallbackText}>Video source is unavailable or formatted unsupportedly.</p>
                {video.youtubeUrl && (
                  <a
                    href={video.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.actionBtn}
                  >
                    Open Source Link
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        <section className={styles.primaryDetailsColumn}>

          {/* ── Player Studio Control Strip ── */}
          {hasValidMedia && (
            <div className={styles.studioDock} role="toolbar" aria-label="Player studio controls">
              <div className={styles.dockLeft}>
                <span className={styles.dockTimeChip}>
                  <Play size={12} strokeWidth={2} />
                  <span className="tabular-nums">
                    {playbackState.duration > 0
                      ? `${formatClock(playbackState.currentTime)} / ${formatClock(playbackState.duration)}`
                      : playbackState.currentTime > 0
                      ? formatClock(playbackState.currentTime)
                      : 'Player Ready'}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={handleQuickBookmark}
                  className={styles.dockBtn}
                  title="Bookmark current moment (B)"
                >
                  <Bookmark size={13} strokeWidth={1.75} />
                  <span>
                    {playbackState.currentTime > 0
                      ? `Save Note @ ${formatClock(playbackState.currentTime)}`
                      : 'Save Note'}
                  </span>
                </button>
              </div>

              <div className={styles.dockRight}>
                <div className={styles.speedControlGroup} aria-label="Playback speed">
                  <Gauge size={13} strokeWidth={1.75} className={styles.speedIcon} />
                  <button
                    type="button"
                    onClick={() => stepSpeed(-1)}
                    className={styles.speedStepBtn}
                    title="Decrease playback speed ([)"
                    aria-label="Decrease playback speed"
                  >
                    <Minus size={12} strokeWidth={2} />
                  </button>
                  <span className={`${styles.speedReadout} tabular-nums`}>{formattedSpeed}</span>
                  <button
                    type="button"
                    onClick={() => stepSpeed(1)}
                    className={styles.speedStepBtn}
                    title="Increase playback speed (])"
                    aria-label="Increase playback speed"
                  >
                    <Plus size={12} strokeWidth={2} />
                  </button>

                  <div className={styles.speedPresets}>
                    {SPEED_PRESETS.map((rate) => {
                      const active = Math.abs(currentSpeed - rate) < 0.05;
                      return (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => triggerSpeedChange(rate)}
                          className={`${styles.speedPresetChip} ${active ? styles.speedPresetActive : ''}`}
                        >
                          {rate === 1 ? '1x' : `${rate}x`}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShortcutsSeq((s) => s + 1)}
                  className={styles.dockIconBtn}
                  title="Keyboard shortcuts (?)"
                  aria-label="Keyboard shortcuts"
                >
                  <HelpCircle size={15} strokeWidth={1.75} />
                </button>

                <button
                  type="button"
                  onClick={() => setFullscreenSeq((s) => s + 1)}
                  className={styles.dockIconBtn}
                  title="Toggle fullscreen (F)"
                  aria-label="Toggle fullscreen"
                >
                  {playbackState.isFullscreen ? (
                    <Minimize size={15} strokeWidth={1.75} />
                  ) : (
                    <Maximize size={15} strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>
          )}

          {/* ── Lecture Info, Engagement & Study Actions Card ── */}
          <div className={styles.infoPanel}>
            <div className={styles.infoHeaderRow}>
              <div className={styles.infoTitleBlock}>
                <div className={styles.badgesRow}>
                  {video.category && <span className={styles.badge}>{video.category}</span>}
                  {video.subjectName && (
                    <span className={`${styles.badge} ${styles.badgeAccent}`}>{video.subjectName}</span>
                  )}
                  {video.chapterName && <span className={styles.badge}>{video.chapterName}</span>}
                  {typeof video.lectureNumber === 'number' && video.lectureNumber > 0 && (
                    <span className={styles.badge}>
                      <Layers size={11} strokeWidth={1.75} /> Lecture {video.lectureNumber}
                    </span>
                  )}
                </div>

                <h1 className={styles.videoHeading}>{video.title}</h1>
              </div>

              {nextVideo && (
                <Link href={nextVideo.href} className={styles.nextLectureBtn}>
                  <span>Next Lecture</span>
                  <ChevronRight size={14} strokeWidth={2} />
                </Link>
              )}
            </div>

            {video.description && (
              <p className={styles.videoDescription}>{video.description}</p>
            )}

            <div className={styles.actionsStrip}>
              {mode === 'video' && video.id ? (
                <div className={styles.interactionsWrap}>
                  <InteractionButtons
                    targetId={video.id}
                    targetType="VIDEO"
                    initialLikes={video.likesCount || 0}
                    initialShares={video.sharesCount || 0}
                    initialFavorites={video.favoritesCount || 0}
                    isLiked={video.isLiked}
                    isFavorited={video.isFavorited}
                    isAuthenticated={isAuthenticated}
                  />
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleShareDirect}
                  className={styles.actionBtn}
                >
                  <Share2 size={14} strokeWidth={1.75} />
                  <span>{shareCopied ? 'Link Copied' : 'Share'}</span>
                </button>
              )}

              <div className={styles.quickActions}>
                {(mode === 'premium' || (mode === 'video' && video.category && video.id)) && (
                  <button
                    type="button"
                    onClick={handleToggleComplete}
                    disabled={completing}
                    className={`${styles.actionBtn} ${isCompleted ? styles.actionBtnDone : ''}`}
                  >
                    <CheckCircle2 size={15} strokeWidth={1.75} />
                    <span>{isCompleted ? 'Completed' : 'Mark Complete'}</span>
                  </button>
                )}

                {notesViewerHref && (
                  notesViewerHref.startsWith('/view') ? (
                    <Link href={notesViewerHref} className={styles.actionBtn}>
                      <FileText size={15} strokeWidth={1.75} />
                      <span>Open Lecture Notes</span>
                    </Link>
                  ) : (
                    <a
                      href={notesViewerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.actionBtn}
                    >
                      <FileText size={15} strokeWidth={1.75} />
                      <span>Open Lecture Notes</span>
                    </a>
                  )
                )}

                <Link href={askDoubtHref} className={`${styles.actionBtn} ${styles.actionBtnAccent}`}>
                  <Bot size={15} strokeWidth={1.75} />
                  <span>Ask AI Doubt</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── Right Study Workspace Rail (Playlist, Bookmarks, Resources) ── */}
        <aside className={styles.studyRail} aria-label="Study workspace">
          <div className={styles.railTabs} role="tablist" aria-label="Study panels">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'queue'}
              onClick={() => setActiveTab('queue')}
              className={`${styles.railTab} ${activeTab === 'queue' ? styles.railTabActive : ''}`}
            >
              <ListVideo size={14} strokeWidth={1.75} />
              <span>Up Next</span>
              {playlist.length > 0 && (
                <span className={`${styles.railTabCount} tabular-nums`}>{playlist.length}</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'bookmarks'}
              onClick={() => setActiveTab('bookmarks')}
              className={`${styles.railTab} ${activeTab === 'bookmarks' ? styles.railTabActive : ''}`}
            >
              <Bookmark size={14} strokeWidth={1.75} />
              <span>Notes</span>
              {bookmarks.length > 0 && (
                <span className={`${styles.railTabCount} tabular-nums`}>{bookmarks.length}</span>
              )}
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'resources'}
              onClick={() => setActiveTab('resources')}
              className={`${styles.railTab} ${activeTab === 'resources' ? styles.railTabActive : ''}`}
            >
              <BookOpen size={14} strokeWidth={1.75} />
              <span>Materials</span>
              {totalResourceCount > 0 && (
                <span className={`${styles.railTabCount} tabular-nums`}>{totalResourceCount}</span>
              )}
            </button>
          </div>

          {/* Tab 1: Up Next Queue */}
          {activeTab === 'queue' && (
            <div className={styles.railPanel} role="tabpanel">
              <div className={styles.railPanelHeader}>
                <div className={styles.railHeadingWrap}>
                  <h2 className={styles.railTitle}>{playlistHeading}</h2>
                  {playlistSub && <p className={styles.railSub}>{playlistSub}</p>}
                </div>
                {playlist.length > 0 && (
                  <span className={`${styles.railCountPill} tabular-nums`}>
                    {activePlaylistIdx >= 0 ? `${activePlaylistIdx + 1} / ${playlist.length}` : playlist.length}
                  </span>
                )}
              </div>

              <div className={styles.playlistList}>
                {playlist.length > 0 ? (
                  playlist.map((item, idx) => {
                    const isActive = item.id === activeItemId;
                    const ytId = getYoutubeId(item.youtubeUrl);
                    const thumbUrl = ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : null;
                    const done =
                      mode === 'video' ? Boolean(localCompletedMap[item.id]) : Boolean(item.isCompleted);

                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        className={`${styles.playlistItem} ${isActive ? styles.playlistItemActive : ''}`}
                        aria-current={isActive ? 'page' : undefined}
                      >
                        <div className={styles.playlistThumbWrap}>
                          {thumbUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumbUrl}
                              alt={item.title}
                              className={styles.playlistThumb}
                              loading="lazy"
                            />
                          ) : (
                            <div className={styles.playlistThumbFallback}>
                              <Play size={16} fill="currentColor" />
                            </div>
                          )}
                          {isActive && <span className={styles.nowPlayingChip}>Playing</span>}
                        </div>

                        <div className={styles.playlistItemBody}>
                          <span className={styles.playlistItemMeta}>
                            <span>
                              {item.lectureNumber > 0 ? `Lecture ${item.lectureNumber}` : `Lesson ${idx + 1}`}
                            </span>
                            {item.subtitle && <span className={styles.playlistItemSubMeta}>{item.subtitle}</span>}
                            {done && <CheckCircle2 size={12} style={{ color: 'var(--success)' }} />}
                          </span>
                          <p className={styles.playlistItemTitle}>{item.title}</p>
                        </div>
                      </Link>
                    );
                  })
                ) : (
                  <div className={styles.railEmptyBox}>
                    <p className={styles.railEmptyTitle}>Standalone Lecture</p>
                    <p className={styles.railEmptyDesc}>
                      Save timestamped revision notes in the Notes tab or explore more lessons in the library.
                    </p>
                    <div className={styles.railEmptyActions}>
                      <Link href={backHref} className={styles.actionBtn}>
                        <ListVideo size={14} strokeWidth={1.75} />
                        <span>{backLabel}</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleQuickBookmark}
                        className={`${styles.actionBtn} ${styles.actionBtnAccent}`}
                      >
                        <Bookmark size={14} strokeWidth={1.75} />
                        <span>Open Notes</span>
                      </button>
                    </div>
                  </div>
                )}

                {playlist.length === 1 && (
                  <div className={styles.queueNoticeCard}>
                    <p className={styles.queueNoticeText}>
                      This is currently the only lecture in this chapter. Browse the full library or capture notes while watching.
                    </p>
                    <Link href={backHref} className={styles.queueNoticeLink}>
                      Browse {backLabel}
                      <ChevronRight size={13} />
                    </Link>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Timestamped Lecture Bookmarks & Quick Notes */}
          {activeTab === 'bookmarks' && (
            <div className={styles.railPanel} role="tabpanel">
              <div className={styles.railPanelHeader}>
                <div className={styles.railHeadingWrap}>
                  <h2 className={styles.railTitle}>Lecture Bookmarks</h2>
                  <p className={styles.railSub}>Save key formulas & revision timestamps</p>
                </div>
                {playbackState.currentTime > 0 && (
                  <span className={`${styles.railCountPill} tabular-nums`}>
                    @ {formatClock(playbackState.currentTime)}
                  </span>
                )}
              </div>

              <form onSubmit={handleAddBookmark} className={styles.bookmarkForm}>
                <input
                  ref={bookmarkInputRef}
                  type="text"
                  value={bookmarkNote}
                  onChange={(e) => setBookmarkNote(e.target.value)}
                  placeholder={
                    playbackState.currentTime > 0
                      ? `Save note @ ${formatClock(playbackState.currentTime)}...`
                      : 'Write a key takeaway or formula...'
                  }
                  className={styles.bookmarkInput}
                />
                <button type="submit" className={styles.bookmarkSaveBtn}>
                  Save
                </button>
              </form>

              <div className={styles.bookmarkList}>
                {bookmarks.length === 0 ? (
                  <div className={styles.railEmptyBox}>
                    <p className={styles.railEmptyTitle}>No saved notes yet</p>
                    <p className={styles.railEmptyDesc}>
                      Save key timestamps or concepts as you watch so you can jump straight back during exam revision.
                    </p>
                  </div>
                ) : (
                  bookmarks.map((bm) => (
                    <div key={bm.id} className={styles.bookmarkItem}>
                      <button
                        type="button"
                        onClick={() => triggerSeek(bm.timestamp)}
                        className={`${styles.bookmarkTimeBtn} tabular-nums`}
                        title={`Jump to ${formatClock(bm.timestamp)}`}
                      >
                        {formatClock(bm.timestamp)}
                      </button>
                      <button
                        type="button"
                        onClick={() => triggerSeek(bm.timestamp)}
                        className={styles.bookmarkLabelBtn}
                      >
                        {bm.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBookmark(bm.id)}
                        className={styles.bookmarkDeleteBtn}
                        aria-label="Delete bookmark"
                        title="Delete note"
                      >
                        <Trash2 size={14} strokeWidth={1.75} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Related Study Materials & Quick Practice */}
          {activeTab === 'resources' && (
            <div className={styles.railPanel} role="tabpanel">
              <div className={styles.railPanelHeader}>
                <div className={styles.railHeadingWrap}>
                  <h2 className={styles.railTitle}>Study Materials</h2>
                  <p className={styles.railSub}>Notes, question papers & quizzes for this topic</p>
                </div>
              </div>

              <div className={styles.resourceList}>
                {notesViewerHref && (
                  notesViewerHref.startsWith('/view') ? (
                    <Link href={notesViewerHref} className={`${styles.resourceCard} ${styles.resourceCardPrimary}`}>
                      <div className={styles.resourceIconBox}>
                        <FileText size={16} strokeWidth={1.75} />
                      </div>
                      <div className={styles.resourceBody}>
                        <span className={styles.resourceKind}>Attached Lecture PDF</span>
                        <p className={styles.resourceTitle}>{video.title} — Class Notes</p>
                      </div>
                      <ChevronRight size={15} className={styles.resourceArrow} />
                    </Link>
                  ) : (
                    <a
                      href={notesViewerHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`${styles.resourceCard} ${styles.resourceCardPrimary}`}
                    >
                      <div className={styles.resourceIconBox}>
                        <FileText size={16} strokeWidth={1.75} />
                      </div>
                      <div className={styles.resourceBody}>
                        <span className={styles.resourceKind}>Attached Lecture PDF</span>
                        <p className={styles.resourceTitle}>{video.title} — Class Notes</p>
                      </div>
                      <ChevronRight size={15} className={styles.resourceArrow} />
                    </a>
                  )
                )}

                {relatedResources.map((res) => (
                  <Link key={res.id} href={res.href} className={styles.resourceCard}>
                    <div className={styles.resourceIconBox}>
                      {res.kind === 'QUIZ' ? (
                        <Layers size={16} strokeWidth={1.75} />
                      ) : (
                        <FileText size={16} strokeWidth={1.75} />
                      )}
                    </div>
                    <div className={styles.resourceBody}>
                      <span className={styles.resourceKind}>
                        {res.kind === 'NOTE' ? 'Study Note' : res.kind === 'PAPER' ? 'Question Paper' : 'Practice Quiz'}
                        {' · '}
                        {res.subtitle}
                      </span>
                      <p className={styles.resourceTitle}>{res.title}</p>
                    </div>
                    <ChevronRight size={15} className={styles.resourceArrow} />
                  </Link>
                ))}

                {totalResourceCount === 0 && (
                  <div className={styles.railEmptyBox}>
                    <p className={styles.railEmptyTitle}>Explore Chapter Companions</p>
                    <p className={styles.railEmptyDesc}>
                      No PDFs or quizzes are linked directly to this lecture yet. Jump into the library or ask the AI Tutor.
                    </p>
                  </div>
                )}

                <div className={styles.companionLinks}>
                  <Link
                    href={video.category ? `/notes?class=${encodeURIComponent(video.category)}` : '/notes'}
                    className={styles.companionLinkBtn}
                  >
                    <BookOpen size={14} strokeWidth={1.75} />
                    <span>Browse Notes</span>
                  </Link>
                  <Link
                    href={video.category ? `/papers?class=${encodeURIComponent(video.category)}` : '/papers'}
                    className={styles.companionLinkBtn}
                  >
                    <FileText size={14} strokeWidth={1.75} />
                    <span>Past Papers</span>
                  </Link>
                  <Link
                    href={video.category ? `/quiz?class=${encodeURIComponent(video.category)}` : '/quiz'}
                    className={styles.companionLinkBtn}
                  >
                    <Layers size={14} strokeWidth={1.75} />
                    <span>Practice Quiz</span>
                  </Link>
                  <Link href={askDoubtHref} className={styles.companionLinkBtn}>
                    <Bot size={14} strokeWidth={1.75} />
                    <span>AI Tutor</span>
                  </Link>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
