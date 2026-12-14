"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import premiumStyles from "./page.module.css";
import {
  FileText,
  BookOpen,
  Video as VideoIcon,
  CheckCircle2,
  Play,
  ChevronRight,
  ChevronLeft,
  LayoutGrid,
  Heart,
  Trophy,
  X,
  Download,
  Bell,
  Lock,
  Sparkles,
  Package,
  Search,
  ExternalLink,
  Calendar,
  Layers,
  CheckCheck,
  Clock,
  GraduationCap,
  AlertCircle,
  MessageSquare,
} from "lucide-react";
import { FaArrowLeft, FaShieldAlt, FaCreditCard, FaMobileAlt, FaTimes } from "react-icons/fa";
import { getDriveImageUrl } from "@/lib/driveImage";
import { getDownloadLink, handleDownload, getWatchLink, getViewLink, calculateDiscountPercent } from "@/lib/utils";
import AddToCartButton from "@/components/cart/AddToCartButton";
import { useCart } from "@/context/CartContext";
import { launchCashfreeCheckout } from "@/lib/cashfreeClient";
import { SubjectCard, SafeImage } from "@/components/shared";
import { EmptyState, Button } from "@/components/ui";
import { logger } from "@/lib/logger";

// ─── Interfaces ───────────────────────────────────────────────────────────────

interface Chapter {
  id: string;
  name: string;
  number: number;
}

interface Note {
  id: string;
  title: string;
  viewUrl: string;
  downloadFile: string;
  chapterId: string | null;
}

interface QuestionPaper {
  id: string;
  title: string;
  viewUrl: string;
  downloadFile: string;
  chapterId: string | null;
}

interface VideoType {
  id: string;
  title: string;
  youtubeLink: string;
  pdfUrl: string | null;
  chapterId: string | null;
  lectureNumber: number;
}

interface QuizItem {
  id: string;
  title: string;
  testUrl: string;
  pdfUrl: string;
  chapterId: string | null;
}

interface Subject {
  id: string;
  name: string;
  chapters: Chapter[];
  notes: Note[];
  papers: QuestionPaper[];
  videos: VideoType[];
  quizzes: QuizItem[];
}

interface NoticeItem {
  id: string;
  title: string;
  content: string;
  tag?: string;
  createdAt: string;
}

interface ApiSubject {
  id: string;
  name: string;
  order?: number;
}

interface ApiModule {
  id: string;
  title: string;
  order?: number;
  subjectId?: string | null;
}

interface ApiContent {
  id: string;
  title: string;
  contentType: string;
  description?: string | null;
  viewUrl?: string | null;
  downloadUrl?: string | null;
  youtubeLink?: string | null;
  sortOrder?: number;
  moduleId?: string | null;
}

interface PremiumApiItem {
  id: string;
  title: string;
  description: string;
  type: string;
  price: number;
  originalPrice?: number | null;
  imageUrl?: string | null;
  features?: string | null;
  resourceId?: string | null;
  className?: string | null;
  isUnlocked: boolean;
  completedContentIds?: string[];
  subjects?: ApiSubject[];
  modules?: ApiModule[];
  contents?: ApiContent[];
  notices?: NoticeItem[];
}

interface RecentCourseActivity {
  id: string;
  title: string;
  kind: "VIDEO" | "NOTE" | "DPP" | "TEST";
  chapterId: string | null;
  subjectId: string | null;
  youtubeLink?: string;
  viewUrl?: string;
  downloadUrl?: string;
}

type SubTabKey = "lectures" | "notes" | "dpps" | "quizzes";
type WorkspaceTabKey = "classroom" | "description" | "notices";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatCourseType(type?: string | null): string {
  if (!type) return "Online Batch";
  const upper = type.toUpperCase();
  if (upper === "COURSE") return "Full Course";
  if (upper === "NOTE") return "Study Notes";
  if (upper === "PYQ") return "Solved PYQs";
  if (upper === "LECTURE") return "Video Lecture";
  return type;
}

function getLinkedResourceUrl(item: Pick<PremiumApiItem, "resourceId" | "type"> | null | undefined): string | null {
  if (!item?.resourceId) return null;
  const type = String(item.type || "").toUpperCase();
  if (type === "NOTE") return `/notes?id=${encodeURIComponent(item.resourceId)}`;
  if (type === "PYQ") return `/papers?id=${encodeURIComponent(item.resourceId)}`;
  if (type === "LECTURE") return `/videos?id=${encodeURIComponent(item.resourceId)}`;
  if (type === "COURSE") return `/class/${encodeURIComponent(item.resourceId)}`;
  return null;
}

function getYoutubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([^&#?]{11})/);
  return match ? match[1] : null;
}

function getEmbedLink(url: string): string {
  if (url.includes("drive.google.com/file/d/")) {
    return url.replace(/\/view(\?usp=sharing)?$/, "/preview");
  }
  return url;
}

function pickFirstAvailableSubTab(counts: {
  videos: number;
  notes: number;
  dpps: number;
  quizzes: number;
}): SubTabKey {
  if (counts.videos > 0) return "lectures";
  if (counts.notes > 0) return "notes";
  if (counts.dpps > 0) return "dpps";
  if (counts.quizzes > 0) return "quizzes";
  return "lectures";
}

function mapNoticeTagStyle(tag: string): string {
  const upper = tag.toUpperCase();
  if (upper === "IMPORTANT") return premiumStyles.noticeTagImportant;
  if (upper === "EXAM") return premiumStyles.noticeTagExam;
  if (upper === "SCHEDULE") return premiumStyles.noticeTagSchedule;
  return premiumStyles.noticeTagAnnouncement;
}

function formatNoticeTagLabel(tag: string): string {
  const upper = tag.toUpperCase();
  if (upper === "IMPORTANT") return "Important";
  if (upper === "EXAM") return "Exam";
  if (upper === "SCHEDULE") return "Schedule";
  if (upper === "ANNOUNCEMENT") return "Announcement";
  return tag;
}

function formatNoticeDate(dateInput: string): string {
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ─── Video Thumbnail Helper ───────────────────────────────────────────────────

const VideoThumbnail = ({ src, alt }: { src: string | null; alt: string }) => {
  const [isError, setIsError] = useState(false);
  if (isError || !src) {
    return (
      <div className={premiumStyles.videoThumbFallback}>
        <Play size={20} aria-hidden="true" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={premiumStyles.videoThumbImg}
      onError={() => setIsError(true)}
    />
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function PremiumCourseHubPage() {
  const params = useParams();
  const router = useRouter();
  const itemId = params.id as string;
  const { clearPurchasedItems } = useCart();

  const [item, setItem] = useState<PremiumApiItem | null>(null);
  const [loading, setLoading] = useState(true);

  // Tabs: classroom | description | notices
  const [activeTab, setActiveTab] = useState<WorkspaceTabKey>("classroom");

  // Navigation Drill-down
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [classroomSubTab, setClassroomSubTab] = useState<SubTabKey | null>(null);

  // Search / Filters
  const [chapterQuery, setChapterQuery] = useState("");
  const [noticeTagFilter, setNoticeTagFilter] = useState<string>("ALL");

  // Interaction State
  const [completedItems, setCompletedItems] = useState<Record<string, boolean>>({});
  const [favoritedIds, setFavoritedIds] = useState<Set<string>>(new Set());
  const [recentActivity, setRecentActivity] = useState<RecentCourseActivity | null>(null);

  // Modals
  const [selectedDoc, setSelectedDoc] = useState<{ title: string; viewUrl: string; downloadUrl: string } | null>(null);

  // Checkout State
  const [showCheckout, setShowCheckout] = useState(false);
  const [payTab, setPayTab] = useState<"card" | "upi">("card");
  const [checkoutStep, setCheckoutStep] = useState<"details" | "processing" | "success">("details");
  const [loaderMessage, setLoaderMessage] = useState("Connecting to Gateway...");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [upiId, setUpiId] = useState("");
  const [isPurchasing, setIsPurchasing] = useState(false);
  const [simulatedOrderId, setSimulatedOrderId] = useState<string | null>(null);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [purchaseMaintenance, setPurchaseMaintenance] = useState(false);

  const fetchItemDetail = useCallback(async () => {
    try {
      const res = await fetch(`/api/premium/${itemId}`);
      if (res.ok) {
        const data: PremiumApiItem = await res.json();
        setItem(data);

        const compMap: Record<string, boolean> = {};
        (data.completedContentIds || []).forEach((id: string) => {
          compMap[id] = true;
        });
        setCompletedItems(compMap);
      } else {
        router.replace("/premium");
      }
    } catch (err) {
      logger.error("Error fetching course detail:", err);
      router.replace("/premium");
    } finally {
      setLoading(false);
    }
  }, [itemId, router]);

  useEffect(() => {
    if (!itemId) return;
    let cancelled = false;

    const loadCourse = async () => {
      try {
        const res = await fetch(`/api/premium/${itemId}`);
        if (cancelled) return;
        if (res.ok) {
          const data: PremiumApiItem = await res.json();
          if (cancelled) return;
          setItem(data);
          const compMap: Record<string, boolean> = {};
          (data.completedContentIds || []).forEach((id: string) => {
            compMap[id] = true;
          });
          setCompletedItems(compMap);
        } else {
          router.replace("/premium");
        }
      } catch (err) {
        if (!cancelled) {
          logger.error("Error fetching course detail:", err);
          router.replace("/premium");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    void loadCourse();
    return () => {
      cancelled = true;
    };
  }, [itemId, router]);

  // Hydrate per-course favorites & recent activity from localStorage
  useEffect(() => {
    if (!itemId) return;
    const rafId = requestAnimationFrame(() => {
      try {
        const savedFavs = localStorage.getItem(`bba_premium_favs_${itemId}`);
        if (savedFavs) {
          const parsed: unknown = JSON.parse(savedFavs);
          if (Array.isArray(parsed)) {
            setFavoritedIds(new Set(parsed.filter((v): v is string => typeof v === "string")));
          }
        }
        const savedRecent = localStorage.getItem(`bba_premium_recent_${itemId}`);
        if (savedRecent) {
          setRecentActivity(JSON.parse(savedRecent) as RecentCourseActivity);
        }
      } catch {
        // Ignore storage failures
      }
    });
    return () => cancelAnimationFrame(rafId);
  }, [itemId]);

  // Close document modal on Escape
  useEffect(() => {
    if (!selectedDoc) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedDoc(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedDoc]);

  // ─── Data Organization ──────────────────────────────────────────────────────
  const dbSubjects = useMemo<ApiSubject[]>(() => item?.subjects ?? [], [item]);
  const hasSubjects = dbSubjects.length > 0;

  const subjects: Subject[] = useMemo(() => {
    if (!item) return [];

    const allContents: ApiContent[] = item.contents || [];
    const allModules: ApiModule[] = item.modules || [];

    const mapContentRows = (rows: ApiContent[], fallbackChapterId: string | null) => {
      const notes: Note[] = rows
        .filter((c) => c.contentType === "NOTE")
        .map((c) => ({
          id: c.id,
          title: c.title,
          viewUrl: c.viewUrl || "",
          downloadFile: c.downloadUrl || "",
          chapterId: c.moduleId ?? fallbackChapterId,
        }));

      const papers: QuestionPaper[] = rows
        .filter((c) => c.contentType === "PAPER" || c.contentType === "DPP")
        .map((c) => ({
          id: c.id,
          title: c.title,
          viewUrl: c.viewUrl || "",
          downloadFile: c.downloadUrl || "",
          chapterId: c.moduleId ?? fallbackChapterId,
        }));

      const quizzes: QuizItem[] = rows
        .filter((c) => c.contentType === "TEST")
        .map((c) => ({
          id: c.id,
          title: c.title,
          testUrl: c.viewUrl || "",
          pdfUrl: c.downloadUrl || "",
          chapterId: c.moduleId ?? fallbackChapterId,
        }));

      const videos: VideoType[] = rows
        .filter((c) => c.contentType === "VIDEO")
        .map((c, idx) => ({
          id: c.id,
          title: c.title,
          youtubeLink: c.youtubeLink || "",
          pdfUrl: null,
          chapterId: c.moduleId ?? fallbackChapterId,
          lectureNumber: c.sortOrder || idx + 1,
        }));

      return { notes, papers, quizzes, videos };
    };

    if (hasSubjects) {
      const subjectIdSet = new Set(dbSubjects.map((s) => s.id));
      const mappedSubjects: Subject[] = dbSubjects.map((s) => {
        const sModules = allModules.filter((m) => m.subjectId === s.id);
        const chapters: Chapter[] = sModules.map((m, idx) => ({
          id: m.id,
          name: m.title,
          number: m.order !== undefined ? m.order + 1 : idx + 1,
        }));
        const sModuleIds = new Set(sModules.map((m) => m.id));
        const sContents = allContents.filter((c) => c.moduleId && sModuleIds.has(c.moduleId));
        return {
          id: s.id,
          name: s.name,
          chapters,
          ...mapContentRows(sContents, null),
        };
      });

      // Preserve any modules/contents not attached to a subject so nothing is ever hidden
      const orphanModules = allModules.filter((m) => !m.subjectId || !subjectIdSet.has(m.subjectId));
      const assignedModuleIds = new Set(
        allModules.filter((m) => m.subjectId && subjectIdSet.has(m.subjectId)).map((m) => m.id)
      );
      const orphanContents = allContents.filter((c) => !c.moduleId || !assignedModuleIds.has(c.moduleId));

      if (orphanModules.length > 0 || orphanContents.length > 0) {
        const orphanChapters: Chapter[] = orphanModules.map((m, idx) => ({
          id: m.id,
          name: m.title,
          number: m.order !== undefined ? m.order + 1 : idx + 1,
        }));
        mappedSubjects.push({
          id: "course-general",
          name: "General Modules & Resources",
          chapters: orphanChapters,
          ...mapContentRows(orphanContents, "general"),
        });
      }

      return mappedSubjects;
    }

    // Direct standalone course chapters (no separate subjects)
    const chapters: Chapter[] = allModules.map((m, idx) => ({
      id: m.id,
      name: m.title,
      number: m.order !== undefined ? m.order + 1 : idx + 1,
    }));

    return [
      {
        id: "course-root",
        name: item.title,
        chapters,
        ...mapContentRows(allContents, "general"),
      },
    ];
  }, [item, hasSubjects, dbSubjects]);

  const hasMultipleSubjects = subjects.length > 1;

  const activeSubject: Subject | null = useMemo(() => {
    if (hasMultipleSubjects) {
      if (selectedSubjectId) return subjects.find((s) => s.id === selectedSubjectId) || null;
      return null;
    }
    return subjects[0] || null;
  }, [hasMultipleSubjects, selectedSubjectId, subjects]);

  const activeChapter: Chapter | null = useMemo(() => {
    if (!activeSubject) return null;
    if (selectedChapterId === "general") {
      return { id: "general", name: "General & Course-Wide Resources", number: 0 };
    }
    return activeSubject.chapters.find((c) => c.id === selectedChapterId) || null;
  }, [selectedChapterId, activeSubject]);

  const getUnassignedForSubject = useCallback((subject: Subject) => {
    const chapterIds = new Set(subject.chapters.map((c) => c.id));
    const videos = subject.videos.filter((v) => !v.chapterId || !chapterIds.has(v.chapterId));
    const notes = subject.notes.filter((n) => !n.chapterId || !chapterIds.has(n.chapterId));
    const dpps = subject.papers.filter((p) => !p.chapterId || !chapterIds.has(p.chapterId));
    const quizzes = subject.quizzes.filter((q) => !q.chapterId || !chapterIds.has(q.chapterId));
    return {
      videos,
      notes,
      dpps,
      quizzes,
      total: videos.length + notes.length + dpps.length + quizzes.length,
    };
  }, []);

  const chapterContent = useMemo(() => {
    if (!activeSubject) return { videos: [], notes: [], dpps: [], quizzes: [] };
    const targetChapterId = selectedChapterId || (activeSubject.chapters.length === 0 ? "general" : null);
    if (!targetChapterId) return { videos: [], notes: [], dpps: [], quizzes: [] };

    if (targetChapterId === "general") {
      const unassigned = getUnassignedForSubject(activeSubject);
      return {
        videos: unassigned.videos,
        notes: unassigned.notes,
        dpps: unassigned.dpps,
        quizzes: unassigned.quizzes,
      };
    }

    return {
      videos: activeSubject.videos.filter((v) => v.chapterId === targetChapterId),
      notes: activeSubject.notes.filter((n) => n.chapterId === targetChapterId),
      dpps: activeSubject.papers.filter((p) => p.chapterId === targetChapterId),
      quizzes: activeSubject.quizzes.filter((q) => q.chapterId === targetChapterId),
    };
  }, [activeSubject, selectedChapterId, getUnassignedForSubject]);

  // Overall course telemetry
  const courseStats = useMemo(() => {
    let totalChapters = 0;
    let totalVideos = 0;
    let totalNotes = 0;
    let totalDpps = 0;
    let totalQuizzes = 0;
    const allIds = new Set<string>();

    subjects.forEach((s) => {
      totalChapters += s.chapters.length;
      totalVideos += s.videos.length;
      totalNotes += s.notes.length;
      totalDpps += s.papers.length;
      totalQuizzes += s.quizzes.length;
      s.videos.forEach((v) => allIds.add(v.id));
      s.notes.forEach((n) => allIds.add(n.id));
      s.papers.forEach((p) => allIds.add(p.id));
      s.quizzes.forEach((q) => allIds.add(q.id));
    });

    const totalResources = allIds.size;
    let completedCount = 0;
    allIds.forEach((id) => {
      if (completedItems[id]) completedCount += 1;
    });
    const progressPercent = totalResources > 0 ? Math.round((completedCount / totalResources) * 100) : 0;

    return {
      totalSubjects: subjects.length,
      totalChapters,
      totalVideos,
      totalNotes,
      totalDpps,
      totalQuizzes,
      totalResources,
      completedCount,
      progressPercent,
    };
  }, [subjects, completedItems]);

  const recordRecent = useCallback(
    (entry: RecentCourseActivity) => {
      setRecentActivity(entry);
      try {
        localStorage.setItem(`bba_premium_recent_${itemId}`, JSON.stringify(entry));
      } catch {
        // Ignore storage failures
      }
    },
    [itemId]
  );

  // Determine Next Up item when no recentActivity exists
  let fallbackActivity: RecentCourseActivity | null = null;
  for (const sub of subjects) {
    const nextVid = sub.videos.find((v) => !completedItems[v.id]) || sub.videos[0];
    if (nextVid) {
      fallbackActivity = {
        id: nextVid.id,
        title: nextVid.title,
        kind: "VIDEO",
        chapterId: nextVid.chapterId,
        subjectId: sub.id,
        youtubeLink: nextVid.youtubeLink,
      };
      break;
    }
    const nextNote = sub.notes.find((n) => !completedItems[n.id]) || sub.notes[0];
    if (nextNote) {
      fallbackActivity = {
        id: nextNote.id,
        title: nextNote.title,
        kind: "NOTE",
        chapterId: nextNote.chapterId,
        subjectId: sub.id,
        viewUrl: nextNote.viewUrl,
        downloadUrl: nextNote.downloadFile,
      };
      break;
    }
    const nextPaper = sub.papers.find((p) => !completedItems[p.id]) || sub.papers[0];
    if (nextPaper) {
      fallbackActivity = {
        id: nextPaper.id,
        title: nextPaper.title,
        kind: "DPP",
        chapterId: nextPaper.chapterId,
        subjectId: sub.id,
        viewUrl: nextPaper.viewUrl,
        downloadUrl: nextPaper.downloadFile,
      };
      break;
    }
  }
  const suggestedActivity = recentActivity ?? fallbackActivity;

  // ─── Actions ────────────────────────────────────────────────────────────────

  const toggleComplete = async (contentId: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!item) return;

    const isDone = !!completedItems[contentId];
    const previous = completedItems;
    setCompletedItems({ ...completedItems, [contentId]: !isDone });

    try {
      const res = await fetch(`/api/premium/${item.id}/complete`, {
        method: isDone ? "DELETE" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentId }),
      });
      if (!res.ok) {
        setCompletedItems(previous);
      }
    } catch {
      setCompletedItems(previous);
    }
  };

  const toggleFavorite = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = new Set(favoritedIds);
    if (updated.has(id)) updated.delete(id);
    else updated.add(id);
    setFavoritedIds(updated);
    try {
      localStorage.setItem(`bba_premium_favs_${itemId}`, JSON.stringify(Array.from(updated)));
    } catch {
      // Ignore storage failures
    }
  };

  const handleOpenVideo = (video: VideoType, subjectId: string | null) => {
    if (!item) return;
    recordRecent({
      id: video.id,
      title: video.title,
      kind: "VIDEO",
      chapterId: video.chapterId,
      subjectId,
      youtubeLink: video.youtubeLink,
    });
    router.push(getWatchLink({ premiumId: item.id, contentId: video.id }));
  };

  const handleOpenDoc = (
    doc: { id: string; title: string; viewUrl: string; downloadFile: string; chapterId: string | null },
    kind: "NOTE" | "DPP",
    subjectId: string | null
  ) => {
    recordRecent({
      id: doc.id,
      title: doc.title,
      kind,
      chapterId: doc.chapterId,
      subjectId,
      viewUrl: doc.viewUrl,
      downloadUrl: doc.downloadFile,
    });
    if (doc.viewUrl) {
      setSelectedDoc({ title: doc.title, viewUrl: doc.viewUrl, downloadUrl: doc.downloadFile });
    } else if (doc.downloadFile) {
      handleDownload(getDownloadLink(doc.downloadFile), `${doc.title}.pdf`);
    }
  };

  const handleOpenSuggested = (activity: RecentCourseActivity) => {
    if (!item) return;
    if (activity.kind === "VIDEO") {
      router.push(getWatchLink({ premiumId: item.id, contentId: activity.id }));
      return;
    }
    if (activity.viewUrl) {
      setSelectedDoc({
        title: activity.title,
        viewUrl: activity.viewUrl,
        downloadUrl: activity.downloadUrl || "",
      });
      return;
    }
    if (activity.subjectId && hasMultipleSubjects) {
      setSelectedSubjectId(activity.subjectId);
    }
    if (activity.chapterId) {
      setSelectedChapterId(activity.chapterId);
    }
    setActiveTab("classroom");
  };

  const handleStatJump = (targetSubTab: SubTabKey) => {
    setActiveTab("classroom");
    setClassroomSubTab(targetSubTab);

    const subjectHasTarget = (sub: Subject) => {
      if (targetSubTab === "lectures") return sub.videos.length > 0;
      if (targetSubTab === "notes") return sub.notes.length > 0;
      if (targetSubTab === "dpps") return sub.papers.length > 0;
      return sub.quizzes.length > 0;
    };

    const chapterHasTarget = (sub: Subject, chapId: string) => {
      if (targetSubTab === "lectures") return sub.videos.some((v) => v.chapterId === chapId);
      if (targetSubTab === "notes") return sub.notes.some((n) => n.chapterId === chapId);
      if (targetSubTab === "dpps") return sub.papers.some((p) => p.chapterId === chapId);
      return sub.quizzes.some((q) => q.chapterId === chapId);
    };

    const targetSubject =
      activeSubject && subjectHasTarget(activeSubject)
        ? activeSubject
        : subjects.find(subjectHasTarget) || null;

    if (!targetSubject) return;

    if (hasMultipleSubjects) {
      setSelectedSubjectId(targetSubject.id);
    }

    if (targetSubject.chapters.length > 0) {
      const matchingChapter = targetSubject.chapters.find((c) => chapterHasTarget(targetSubject, c.id));
      if (matchingChapter) {
        setSelectedChapterId(matchingChapter.id);
      } else {
        const unassigned = getUnassignedForSubject(targetSubject);
        if (unassigned.total > 0) {
          setSelectedChapterId("general");
        }
      }
    }
  };

  const handleUnlockClick = async () => {
    setIsPurchasing(true);
    setPurchaseError(null);
    setPurchaseMaintenance(false);

    try {
      const res = await fetch("/api/premium/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ premiumItemId: itemId }),
      });

      const orderData = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 401) {
          router.push(`/login?redirect=${encodeURIComponent(`/premium/${itemId}`)}`);
          return;
        }
        if (res.status === 503 && orderData.maintenance) {
          setPurchaseMaintenance(true);
        }
        setPurchaseError(orderData.error || "Failed to initiate purchase.");
        return;
      }

      if (orderData.alreadyUnlocked) {
        clearPurchasedItems([itemId]);
        await fetchItemDetail();
        return;
      }

      if (orderData.mode === "cashfree") {
        const cfLaunch = await launchCashfreeCheckout({
          paymentSessionId: orderData.paymentSessionId,
          environment: orderData.environment === "sandbox" ? "sandbox" : "production",
        });
        if (!cfLaunch.ok) {
          setPurchaseError(cfLaunch.error);
        }
      } else if (orderData.mode === "free") {
        clearPurchasedItems([itemId]);
        await fetchItemDetail();
      } else if (orderData.mode === "simulated") {
        setSimulatedOrderId(orderData.orderId || null);
        setShowCheckout(true);
        setCheckoutStep("details");
        setCardNumber("");
        setCardExpiry("");
        setCardCvv("");
        setUpiId("");
      } else {
        setPurchaseError(orderData.error || "Payment gateway is currently unavailable.");
      }
    } catch (err) {
      logger.error("Single-item purchase initiation failed:", err);
      setPurchaseError("A network error occurred while connecting to the payment service. Please try again.");
    } finally {
      setIsPurchasing(false);
    }
  };

  const handleAuthorizePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setPurchaseError(null);
    setCheckoutStep("processing");
    setLoaderMessage("Connecting to Payment Gateway...");
    setTimeout(() => {
      setLoaderMessage("Verifying authorization...");
    }, 1200);
    setTimeout(() => {
      setLoaderMessage("Unlocking lifetime course access...");
    }, 2400);
    setTimeout(async () => {
      try {
        const res = await fetch("/api/premium/purchase/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            premiumItemId: itemId,
            orderId: simulatedOrderId,
            cashfreeOrderId: simulatedOrderId,
            simulatedConfirm: true,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.success) {
          clearPurchasedItems([itemId]);
          setCheckoutStep("success");
          void fetchItemDetail();
        } else {
          setPurchaseError(data.error || "Failed to complete payment.");
          setCheckoutStep("details");
        }
      } catch (err) {
        logger.error("Simulated payment verification failed:", err);
        setPurchaseError("Network error while verifying payment. Please try again.");
        setCheckoutStep("details");
      }
    }, 3600);
  };

  // ─── Loading Skeleton ───────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className={premiumStyles.pageShell} aria-busy="true" aria-label="Loading course workspace">
        <div className={premiumStyles.workspaceHeader}>
          <div className={`skeleton ${premiumStyles.skeletonHeader}`} />
        </div>
        <div className={premiumStyles.workspaceMain}>
          <div className={premiumStyles.viewPanel}>
            <div className={premiumStyles.skeletonStatsGrid}>
              <div className={`skeleton ${premiumStyles.skeletonStatBox}`} />
              <div className={`skeleton ${premiumStyles.skeletonStatBox}`} />
              <div className={`skeleton ${premiumStyles.skeletonStatBox}`} />
              <div className={`skeleton ${premiumStyles.skeletonStatBox}`} />
            </div>
            <div className={`skeleton ${premiumStyles.skeletonBodyBox}`} />
          </div>
        </div>
      </div>
    );
  }

  if (!item) return null;

  const featuresList: string[] = item.features
    ? item.features
        .split("|")
        .map((f: string) => f.trim())
        .filter(Boolean)
    : [];
  const noticesList: NoticeItem[] = item.notices || [];
  const linkedResourceUrl = getLinkedResourceUrl(item);
  const typeLabel = formatCourseType(item.type);

  // ─── Shared Resource List Renderer ──────────────────────────────────────────
  const renderResourcesWorkspace = (
    resources: {
      videos: VideoType[];
      notes: Note[];
      dpps: QuestionPaper[];
      quizzes: QuizItem[];
    },
    scopeLabel: string,
    subjectId: string | null
  ) => {
    const subTabsMeta: Array<{
      id: SubTabKey;
      label: string;
      icon: React.ReactNode;
      count: number;
    }> = [
      { id: "lectures", label: "Lectures", icon: <VideoIcon size={15} aria-hidden="true" />, count: resources.videos.length },
      { id: "notes", label: "Notes", icon: <FileText size={15} aria-hidden="true" />, count: resources.notes.length },
      { id: "dpps", label: "DPPs", icon: <BookOpen size={15} aria-hidden="true" />, count: resources.dpps.length },
      { id: "quizzes", label: "Tests", icon: <Trophy size={15} aria-hidden="true" />, count: resources.quizzes.length },
    ];

    const activeSubTab =
      classroomSubTab ??
      pickFirstAvailableSubTab({
        videos: resources.videos.length,
        notes: resources.notes.length,
        dpps: resources.dpps.length,
        quizzes: resources.quizzes.length,
      });

    const populatedAlternate = subTabsMeta.find((t) => t.id !== activeSubTab && t.count > 0);

    return (
      <div className={premiumStyles.sectionBlock}>
        <div className={premiumStyles.subTabs} role="tablist" aria-label="Course material types">
          {subTabsMeta.map((tab) => {
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`${premiumStyles.subTab} ${active ? premiumStyles.subTabActive : ""}`}
                onClick={() => setClassroomSubTab(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span className={premiumStyles.subTabCount}>{tab.count}</span>
              </button>
            );
          })}
        </div>

        {/* 1. LECTURES */}
        {activeSubTab === "lectures" && (
          <div className={premiumStyles.contentList}>
            {resources.videos.length === 0 ? (
              <div className={premiumStyles.emptyStateSpan}>
                <EmptyState
                  icon={<VideoIcon size={28} aria-hidden="true" />}
                  title="No Video Lectures Yet"
                  description={`Video lectures for ${scopeLabel} will appear here as soon as they are published.`}
                  compact
                  action={
                    populatedAlternate ? (
                      <Button variant="outline" size="sm" onClick={() => setClassroomSubTab(populatedAlternate.id)}>
                        View {populatedAlternate.label} ({populatedAlternate.count})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              resources.videos.map((video, idx) => {
                const ytId = getYoutubeId(video.youtubeLink);
                const thumb = ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : null;
                const done = !!completedItems[video.id];
                const isFav = favoritedIds.has(video.id);
                const lecNumber = video.lectureNumber || idx + 1;

                return (
                  <div
                    key={video.id}
                    className={`${premiumStyles.videoCard} ${done ? premiumStyles.cardDone : ""}`}
                    onClick={() => handleOpenVideo(video, subjectId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenVideo(video, subjectId);
                      }
                    }}
                    aria-label={`Watch lecture ${lecNumber}: ${video.title}`}
                  >
                    <div className={premiumStyles.videoThumb}>
                      <VideoThumbnail src={thumb} alt={video.title} />
                      <div className={premiumStyles.videoPlayOverlay}>
                        <Play size={18} aria-hidden="true" />
                      </div>
                    </div>
                    <div className={premiumStyles.videoInfo}>
                      <span className={premiumStyles.videoLabel}>
                        Lecture {lecNumber < 10 ? `0${lecNumber}` : lecNumber}
                      </span>
                      <h4 className={premiumStyles.videoTitle}>{video.title}</h4>
                    </div>
                    <div className={premiumStyles.cardTrailingActions} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`${premiumStyles.iconActionBtn} ${isFav ? premiumStyles.favBtnActive : ""}`}
                        onClick={(e) => toggleFavorite(video.id, e)}
                        aria-label={isFav ? `Remove ${video.title} from favorites` : `Save ${video.title} to favorites`}
                        title={isFav ? "Saved" : "Save"}
                      >
                        <Heart size={18} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${premiumStyles.iconActionBtn} ${done ? premiumStyles.checkBtnDone : ""}`}
                        onClick={(e) => toggleComplete(video.id, e)}
                        aria-label={done ? `Mark ${video.title} incomplete` : `Mark ${video.title} completed`}
                        title={done ? "Completed" : "Mark completed"}
                      >
                        <CheckCircle2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 2. NOTES */}
        {activeSubTab === "notes" && (
          <div className={premiumStyles.contentList}>
            {resources.notes.length === 0 ? (
              <div className={premiumStyles.emptyStateSpan}>
                <EmptyState
                  icon={<FileText size={28} aria-hidden="true" />}
                  title="No Study Notes Yet"
                  description={`PDF study notes for ${scopeLabel} will appear here once uploaded.`}
                  compact
                  action={
                    populatedAlternate ? (
                      <Button variant="outline" size="sm" onClick={() => setClassroomSubTab(populatedAlternate.id)}>
                        View {populatedAlternate.label} ({populatedAlternate.count})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              resources.notes.map((note) => {
                const done = !!completedItems[note.id];
                const isFav = favoritedIds.has(note.id);
                return (
                  <div
                    key={note.id}
                    className={`${premiumStyles.docCard} ${done ? premiumStyles.cardDone : ""}`}
                    onClick={() => handleOpenDoc(note, "NOTE", subjectId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenDoc(note, "NOTE", subjectId);
                      }
                    }}
                    aria-label={`Open note: ${note.title}`}
                  >
                    <div className={`${premiumStyles.docIcon} ${premiumStyles.docIconNote}`}>
                      <FileText size={19} aria-hidden="true" />
                    </div>
                    <div className={premiumStyles.docInfo}>
                      <h4 className={premiumStyles.docTitle}>{note.title}</h4>
                      <span className={premiumStyles.docMeta}>Study Note · PDF</span>
                    </div>
                    <div className={premiumStyles.docActions} onClick={(e) => e.stopPropagation()}>
                      {note.viewUrl && (
                        <button
                          type="button"
                          className={premiumStyles.docViewBtn}
                          onClick={() => handleOpenDoc(note, "NOTE", subjectId)}
                        >
                          <BookOpen size={13} aria-hidden="true" />
                          <span>View</span>
                        </button>
                      )}
                      {note.downloadFile && (
                        <button
                          type="button"
                          className={premiumStyles.iconActionBtn}
                          onClick={() => handleDownload(getDownloadLink(note.downloadFile), `${note.title}.pdf`)}
                          aria-label={`Download ${note.title}`}
                          title="Download PDF"
                        >
                          <Download size={16} aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        className={`${premiumStyles.iconActionBtn} ${isFav ? premiumStyles.favBtnActive : ""}`}
                        onClick={(e) => toggleFavorite(note.id, e)}
                        aria-label={isFav ? `Remove ${note.title} from favorites` : `Save ${note.title} to favorites`}
                        title={isFav ? "Saved" : "Save"}
                      >
                        <Heart size={17} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${premiumStyles.iconActionBtn} ${done ? premiumStyles.checkBtnDone : ""}`}
                        onClick={(e) => toggleComplete(note.id, e)}
                        aria-label={done ? `Mark ${note.title} incomplete` : `Mark ${note.title} completed`}
                        title={done ? "Completed" : "Mark completed"}
                      >
                        <CheckCircle2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 3. DPPS / PAPERS */}
        {activeSubTab === "dpps" && (
          <div className={premiumStyles.contentList}>
            {resources.dpps.length === 0 ? (
              <div className={premiumStyles.emptyStateSpan}>
                <EmptyState
                  icon={<BookOpen size={28} aria-hidden="true" />}
                  title="No Practice Sheets Yet"
                  description={`Daily practice problems and question papers for ${scopeLabel} will appear here once added.`}
                  compact
                  action={
                    populatedAlternate ? (
                      <Button variant="outline" size="sm" onClick={() => setClassroomSubTab(populatedAlternate.id)}>
                        View {populatedAlternate.label} ({populatedAlternate.count})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              resources.dpps.map((paper) => {
                const done = !!completedItems[paper.id];
                const isFav = favoritedIds.has(paper.id);
                return (
                  <div
                    key={paper.id}
                    className={`${premiumStyles.docCard} ${done ? premiumStyles.cardDone : ""}`}
                    onClick={() => handleOpenDoc(paper, "DPP", subjectId)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenDoc(paper, "DPP", subjectId);
                      }
                    }}
                    aria-label={`Open practice sheet: ${paper.title}`}
                  >
                    <div className={`${premiumStyles.docIcon} ${premiumStyles.docIconDpp}`}>
                      <BookOpen size={19} aria-hidden="true" />
                    </div>
                    <div className={premiumStyles.docInfo}>
                      <h4 className={premiumStyles.docTitle}>{paper.title}</h4>
                      <span className={premiumStyles.docMeta}>Practice Sheet · DPP</span>
                    </div>
                    <div className={premiumStyles.docActions} onClick={(e) => e.stopPropagation()}>
                      {paper.viewUrl && (
                        <button
                          type="button"
                          className={premiumStyles.docViewBtn}
                          onClick={() => handleOpenDoc(paper, "DPP", subjectId)}
                        >
                          <BookOpen size={13} aria-hidden="true" />
                          <span>View</span>
                        </button>
                      )}
                      {paper.downloadFile && (
                        <button
                          type="button"
                          className={premiumStyles.iconActionBtn}
                          onClick={() => handleDownload(getDownloadLink(paper.downloadFile), `${paper.title}.pdf`)}
                          aria-label={`Download ${paper.title}`}
                          title="Download PDF"
                        >
                          <Download size={16} aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        className={`${premiumStyles.iconActionBtn} ${isFav ? premiumStyles.favBtnActive : ""}`}
                        onClick={(e) => toggleFavorite(paper.id, e)}
                        aria-label={isFav ? `Remove ${paper.title} from favorites` : `Save ${paper.title} to favorites`}
                        title={isFav ? "Saved" : "Save"}
                      >
                        <Heart size={17} fill={isFav ? "currentColor" : "none"} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={`${premiumStyles.iconActionBtn} ${done ? premiumStyles.checkBtnDone : ""}`}
                        onClick={(e) => toggleComplete(paper.id, e)}
                        aria-label={done ? `Mark ${paper.title} incomplete` : `Mark ${paper.title} completed`}
                        title={done ? "Completed" : "Mark completed"}
                      >
                        <CheckCircle2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* 4. TESTS */}
        {activeSubTab === "quizzes" && (
          <div className={premiumStyles.contentList}>
            {resources.quizzes.length === 0 ? (
              <div className={premiumStyles.emptyStateSpan}>
                <EmptyState
                  icon={<Trophy size={28} aria-hidden="true" />}
                  title="No Tests Scheduled Yet"
                  description={`Chapter assessments and test papers for ${scopeLabel} will appear here once published.`}
                  compact
                  action={
                    populatedAlternate ? (
                      <Button variant="outline" size="sm" onClick={() => setClassroomSubTab(populatedAlternate.id)}>
                        View {populatedAlternate.label} ({populatedAlternate.count})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              resources.quizzes.map((test) => {
                const done = !!completedItems[test.id];
                return (
                  <div key={test.id} className={`${premiumStyles.docCard} ${done ? premiumStyles.cardDone : ""}`}>
                    <div className={`${premiumStyles.docIcon} ${premiumStyles.docIconTest}`}>
                      <Trophy size={19} aria-hidden="true" />
                    </div>
                    <div className={premiumStyles.docInfo}>
                      <h4 className={premiumStyles.docTitle}>{test.title}</h4>
                      <span className={premiumStyles.docMeta}>Chapter Assessment</span>
                    </div>
                    <div className={premiumStyles.docActions}>
                      {test.testUrl && (
                        <a
                          href={test.testUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${premiumStyles.docViewBtn} ${premiumStyles.docTestBtn}`}
                        >
                          <Trophy size={13} aria-hidden="true" />
                          <span>Start Test</span>
                        </a>
                      )}
                      {test.pdfUrl && (
                        <button
                          type="button"
                          className={premiumStyles.iconActionBtn}
                          onClick={() => handleDownload(getDownloadLink(test.pdfUrl), `${test.title}.pdf`)}
                          aria-label={`Download ${test.title}`}
                          title="Download Test Paper"
                        >
                          <Download size={16} aria-hidden="true" />
                        </button>
                      )}
                      <button
                        type="button"
                        className={`${premiumStyles.iconActionBtn} ${done ? premiumStyles.checkBtnDone : ""}`}
                        onClick={(e) => toggleComplete(test.id, e)}
                        aria-label={done ? `Mark ${test.title} incomplete` : `Mark ${test.title} completed`}
                        title={done ? "Completed" : "Mark completed"}
                      >
                        <CheckCircle2 size={18} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    );
  };

  // ═════════════════════════════════════════════════════════════════════════════
  // UNLOCKED CLASSROOM VIEW
  // ═════════════════════════════════════════════════════════════════════════════
  if (item.isUnlocked) {
    const NAV_TABS: Array<{
      id: WorkspaceTabKey;
      label: string;
      icon: React.ReactNode;
      count?: number;
    }> = [
      {
        id: "classroom",
        label: "Classroom",
        icon: <BookOpen size={16} aria-hidden="true" />,
        count: courseStats.totalChapters > 0 ? courseStats.totalChapters : courseStats.totalResources,
      },
      {
        id: "description",
        label: "Description",
        icon: <LayoutGrid size={16} aria-hidden="true" />,
      },
      {
        id: "notices",
        label: "Notices",
        icon: <Bell size={16} aria-hidden="true" />,
        count: noticesList.length,
      },
    ];

    const availableNoticeTags = Array.from(
      new Set(noticesList.map((n) => (n.tag || "ANNOUNCEMENT").toUpperCase()))
    );

    const filteredNotices =
      noticeTagFilter === "ALL"
        ? noticesList
        : noticesList.filter((n) => (n.tag || "ANNOUNCEMENT").toUpperCase() === noticeTagFilter);

    const isAtClassroomRoot =
      activeTab === "classroom" &&
      !selectedChapterId &&
      (!hasMultipleSubjects || !selectedSubjectId);

    const activeSubjectUnassigned = activeSubject
      ? getUnassignedForSubject(activeSubject)
      : { videos: [], notes: [], dpps: [], quizzes: [], total: 0 };

    const activeSubjectTotalResources = activeSubject
      ? activeSubject.videos.length +
        activeSubject.notes.length +
        activeSubject.papers.length +
        activeSubject.quizzes.length
      : 0;

    const filteredChapters = activeSubject
      ? activeSubject.chapters.filter((c) =>
          c.name.toLowerCase().includes(chapterQuery.trim().toLowerCase())
        )
      : [];

    const activeChapterItemsCount =
      chapterContent.videos.length +
      chapterContent.notes.length +
      chapterContent.dpps.length +
      chapterContent.quizzes.length;

    const activeChapterDoneCount = [
      ...chapterContent.videos,
      ...chapterContent.notes,
      ...chapterContent.dpps,
      ...chapterContent.quizzes,
    ].filter((res) => completedItems[res.id]).length;

    return (
      <div className={premiumStyles.pageShell}>
        {/* ── WORKSPACE HEADER ── */}
        <header className={premiumStyles.workspaceHeader}>
          <div className={premiumStyles.headerCard}>
            <div className={premiumStyles.headerTopRow}>
              <div className={premiumStyles.identityGroup}>
                <Link
                  href="/premium"
                  className={premiumStyles.backLinkBtn}
                  title="Back to Premium Store"
                  aria-label="Back to Premium Store"
                >
                  <ChevronLeft size={18} aria-hidden="true" />
                </Link>

                <div className={premiumStyles.titleStack}>
                  <div className={premiumStyles.titleLine}>
                    <h1 className={premiumStyles.courseTitle}>{item.title}</h1>
                    <div className={premiumStyles.metaBadges}>
                      <span className={premiumStyles.typePill}>{typeLabel}</span>
                      {item.className && (
                        <span className={premiumStyles.classPill}>{item.className}</span>
                      )}
                      <span className={premiumStyles.enrolledPill}>
                        <CheckCheck size={12} aria-hidden="true" />
                        <span>Enrolled</span>
                      </span>
                    </div>
                  </div>
                  {item.description && (
                    <p className={premiumStyles.headerSubtitle}>{item.description}</p>
                  )}
                </div>
              </div>

              {(suggestedActivity || linkedResourceUrl || activeTab !== "classroom") && (
                <div className={premiumStyles.headerActions}>
                  {suggestedActivity ? (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Play size={14} />}
                      onClick={() => handleOpenSuggested(suggestedActivity)}
                    >
                      {recentActivity ? "Resume Learning" : "Start Learning"}
                    </Button>
                  ) : linkedResourceUrl ? (
                    <Button
                      variant="primary"
                      size="sm"
                      href={linkedResourceUrl}
                      rightIcon={<ExternalLink size={14} />}
                    >
                      Open Linked Resource
                    </Button>
                  ) : (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<BookOpen size={14} />}
                      onClick={() => setActiveTab("classroom")}
                    >
                      Open Classroom
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Course Progress Bar */}
            <div className={premiumStyles.progressStrip}>
              <div className={premiumStyles.progressMetaRow}>
                <span className={premiumStyles.progressLabel}>
                  <CheckCheck size={15} className={premiumStyles.progressLabelIcon} aria-hidden="true" />
                  <span>
                    {courseStats.totalResources > 0
                      ? "Course Completion"
                      : "Batch Readiness"}
                  </span>
                </span>
                <span className={premiumStyles.progressReadout}>
                  {courseStats.totalResources > 0 ? (
                    <>
                      {courseStats.completedCount} / {courseStats.totalResources} completed{" "}
                      <span className={premiumStyles.progressPercent}>
                        ({courseStats.progressPercent}%)
                      </span>
                    </>
                  ) : (
                    "Active enrollment · Awaiting curriculum modules"
                  )}
                </span>
              </div>
              <div className={premiumStyles.progressTrack} aria-hidden="true">
                <div
                  className={premiumStyles.progressFill}
                  style={{
                    transform: `scaleX(${Math.max(0, Math.min(1, courseStats.progressPercent / 100))})`,
                  }}
                />
              </div>
            </div>

            {/* Segmented Workspace Navigation */}
            <nav className={premiumStyles.tabsRow} aria-label="Course workspace navigation">
              {NAV_TABS.map((tab) => {
                const isActive = activeTab === tab.id;
                const showCount = typeof tab.count === "number" && tab.count > 0;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    className={`${premiumStyles.tabBtn} ${isActive ? premiumStyles.tabBtnActive : ""}`}
                    onClick={() => {
                      setActiveTab(tab.id);
                      if (tab.id === "classroom") {
                        setSelectedSubjectId(null);
                        setSelectedChapterId(null);
                        setClassroomSubTab(null);
                      }
                    }}
                    aria-current={isActive ? "page" : undefined}
                  >
                    <span className={premiumStyles.tabTop}>
                      <span className={premiumStyles.tabIcon}>{tab.icon}</span>
                      {showCount && <span className={premiumStyles.tabCountInline}>{tab.count}</span>}
                    </span>
                    <span>{tab.label}</span>
                    {showCount && <span className={premiumStyles.tabCount}>{tab.count}</span>}
                  </button>
                );
              })}
            </nav>
          </div>
        </header>

        {/* ── MAIN WORKSPACE CONTENT ── */}
        <div className={premiumStyles.workspaceMain}>
          {/* ══════════════════════════════════════════════════════
              1. CLASSROOM TAB
          ══════════════════════════════════════════════════════ */}
          {activeTab === "classroom" && (
            <div className={premiumStyles.viewPanel}>
              {/* Telemetry Strip + Continue Learning at Classroom Root */}
              {isAtClassroomRoot && (
                <>
                  <section aria-label="Course resource summary">
                    <div className={premiumStyles.statsRow}>
                      <div className={premiumStyles.statCard}>
                        <div className={`${premiumStyles.statIcon} ${premiumStyles.statIconAmber}`}>
                          <Layers size={20} aria-hidden="true" />
                        </div>
                        <div className={premiumStyles.statInfo}>
                          <strong className={premiumStyles.statValue}>
                            {hasMultipleSubjects ? courseStats.totalSubjects : courseStats.totalChapters}
                          </strong>
                          <span className={premiumStyles.statLabel}>
                            {hasMultipleSubjects ? "Subjects" : "Chapters"}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        className={`${premiumStyles.statCard} ${
                          courseStats.totalVideos > 0 ? premiumStyles.statCardInteractive : ""
                        }`}
                        onClick={() => courseStats.totalVideos > 0 && handleStatJump("lectures")}
                        disabled={courseStats.totalVideos === 0}
                      >
                        <div className={`${premiumStyles.statIcon} ${premiumStyles.statIconCobalt}`}>
                          <VideoIcon size={20} aria-hidden="true" />
                        </div>
                        <div className={premiumStyles.statInfo}>
                          <strong className={premiumStyles.statValue}>{courseStats.totalVideos}</strong>
                          <span className={premiumStyles.statLabel}>Video Lectures</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        className={`${premiumStyles.statCard} ${
                          courseStats.totalNotes > 0 ? premiumStyles.statCardInteractive : ""
                        }`}
                        onClick={() => courseStats.totalNotes > 0 && handleStatJump("notes")}
                        disabled={courseStats.totalNotes === 0}
                      >
                        <div className={`${premiumStyles.statIcon} ${premiumStyles.statIconSage}`}>
                          <FileText size={20} aria-hidden="true" />
                        </div>
                        <div className={premiumStyles.statInfo}>
                          <strong className={premiumStyles.statValue}>{courseStats.totalNotes}</strong>
                          <span className={premiumStyles.statLabel}>Study Notes</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        className={`${premiumStyles.statCard} ${
                          courseStats.totalDpps + courseStats.totalQuizzes > 0
                            ? premiumStyles.statCardInteractive
                            : ""
                        }`}
                        onClick={() => {
                          if (courseStats.totalDpps > 0) handleStatJump("dpps");
                          else if (courseStats.totalQuizzes > 0) handleStatJump("quizzes");
                        }}
                        disabled={courseStats.totalDpps + courseStats.totalQuizzes === 0}
                      >
                        <div className={`${premiumStyles.statIcon} ${premiumStyles.statIconGold}`}>
                          <Trophy size={20} aria-hidden="true" />
                        </div>
                        <div className={premiumStyles.statInfo}>
                          <strong className={premiumStyles.statValue}>
                            {courseStats.totalDpps + courseStats.totalQuizzes}
                          </strong>
                          <span className={premiumStyles.statLabel}>DPPs &amp; Tests</span>
                        </div>
                      </button>
                    </div>
                  </section>

                  {suggestedActivity && (
                    <section aria-label="Continue learning">
                      <button
                        type="button"
                        className={premiumStyles.continueCard}
                        onClick={() => handleOpenSuggested(suggestedActivity)}
                      >
                        <div className={premiumStyles.continueThumb}>
                          {suggestedActivity.kind === "VIDEO" ? (
                            <>
                              <VideoThumbnail
                                src={
                                  getYoutubeId(suggestedActivity.youtubeLink)
                                    ? `https://img.youtube.com/vi/${getYoutubeId(
                                        suggestedActivity.youtubeLink
                                      )}/mqdefault.jpg`
                                    : null
                                }
                                alt={suggestedActivity.title}
                              />
                              <div className={premiumStyles.continuePlayBadge}>
                                <Play size={16} aria-hidden="true" />
                              </div>
                            </>
                          ) : (
                            <FileText size={20} aria-hidden="true" />
                          )}
                        </div>
                        <div className={premiumStyles.continueInfo}>
                          <span className={premiumStyles.continueTag}>
                            {recentActivity ? "Continue where you left off" : "Up next in this course"}
                          </span>
                          <p className={premiumStyles.continueTitle}>{suggestedActivity.title}</p>
                        </div>
                        <span className={premiumStyles.continueAction}>
                          <span>Open</span>
                          <ChevronRight size={16} aria-hidden="true" />
                        </span>
                      </button>
                    </section>
                  )}
                </>
              )}

              {/* LEVEL 1: Multi-Subject Grid */}
              {hasMultipleSubjects && !selectedSubjectId && (
                <section className={premiumStyles.sectionBlock} aria-label="Course subjects">
                  <div className={premiumStyles.sectionHeader}>
                    <div>
                      <h2 className={premiumStyles.sectionHeading}>Course Subjects</h2>
                      <p className={premiumStyles.sectionSub}>
                        Select a subject to explore its chapters, lectures, notes, and assessments.
                      </p>
                    </div>
                  </div>
                  <div className={premiumStyles.subjectGrid}>
                    {subjects.map((sub) => (
                      <SubjectCard
                        key={sub.id}
                        id={sub.id}
                        name={sub.name}
                        chaptersCount={sub.chapters.length}
                        notesCount={sub.notes.length}
                        videosCount={sub.videos.length}
                        papersCount={sub.papers.length}
                        quizzesCount={sub.quizzes.length}
                        onClick={() => {
                          setSelectedSubjectId(sub.id);
                          setSelectedChapterId(null);
                          setClassroomSubTab(null);
                          setChapterQuery("");
                        }}
                      />
                    ))}
                  </div>
                </section>
              )}

              {/* LEVEL 2: Chapters List OR Direct Resources OR Empty Readiness Workspace */}
              {activeSubject && !selectedChapterId && (
                <section className={premiumStyles.sectionBlock} aria-label="Course curriculum">
                  {hasMultipleSubjects && (
                    <div className={premiumStyles.breadcrumb}>
                      <button
                        type="button"
                        className={premiumStyles.breadcrumbBack}
                        onClick={() => {
                          setSelectedSubjectId(null);
                          setChapterQuery("");
                        }}
                      >
                        <ChevronLeft size={15} aria-hidden="true" />
                        <span>All Subjects</span>
                      </button>
                      <span aria-hidden="true">/</span>
                      <span className={premiumStyles.breadcrumbCurrent}>{activeSubject.name}</span>
                    </div>
                  )}

                  {/* Case A: Chapters exist */}
                  {activeSubject.chapters.length > 0 ? (
                    <>
                      <div className={premiumStyles.sectionHeader}>
                        <div>
                          <h2 className={premiumStyles.sectionHeading}>
                            {hasMultipleSubjects ? activeSubject.name : "Curriculum Chapters"}
                          </h2>
                          <p className={premiumStyles.sectionSub}>
                            {activeSubject.chapters.length} chapter
                            {activeSubject.chapters.length === 1 ? "" : "s"} ·{" "}
                            {activeSubjectTotalResources} material
                            {activeSubjectTotalResources === 1 ? "" : "s"} available
                          </p>
                        </div>

                        {activeSubject.chapters.length > 4 && (
                          <div className={premiumStyles.searchInputWrap}>
                            <Search size={15} className={premiumStyles.searchIcon} aria-hidden="true" />
                            <input
                              type="text"
                              value={chapterQuery}
                              onChange={(e) => setChapterQuery(e.target.value)}
                              placeholder="Filter chapters..."
                              aria-label="Filter chapters"
                              className={premiumStyles.searchInput}
                            />
                            {chapterQuery && (
                              <button
                                type="button"
                                className={premiumStyles.searchClearBtn}
                                onClick={() => setChapterQuery("")}
                                aria-label="Clear chapter filter"
                              >
                                <X size={14} aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div className={premiumStyles.chapterGrid}>
                        {activeSubjectUnassigned.total > 0 && !chapterQuery.trim() && (
                          <button
                            type="button"
                            className={premiumStyles.chapterCard}
                            onClick={() => {
                              setSelectedChapterId("general");
                              setClassroomSubTab(
                                pickFirstAvailableSubTab({
                                  videos: activeSubjectUnassigned.videos.length,
                                  notes: activeSubjectUnassigned.notes.length,
                                  dpps: activeSubjectUnassigned.dpps.length,
                                  quizzes: activeSubjectUnassigned.quizzes.length,
                                })
                              );
                            }}
                          >
                            <div
                              className={`${premiumStyles.chapterNumBadge} ${premiumStyles.chapterNumGeneral}`}
                            >
                              <Package size={18} aria-hidden="true" />
                            </div>
                            <div className={premiumStyles.chapterBody}>
                              <h3 className={premiumStyles.chapterTitle}>
                                General &amp; Course-Wide Resources
                              </h3>
                              <div className={premiumStyles.chapterMetaRow}>
                                {activeSubjectUnassigned.videos.length > 0 && (
                                  <span className={premiumStyles.chapterMetaItem}>
                                    <VideoIcon size={13} aria-hidden="true" />
                                    {activeSubjectUnassigned.videos.length} Lectures
                                  </span>
                                )}
                                {activeSubjectUnassigned.notes.length > 0 && (
                                  <span className={premiumStyles.chapterMetaItem}>
                                    <FileText size={13} aria-hidden="true" />
                                    {activeSubjectUnassigned.notes.length} Notes
                                  </span>
                                )}
                                {activeSubjectUnassigned.dpps.length > 0 && (
                                  <span className={premiumStyles.chapterMetaItem}>
                                    <BookOpen size={13} aria-hidden="true" />
                                    {activeSubjectUnassigned.dpps.length} DPPs
                                  </span>
                                )}
                                {activeSubjectUnassigned.quizzes.length > 0 && (
                                  <span className={premiumStyles.chapterMetaItem}>
                                    <Trophy size={13} aria-hidden="true" />
                                    {activeSubjectUnassigned.quizzes.length} Tests
                                  </span>
                                )}
                              </div>
                            </div>
                            <ChevronRight size={18} className={premiumStyles.rowChevron} aria-hidden="true" />
                          </button>
                        )}

                        {filteredChapters.map((chap, idx) => {
                          const vids = activeSubject.videos.filter((v) => v.chapterId === chap.id);
                          const nts = activeSubject.notes.filter((n) => n.chapterId === chap.id);
                          const dps = activeSubject.papers.filter((p) => p.chapterId === chap.id);
                          const qzs = activeSubject.quizzes.filter((q) => q.chapterId === chap.id);
                          const allChapItems = [...vids, ...nts, ...dps, ...qzs];
                          const chapDone = allChapItems.filter((it) => completedItems[it.id]).length;
                          const chapPct =
                            allChapItems.length > 0
                              ? Math.round((chapDone / allChapItems.length) * 100)
                              : 0;
                          const padNum = String(chap.number || idx + 1).padStart(2, "0");

                          return (
                            <button
                              key={chap.id}
                              type="button"
                              className={premiumStyles.chapterCard}
                              onClick={() => {
                                setSelectedChapterId(chap.id);
                                setClassroomSubTab(
                                  pickFirstAvailableSubTab({
                                    videos: vids.length,
                                    notes: nts.length,
                                    dpps: dps.length,
                                    quizzes: qzs.length,
                                  })
                                );
                              }}
                            >
                              <div className={premiumStyles.chapterNumBadge}>{padNum}</div>
                              <div className={premiumStyles.chapterBody}>
                                <h3 className={premiumStyles.chapterTitle}>{chap.name}</h3>
                                <div className={premiumStyles.chapterMetaRow}>
                                  {vids.length > 0 && (
                                    <span className={premiumStyles.chapterMetaItem}>
                                      <VideoIcon size={13} aria-hidden="true" />
                                      {vids.length} Lectures
                                    </span>
                                  )}
                                  {nts.length > 0 && (
                                    <span className={premiumStyles.chapterMetaItem}>
                                      <FileText size={13} aria-hidden="true" />
                                      {nts.length} Notes
                                    </span>
                                  )}
                                  {dps.length > 0 && (
                                    <span className={premiumStyles.chapterMetaItem}>
                                      <BookOpen size={13} aria-hidden="true" />
                                      {dps.length} DPPs
                                    </span>
                                  )}
                                  {qzs.length > 0 && (
                                    <span className={premiumStyles.chapterMetaItem}>
                                      <Trophy size={13} aria-hidden="true" />
                                      {qzs.length} Tests
                                    </span>
                                  )}
                                  {allChapItems.length === 0 && (
                                    <span className={premiumStyles.chapterMetaItem}>
                                      <Clock size={13} aria-hidden="true" />
                                      Materials coming soon
                                    </span>
                                  )}
                                </div>
                                {allChapItems.length > 0 && (
                                  <div className={premiumStyles.chapterProgressWrap}>
                                    <div className={premiumStyles.chapterProgressTrack}>
                                      <div
                                        className={premiumStyles.chapterProgressFill}
                                        style={{ width: `${chapPct}%` }}
                                      />
                                    </div>
                                    <span className={premiumStyles.chapterProgressText}>
                                      {chapDone}/{allChapItems.length}
                                    </span>
                                  </div>
                                )}
                              </div>
                              <ChevronRight size={18} className={premiumStyles.rowChevron} aria-hidden="true" />
                            </button>
                          );
                        })}
                      </div>

                      {filteredChapters.length === 0 && chapterQuery.trim() && (
                        <EmptyState
                          icon={<Search size={26} aria-hidden="true" />}
                          title="No Matching Chapters"
                          description={`No chapters matched "${chapterQuery}".`}
                          compact
                          action={
                            <Button variant="outline" size="sm" onClick={() => setChapterQuery("")}>
                              Clear Search
                            </Button>
                          }
                        />
                      )}
                    </>
                  ) : activeSubjectTotalResources > 0 ? (
                    /* Case B: 0 chapters, but direct course materials ARE published */
                    <>
                      <div className={premiumStyles.sectionHeader}>
                        <div>
                          <h2 className={premiumStyles.sectionHeading}>Course Materials</h2>
                          <p className={premiumStyles.sectionSub}>
                            Direct lectures, notes, practice sheets, and tests included in {activeSubject.name}
                          </p>
                        </div>
                      </div>
                      {renderResourcesWorkspace(
                        {
                          videos: activeSubject.videos,
                          notes: activeSubject.notes,
                          dpps: activeSubject.papers,
                          quizzes: activeSubject.quizzes,
                        },
                        activeSubject.name,
                        activeSubject.id
                      )}
                    </>
                  ) : (
                    /* Case C: 0 chapters and 0 materials yet — Professional Onboarding & Readiness View */
                    <div className={premiumStyles.readinessGrid}>
                      <div className={premiumStyles.readinessMainCard}>
                        <div className={premiumStyles.readinessTop}>
                          <div className={premiumStyles.readinessIconBox}>
                            <GraduationCap size={24} aria-hidden="true" />
                          </div>
                          <div className={premiumStyles.readinessHeadingWrap}>
                            <h2 className={premiumStyles.readinessTitle}>
                              Curriculum is being prepared
                            </h2>
                            <p className={premiumStyles.readinessDesc}>
                              Your access to <strong>{item.title}</strong> is active and ready. Chapters,
                              video lectures, and downloadable study notes will appear here automatically as
                              soon as the instructor publishes them.
                            </p>
                          </div>
                        </div>

                        <div className={premiumStyles.workflowSteps}>
                          <p className={premiumStyles.workflowTitle}>How this classroom works</p>
                          <div className={premiumStyles.workflowItem}>
                            <span className={`${premiumStyles.workflowStepIcon} ${premiumStyles.workflowStepDone}`}>
                              <CheckCheck size={13} aria-hidden="true" />
                            </span>
                            <div className={premiumStyles.workflowText}>
                              <strong>Enrollment confirmed</strong>
                              <span>Full batch access is unlocked on your student account.</span>
                            </div>
                          </div>
                          <div className={premiumStyles.workflowItem}>
                            <span className={`${premiumStyles.workflowStepIcon} ${premiumStyles.workflowStepActive}`}>
                              2
                            </span>
                            <div className={premiumStyles.workflowText}>
                              <strong>Modules &amp; lessons publish here</strong>
                              <span>
                                Instructors organize lectures, PDF notes, DPPs, and chapter tests directly
                                into this classroom.
                              </span>
                            </div>
                          </div>
                          <div className={premiumStyles.workflowItem}>
                            <span className={`${premiumStyles.workflowStepIcon} ${premiumStyles.workflowStepPending}`}>
                              3
                            </span>
                            <div className={premiumStyles.workflowText}>
                              <strong>Track mastery &amp; stay notified</strong>
                              <span>
                                Check the Notices tab for batch timetables, exam announcements, and release
                                dates.
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className={premiumStyles.readinessActions}>
                          <Button
                            variant="primary"
                            size="md"
                            leftIcon={<LayoutGrid size={16} />}
                            onClick={() => setActiveTab("description")}
                          >
                            View Course Overview
                          </Button>
                          <Button
                            variant="secondary"
                            size="md"
                            leftIcon={<Bell size={16} />}
                            onClick={() => setActiveTab("notices")}
                          >
                            Check Notices{noticesList.length > 0 ? ` (${noticesList.length})` : ""}
                          </Button>
                          {linkedResourceUrl && (
                            <Button
                              variant="outline"
                              size="md"
                              href={linkedResourceUrl}
                              rightIcon={<ExternalLink size={15} />}
                            >
                              Open Linked Material
                            </Button>
                          )}
                          <Button variant="ghost" size="md" href="/courses">
                            Explore Free Study Library
                          </Button>
                        </div>
                      </div>

                      <aside className={premiumStyles.readinessSideCard} aria-label="Course snapshot">
                        <h3 className={premiumStyles.sideCardTitle}>Batch Snapshot</h3>

                        {item.imageUrl && (
                          <div className={premiumStyles.overviewCover}>
                            <SafeImage
                              src={item.imageUrl}
                              alt={item.title}
                              fallbackType="COURSE"
                              fallbackText={item.title}
                              aspectRatio="video"
                            />
                          </div>
                        )}

                        <div className={premiumStyles.metaFactList}>
                          <div className={premiumStyles.metaFactRow}>
                            <span className={premiumStyles.metaFactKey}>Course Title</span>
                            <span className={premiumStyles.metaFactVal}>{item.title}</span>
                          </div>
                          <div className={premiumStyles.metaFactRow}>
                            <span className={premiumStyles.metaFactKey}>Format</span>
                            <span className={premiumStyles.metaFactVal}>{typeLabel}</span>
                          </div>
                          {item.className && (
                            <div className={premiumStyles.metaFactRow}>
                              <span className={premiumStyles.metaFactKey}>Target Class</span>
                              <span className={premiumStyles.metaFactVal}>{item.className}</span>
                            </div>
                          )}
                          <div className={premiumStyles.metaFactRow}>
                            <span className={premiumStyles.metaFactKey}>Access Status</span>
                            <span className={premiumStyles.metaFactVal}>Active &amp; Unlocked</span>
                          </div>
                          <div className={premiumStyles.metaFactRow}>
                            <span className={premiumStyles.metaFactKey}>Notices</span>
                            <span className={premiumStyles.metaFactVal}>{noticesList.length}</span>
                          </div>
                        </div>

                        {featuresList.length > 0 && (
                          <div className={premiumStyles.miniFeatureList}>
                            <p className={premiumStyles.workflowTitle}>What&apos;s included</p>
                            {featuresList.slice(0, 4).map((feat, i) => (
                              <div key={i} className={premiumStyles.miniFeatureItem}>
                                <CheckCircle2
                                  size={15}
                                  className={premiumStyles.miniFeatureCheck}
                                  aria-hidden="true"
                                />
                                <span>{feat}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {noticesList.length > 0 && (
                          <div className={premiumStyles.noticeTeaserBox}>
                            <div className={premiumStyles.noticeTeaserHead}>
                              <span>Latest Batch Notice</span>
                              <span>{formatNoticeDate(noticesList[0].createdAt)}</span>
                            </div>
                            <p className={premiumStyles.noticeTeaserTitle}>{noticesList[0].title}</p>
                            <button
                              type="button"
                              className={premiumStyles.inlineLinkBtn}
                              onClick={() => setActiveTab("notices")}
                            >
                              <span>Read in Notices</span>
                              <ChevronRight size={14} aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </aside>
                    </div>
                  )}
                </section>
              )}

              {/* LEVEL 3: Inside Chapter (4 Sub-Tabs) */}
              {activeSubject && selectedChapterId && activeChapter && (
                <section className={premiumStyles.sectionBlock} aria-label={activeChapter.name}>
                  <div className={premiumStyles.breadcrumb}>
                    <button
                      type="button"
                      className={premiumStyles.breadcrumbBack}
                      onClick={() => {
                        setSelectedChapterId(null);
                        setClassroomSubTab(null);
                      }}
                    >
                      <ChevronLeft size={15} aria-hidden="true" />
                      <span>{hasMultipleSubjects ? activeSubject.name : "All Chapters"}</span>
                    </button>
                    <span aria-hidden="true">/</span>
                    <span className={premiumStyles.breadcrumbCurrent}>{activeChapter.name}</span>
                  </div>

                  <div className={premiumStyles.chapterBanner}>
                    {activeChapter.number > 0 && (
                      <span className={premiumStyles.chapterBannerNum}>
                        Chapter {String(activeChapter.number).padStart(2, "0")}
                      </span>
                    )}
                    <h2 className={premiumStyles.chapterBannerTitle}>{activeChapter.name}</h2>
                    <div className={premiumStyles.chapterBannerMeta}>
                      <span className={premiumStyles.chapterBannerBadge}>
                        <CheckCheck size={13} aria-hidden="true" />
                        <span>
                          {activeChapterDoneCount} / {activeChapterItemsCount} completed
                        </span>
                      </span>
                      <span className={premiumStyles.chapterBannerBadge}>
                        <VideoIcon size={13} aria-hidden="true" />
                        <span>{chapterContent.videos.length} Lectures</span>
                      </span>
                      <span className={premiumStyles.chapterBannerBadge}>
                        <FileText size={13} aria-hidden="true" />
                        <span>{chapterContent.notes.length} Notes</span>
                      </span>
                      <span className={premiumStyles.chapterBannerBadge}>
                        <BookOpen size={13} aria-hidden="true" />
                        <span>{chapterContent.dpps.length} DPPs</span>
                      </span>
                      <span className={premiumStyles.chapterBannerBadge}>
                        <Trophy size={13} aria-hidden="true" />
                        <span>{chapterContent.quizzes.length} Tests</span>
                      </span>
                    </div>
                  </div>

                  {renderResourcesWorkspace(chapterContent, activeChapter.name, activeSubject.id)}
                </section>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════
              2. DESCRIPTION TAB
          ══════════════════════════════════════════════════════ */}
          {activeTab === "description" && (
            <div className={premiumStyles.viewPanel}>
              <div className={premiumStyles.overviewGrid}>
                <div className={premiumStyles.overviewCard}>
                  <div className={premiumStyles.metaBadges}>
                    <span className={premiumStyles.typePill}>{typeLabel}</span>
                    {item.className && (
                      <span className={premiumStyles.classPill}>{item.className}</span>
                    )}
                    <span className={premiumStyles.enrolledPill}>
                      <CheckCheck size={12} aria-hidden="true" />
                      <span>Active Enrollment</span>
                    </span>
                  </div>

                  {item.imageUrl && (
                    <div className={premiumStyles.overviewCover}>
                      <SafeImage
                        src={item.imageUrl}
                        alt={item.title}
                        fallbackType="COURSE"
                        fallbackText={item.title}
                        aspectRatio="video"
                      />
                    </div>
                  )}

                  <h2 className={premiumStyles.overviewTitle}>{item.title}</h2>
                  <p className={premiumStyles.overviewProse}>
                    {item.description || "Structured premium learning batch by Bounce Back Academy."}
                  </p>

                  {featuresList.length > 0 && (
                    <div className={premiumStyles.includedSection}>
                      <h3 className={premiumStyles.includedHeading}>
                        <Sparkles size={16} className={premiumStyles.progressLabelIcon} aria-hidden="true" />
                        <span>What&apos;s Included</span>
                      </h3>
                      <div className={premiumStyles.includedGrid}>
                        {featuresList.map((feat, idx) => (
                          <div key={idx} className={premiumStyles.includedItem}>
                            <CheckCircle2
                              size={16}
                              className={premiumStyles.miniFeatureCheck}
                              aria-hidden="true"
                            />
                            <span>{feat}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className={premiumStyles.includedSection}>
                    <h3 className={premiumStyles.includedHeading}>
                      <Layers size={16} className={premiumStyles.progressLabelIcon} aria-hidden="true" />
                      <span>Syllabus Outline</span>
                    </h3>
                    {courseStats.totalChapters > 0 ? (
                      <div className={premiumStyles.syllabusOutlineList}>
                        {subjects.map((sub) => (
                          <React.Fragment key={sub.id}>
                            {hasMultipleSubjects && (
                              <strong style={{ fontSize: "0.86rem", marginTop: "0.35rem" }}>
                                {sub.name}
                              </strong>
                            )}
                            {sub.chapters.map((chap, idx) => {
                              const count =
                                sub.videos.filter((v) => v.chapterId === chap.id).length +
                                sub.notes.filter((n) => n.chapterId === chap.id).length +
                                sub.papers.filter((p) => p.chapterId === chap.id).length +
                                sub.quizzes.filter((q) => q.chapterId === chap.id).length;
                              return (
                                <div key={chap.id} className={premiumStyles.syllabusOutlineRow}>
                                  <span>
                                    {String(chap.number || idx + 1).padStart(2, "0")}. {chap.name}
                                  </span>
                                  <span style={{ color: "var(--secondary)", fontVariantNumeric: "tabular-nums" }}>
                                    {count} item{count === 1 ? "" : "s"}
                                  </span>
                                </div>
                              );
                            })}
                          </React.Fragment>
                        ))}
                      </div>
                    ) : courseStats.totalResources > 0 ? (
                      <p className={premiumStyles.overviewProse}>
                        This batch provides {courseStats.totalResources} direct study resource
                        {courseStats.totalResources === 1 ? "" : "s"} accessible in the Classroom tab.
                      </p>
                    ) : (
                      <p className={premiumStyles.overviewProse}>
                        Chapters and learning materials have not been published to this batch yet. Check the
                        Notices tab for schedule updates.
                      </p>
                    )}
                  </div>
                </div>

                <aside className={premiumStyles.readinessSideCard} aria-label="Course metadata">
                  <h3 className={premiumStyles.sideCardTitle}>Batch Summary</h3>
                  <div className={premiumStyles.metaFactList}>
                    <div className={premiumStyles.metaFactRow}>
                      <span className={premiumStyles.metaFactKey}>Format</span>
                      <span className={premiumStyles.metaFactVal}>{typeLabel}</span>
                    </div>
                    <div className={premiumStyles.metaFactRow}>
                      <span className={premiumStyles.metaFactKey}>Target Level</span>
                      <span className={premiumStyles.metaFactVal}>{item.className || "All Levels"}</span>
                    </div>
                    <div className={premiumStyles.metaFactRow}>
                      <span className={premiumStyles.metaFactKey}>Published Chapters</span>
                      <span className={premiumStyles.metaFactVal}>{courseStats.totalChapters}</span>
                    </div>
                    <div className={premiumStyles.metaFactRow}>
                      <span className={premiumStyles.metaFactKey}>Total Materials</span>
                      <span className={premiumStyles.metaFactVal}>{courseStats.totalResources}</span>
                    </div>
                    <div className={premiumStyles.metaFactRow}>
                      <span className={premiumStyles.metaFactKey}>Progress</span>
                      <span className={premiumStyles.metaFactVal}>{courseStats.progressPercent}%</span>
                    </div>
                    <div className={premiumStyles.metaFactRow}>
                      <span className={premiumStyles.metaFactKey}>Announcements</span>
                      <span className={premiumStyles.metaFactVal}>{noticesList.length}</span>
                    </div>
                  </div>

                  <Button
                    variant="primary"
                    size="md"
                    leftIcon={<BookOpen size={16} />}
                    onClick={() => setActiveTab("classroom")}
                  >
                    Go to Classroom
                  </Button>
                </aside>
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════
              3. NOTICES TAB
          ══════════════════════════════════════════════════════ */}
          {activeTab === "notices" && (
            <div className={premiumStyles.viewPanel}>
              <div className={premiumStyles.sectionHeader}>
                <div>
                  <h2 className={premiumStyles.sectionHeading}>
                    Notice Board ({noticesList.length})
                  </h2>
                  <p className={premiumStyles.sectionSub}>
                    Batch announcements, exam schedules, and instructor updates for {item.title}.
                  </p>
                </div>

                {availableNoticeTags.length > 1 && (
                  <div className={premiumStyles.noticeFilterBar} role="tablist" aria-label="Filter notices">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={noticeTagFilter === "ALL"}
                      className={`${premiumStyles.noticeFilterBtn} ${
                        noticeTagFilter === "ALL" ? premiumStyles.noticeFilterBtnActive : ""
                      }`}
                      onClick={() => setNoticeTagFilter("ALL")}
                    >
                      All ({noticesList.length})
                    </button>
                    {availableNoticeTags.map((tag) => (
                      <button
                        key={tag}
                        type="button"
                        role="tab"
                        aria-selected={noticeTagFilter === tag}
                        className={`${premiumStyles.noticeFilterBtn} ${
                          noticeTagFilter === tag ? premiumStyles.noticeFilterBtnActive : ""
                        }`}
                        onClick={() => setNoticeTagFilter(tag)}
                      >
                        {formatNoticeTagLabel(tag)}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {noticesList.length === 0 ? (
                <EmptyState
                  icon={<Bell size={30} aria-hidden="true" />}
                  title="No Batch Announcements Yet"
                  description="Important updates, live class schedules, and exam notices from faculty will appear here."
                  action={
                    <Button
                      variant="secondary"
                      size="sm"
                      leftIcon={<BookOpen size={15} />}
                      onClick={() => setActiveTab("classroom")}
                    >
                      Back to Classroom
                    </Button>
                  }
                />
              ) : filteredNotices.length === 0 ? (
                <EmptyState
                  icon={<Bell size={28} aria-hidden="true" />}
                  title="No Notices in This Category"
                  description="Try viewing all announcements to see every update for this course."
                  compact
                  action={
                    <Button variant="outline" size="sm" onClick={() => setNoticeTagFilter("ALL")}>
                      Show All Notices
                    </Button>
                  }
                />
              ) : (
                <div className={premiumStyles.noticeList}>
                  {filteredNotices.map((n) => {
                    const tag = n.tag || "ANNOUNCEMENT";
                    return (
                      <article key={n.id} className={premiumStyles.noticeCard}>
                        <div className={premiumStyles.noticeHeader}>
                          <div className={premiumStyles.noticeTitleRow}>
                            <span className={`${premiumStyles.noticeTag} ${mapNoticeTagStyle(tag)}`}>
                              {formatNoticeTagLabel(tag)}
                            </span>
                            <h3 className={premiumStyles.noticeTitle}>{n.title}</h3>
                          </div>
                          <span className={premiumStyles.noticeDate}>
                            <Calendar size={13} aria-hidden="true" />
                            <span>{formatNoticeDate(n.createdAt)}</span>
                          </span>
                        </div>
                        <p className={premiumStyles.noticeBody}>{n.content}</p>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── DOCUMENT PREVIEW MODAL ── */}
        {selectedDoc && (
          <div
            className={premiumStyles.modalBackdrop}
            onClick={() => setSelectedDoc(null)}
            role="dialog"
            aria-modal="true"
            aria-label={selectedDoc.title}
          >
            <div className={premiumStyles.modalDialog} onClick={(e) => e.stopPropagation()}>
              <div className={premiumStyles.modalHeader}>
                <h3 className={premiumStyles.modalTitle}>{selectedDoc.title}</h3>
                <div className={premiumStyles.modalActions}>
                  {selectedDoc.viewUrl && (
                    <Button
                      variant="outline"
                      size="sm"
                      href={getViewLink(selectedDoc.viewUrl)}
                      rightIcon={<ExternalLink size={13} />}
                    >
                      Full Viewer
                    </Button>
                  )}
                  {selectedDoc.downloadUrl && (
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Download size={13} />}
                      onClick={() =>
                        handleDownload(getDownloadLink(selectedDoc.downloadUrl), `${selectedDoc.title}.pdf`)
                      }
                    >
                      Download
                    </Button>
                  )}
                  <button
                    type="button"
                    className={premiumStyles.modalCloseBtn}
                    onClick={() => setSelectedDoc(null)}
                    aria-label="Close document preview"
                  >
                    <X size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>
              <div className={premiumStyles.modalBody}>
                <iframe
                  src={getEmbedLink(selectedDoc.viewUrl)}
                  title={selectedDoc.title}
                  className={premiumStyles.modalIframe}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ═════════════════════════════════════════════════════════════════════════════
  // LOCKED SALES PAGE (BEFORE PURCHASE)
  // ═════════════════════════════════════════════════════════════════════════════
  return (
    <div className={premiumStyles.salesContainer}>
      <Link href="/premium" className={premiumStyles.backCatalogLink}>
        <FaArrowLeft size={12} aria-hidden="true" /> Back to Store
      </Link>

      <div className={premiumStyles.salesHeroGrid}>
        <div className={premiumStyles.salesMainContent}>
          <div className={premiumStyles.productBadgeRow}>
            <span className={premiumStyles.productTypeTag}>{typeLabel}</span>
            {item.className && <span className={premiumStyles.classTag}>{item.className}</span>}
          </div>

          <h1 className={premiumStyles.salesTitle}>{item.title}</h1>
          <p className={premiumStyles.salesDesc}>{item.description}</p>

          {featuresList.length > 0 && (
            <div className={premiumStyles.highlightsGrid}>
              {featuresList.map((feat: string, idx: number) => (
                <div key={idx} className={premiumStyles.highlightItem}>
                  <CheckCircle2 size={18} className={premiumStyles.checkIcon} aria-hidden="true" />
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          )}

          <div className={premiumStyles.curriculumPreviewSection}>
            <h2 className={premiumStyles.curriculumPreviewHeading}>
              <Package size={18} aria-hidden="true" />
              <span>Curriculum Preview ({item.contents?.length || 0} items)</span>
            </h2>
            {(item.contents || []).length === 0 ? (
              <EmptyState
                icon={<Package size={26} aria-hidden="true" />}
                title="Curriculum Outline Publishing Soon"
                description="Enroll now for immediate access as soon as chapters and materials are uploaded to this batch."
                compact
              />
            ) : (
              <div className={premiumStyles.previewList}>
                {(item.contents || []).map((c: ApiContent) => (
                  <div key={c.id} className={premiumStyles.previewRow}>
                    <div className={premiumStyles.previewIconWrap}>
                      {c.contentType === "VIDEO" ? (
                        <VideoIcon size={18} style={{ color: "var(--track-coral-text)" }} aria-hidden="true" />
                      ) : (
                        <FileText size={18} style={{ color: "var(--track-amber-text)" }} aria-hidden="true" />
                      )}
                    </div>
                    <div className={premiumStyles.previewTitleWrap}>
                      <strong>{c.title}</strong>
                      <span className={premiumStyles.previewContentType}>
                        {c.contentType === "VIDEO" ? "Video Lecture" : "PDF Document"}
                      </span>
                    </div>
                    <div className={premiumStyles.lockBadge}>
                      <Lock size={12} aria-hidden="true" /> Locked
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <aside className={premiumStyles.salesSidebar}>
          <div className={premiumStyles.pricingCard}>
            {(() => {
              const coverSrc = getDriveImageUrl(item.imageUrl);
              return coverSrc ? (
                <div className={premiumStyles.cardCoverThumb}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={coverSrc} alt={item.title} className={premiumStyles.coverImage} />
                </div>
              ) : null;
            })()}

            <div className={premiumStyles.priceRow}>
              <span className={premiumStyles.currentPrice}>₹{item.price}</span>
              {item.originalPrice && (
                <span className={premiumStyles.originalPrice}>₹{item.originalPrice}</span>
              )}
              {item.originalPrice && item.originalPrice > item.price && (
                <span className={premiumStyles.discountBadge}>
                  {calculateDiscountPercent(item.price, item.originalPrice)}% OFF
                </span>
              )}
            </div>

            {purchaseError && (
              <div
                role="alert"
                style={{
                  background: "rgba(239, 68, 68, 0.1)",
                  border: "1px solid rgba(239, 68, 68, 0.3)",
                  borderRadius: "10px",
                  padding: "0.75rem 0.9rem",
                  color: "#ef4444",
                  fontSize: "0.82rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.4rem",
                }}
              >
                <div style={{ display: "flex", alignItems: "flex-start", gap: "0.45rem", fontWeight: 600 }}>
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: "2px" }} aria-hidden="true" />
                  <span>{purchaseError}</span>
                </div>
                {purchaseMaintenance && (
                  <a
                    href={`https://wa.me/917628024274?text=${encodeURIComponent(`Hello Bounce Back Academy, I would like to enroll in ${item.title}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.35rem",
                      color: "#10b981",
                      fontWeight: 700,
                      textDecoration: "none",
                      fontSize: "0.8rem",
                    }}
                  >
                    <MessageSquare size={13} aria-hidden="true" /> Enroll via WhatsApp Support →
                  </a>
                )}
              </div>
            )}

            <div className={premiumStyles.purchaseStack}>
              {item.price > 0 && (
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
                    alreadyEnrolled: item.isUnlocked,
                  }}
                  variant="large"
                />
              )}

              <Button
                variant={item.price === 0 ? "primary" : "secondary"}
                size="md"
                onClick={handleUnlockClick}
                isLoading={isPurchasing}
                disabled={isPurchasing}
              >
                {isPurchasing
                  ? "Connecting Gateway..."
                  : item.price === 0
                  ? "Enroll Free Now"
                  : "Instant Checkout (Buy Now)"}
              </Button>
            </div>

            <div className={premiumStyles.trustBadgeRow}>
              <FaShieldAlt className={premiumStyles.trustIcon} aria-hidden="true" />
              <span>Verified 256-bit Secure Checkout</span>
            </div>
          </div>
        </aside>
      </div>

      {/* Checkout Modal */}
      {showCheckout && (
        <div
          className={premiumStyles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-label={`Checkout for ${item.title}`}
        >
          <div className={premiumStyles.checkoutDialog}>
            <div className={premiumStyles.checkoutHeader}>
              <div>
                <span className={premiumStyles.checkoutEyebrow}>Academy Checkout</span>
                <h3 className={premiumStyles.checkoutMainTitle}>{item.title}</h3>
              </div>
              {checkoutStep !== "processing" && (
                <button
                  type="button"
                  onClick={() => setShowCheckout(false)}
                  className={premiumStyles.modalCloseBtn}
                  aria-label="Close checkout"
                >
                  <FaTimes aria-hidden="true" />
                </button>
              )}
            </div>

            {checkoutStep === "details" && (
              <form onSubmit={handleAuthorizePayment} className={premiumStyles.checkoutForm}>
                {purchaseError && (
                  <div
                    role="alert"
                    style={{
                      background: "rgba(239, 68, 68, 0.1)",
                      border: "1px solid rgba(239, 68, 68, 0.3)",
                      borderRadius: "8px",
                      padding: "0.65rem 0.85rem",
                      color: "#ef4444",
                      fontSize: "0.82rem",
                      fontWeight: 600,
                    }}
                  >
                    {purchaseError}
                  </div>
                )}
                <div className={premiumStyles.invoiceBox}>
                  <div className={premiumStyles.invoiceRow}>
                    <span>Plan Access</span>
                    <strong>{item.title}</strong>
                  </div>
                  <div className={premiumStyles.invoiceRow}>
                    <span>Order Total</span>
                    <strong className={premiumStyles.invoiceTotal}>₹{item.price.toFixed(2)}</strong>
                  </div>
                </div>

                <div className={premiumStyles.payTabRow}>
                  <button
                    type="button"
                    onClick={() => setPayTab("card")}
                    className={`${premiumStyles.payTabBtn} ${
                      payTab === "card" ? premiumStyles.payTabBtnActive : ""
                    }`}
                  >
                    <FaCreditCard size={13} aria-hidden="true" /> Card Payment
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayTab("upi")}
                    className={`${premiumStyles.payTabBtn} ${
                      payTab === "upi" ? premiumStyles.payTabBtnActive : ""
                    }`}
                  >
                    <FaMobileAlt size={13} aria-hidden="true" /> UPI / QR
                  </button>
                </div>

                {payTab === "card" ? (
                  <div className={premiumStyles.fieldGrid}>
                    <input
                      type="text"
                      maxLength={19}
                      value={cardNumber}
                      onChange={(e) =>
                        setCardNumber(e.target.value.replace(/\D/g, "").replace(/(\d{4})(?=\d)/g, "$1 "))
                      }
                      placeholder="4111 2222 3333 4444"
                      className={premiumStyles.fieldInput}
                      required
                    />
                    <div className={premiumStyles.fieldPair}>
                      <input
                        type="text"
                        maxLength={5}
                        value={cardExpiry}
                        onChange={(e) =>
                          setCardExpiry(e.target.value.replace(/\D/g, "").replace(/^(\d{2})(?=\d)/g, "$1/"))
                        }
                        placeholder="MM/YY"
                        className={premiumStyles.fieldInput}
                        required
                      />
                      <input
                        type="password"
                        maxLength={3}
                        value={cardCvv}
                        onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ""))}
                        placeholder="CVV"
                        className={premiumStyles.fieldInput}
                        required
                      />
                    </div>
                  </div>
                ) : (
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="student@upi"
                    className={premiumStyles.fieldInput}
                    required
                  />
                )}

                <Button type="submit" variant="primary" size="lg" leftIcon={<FaShieldAlt />}>
                  Authorize &amp; Access Course
                </Button>
              </form>
            )}

            {checkoutStep === "processing" && (
              <div className={premiumStyles.checkoutStatusBox}>
                <div className={premiumStyles.checkoutSpinner} aria-hidden="true" />
                <strong>{loaderMessage}</strong>
                <span style={{ fontSize: "0.84rem", color: "var(--secondary)" }}>
                  Please do not refresh the page.
                </span>
              </div>
            )}

            {checkoutStep === "success" && (
              <div className={premiumStyles.checkoutStatusBox}>
                <CheckCircle2 size={44} style={{ color: "var(--success)" }} aria-hidden="true" />
                <h3 style={{ margin: 0 }}>Welcome to the Course</h3>
                <p style={{ fontSize: "0.88rem", color: "var(--secondary)", margin: 0 }}>
                  Your access is now active and ready.
                </p>
                <Button
                  variant="primary"
                  size="lg"
                  onClick={() => setShowCheckout(false)}
                  rightIcon={<ChevronRight size={15} />}
                >
                  Open Course Classroom
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
