"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import styles from "./page.module.css";
import {
  FileText,
  BookOpen,
  Video as VideoIcon,
  CheckCircle2,
  XCircle,
  Play,
  Award,
  ChevronRight,
  BookOpenCheck,
  X,
  AlertCircle,
  Sparkles,
  Trophy,
  Download,
  ChevronLeft,
  Star,
  Heart,
  CheckCheck,
  Layers,
  GraduationCap,
  Bell,
} from "lucide-react";

import { handleDownload, getWatchLink } from "@/lib/utils";
import {
  evaluateQuizAnswer,
  parseMcqOptions,
  resolveCorrectOptionIndex,
  resolveCorrectAnswerDisplay,
} from "@/lib/quizScoring";
import {
  recordStudyAction,
  saveLastActivity,
  recordMistakes,
  type MistakeQuestionItem,
} from "@/lib/studyProgress";
import ClassSwitcherModal from "@/components/layout/ClassSwitcherModal";
import AddToCartButton from "@/components/cart/AddToCartButton";
import { FaCreditCard, FaMobileAlt, FaShieldAlt, FaChevronRight } from "react-icons/fa";
import {
  LearningWorkspaceHeader,
  WorkspaceTab,
  SubjectCard,
  PremiumResourceCard,
  PremiumItemData,
  NoticeCard,
  AnnouncementItem,
} from "@/components/shared";
import { EmptyState } from "@/components/ui/EmptyState";
import { Button } from "@/components/ui/Button";

// ─── Types ───────────────────────────────────────────────────────────────────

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
  year?: { year: string } | null;
}

interface VideoType {
  id: string;
  title: string;
  youtubeLink: string;
  pdfUrl: string | null;
  chapterId: string | null;
  lectureNumber: number;
}

interface QuizQuestion {
  id: string;
  questionText: string | null;
  imageUrl: string | null;
  type: string;
  options: string | null;
  answer: string;
  explanation: string | null;
  timeLimit: number;
}

interface Quiz {
  id: string;
  title: string;
  chapterId: string | null;
  questions: QuizQuestion[];
}

interface Subject {
  id: string;
  name: string;
  chapters: Chapter[];
  notes: Note[];
  papers: QuestionPaper[];
  videos: VideoType[];
  quizzes: Quiz[];
}

interface Props {
  className: string;
  displayTitle: string;
  subjects: Subject[];
  announcements: AnnouncementItem[];
  premiumItems: PremiumItemData[];
}

// ─── VideoThumbnail Component ─────────────────────────────────────────────────

const VideoThumbnail = ({ src, alt }: { src: string | null; alt: string }) => {
  const [isError, setIsError] = useState(false);
  if (isError || !src) {
    return (
      <div className={styles.videoThumbFallback}>
        <Play size={20} fill="white" color="white" />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className={styles.videoThumbImg}
      onError={() => setIsError(true)}
    />
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

export default function ClassDashboard({
  className,
  displayTitle,
  subjects: propSubjects,
  announcements: propAnnouncements,
  premiumItems: propPremiumItems,
}: Props) {
  const subjects = useMemo(() => propSubjects || [], [propSubjects]);
  const announcements = useMemo(() => propAnnouncements || [], [propAnnouncements]);

  // Main navigation tabs
  const searchParams = useSearchParams();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("home");
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);

  useEffect(() => {
    const tabParam = searchParams?.get("tab");
    if (tabParam === "premium" || tabParam === "study" || tabParam === "notices" || tabParam === "home") {
      setActiveTab(tabParam as WorkspaceTab);
    }
  }, [searchParams]);

  // Study drill-down
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [classroomTab, setClassroomTab] = useState<"videos" | "notes" | "practice" | "quiz">("videos");

  // Premium filtering & states
  const [premiumFilter, setPremiumFilter] = useState<"all" | "NOTE" | "PYQ" | "COURSE">("all");
  const [livePremiumItems, setLivePremiumItems] = useState<PremiumItemData[]>([]);
  const [selectedPackageDetail, setSelectedPackageDetail] = useState<any | null>(null);
  const [checkoutItem, setCheckoutItem] = useState<any | null>(null);
  const [payTab, setPayTab] = useState<'card' | 'upi'>('card');
  const [checkoutStep, setCheckoutStep] = useState<'details' | 'processing' | 'success'>('details');
  const [loaderMessage, setLoaderMessage] = useState('Securing Gateway Connection...');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [upiId, setUpiId] = useState('');
  const [isPurchasing, setIsPurchasing] = useState(false);

  // Modals
  const [selectedDoc, setSelectedDoc] = useState<{ title: string; viewUrl: string; downloadUrl: string } | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);

  // Progress
  const [completedItems, setCompletedItems] = useState<Record<string, boolean>>({});

  // Favorites
  const [favoritedIds, setFavoritedIds] = useState<Set<string>>(new Set());

  // Recent Video
  const [recentVideo, setRecentVideo] = useState<{ video: VideoType; subjectId: string; subjectName: string; } | null>(null);

  const fetchLivePremium = async () => {
    try {
      const res = await fetch('/api/premium');
      if (res.ok) {
        const data = await res.json();
        setLivePremiumItems(data);
      }
    } catch {}
  };

  useEffect(() => {
    fetchLivePremium();
  }, []);

  // Deduplicate and structure premium items
  const { curriculumItems, skillRecommendations } = useMemo(() => {
    const source = livePremiumItems.length > 0 ? livePremiumItems : (propPremiumItems as PremiumItemData[]);
    
    // Deduplicate by normalized title to prevent identical courses showing up repeatedly
    const seenTitles = new Set<string>();
    const uniqueItems: PremiumItemData[] = [];

    for (const item of source) {
      const normTitle = (item.title || "").trim().toLowerCase();
      if (!seenTitles.has(normTitle)) {
        seenTitles.add(normTitle);
        uniqueItems.push(item);
      }
    }

    const norm = (name: string) => name.toLowerCase().replace('class', '').trim();
    const currentNorm = norm(className);

    // Primary: specifically targeted to this class
    const curr = uniqueItems.filter((item) => {
      if (!item.className) return false;
      return norm(item.className) === currentNorm;
    });

    // Secondary / Skill recommendations: global / skill courses without a specific class constraint
    const skills = uniqueItems.filter((item) => {
      if (!item.className) return true;
      const lower = item.className.toLowerCase();
      return lower.includes('skill') || lower.includes('practical') || lower.includes('ai');
    });

    return { curriculumItems: curr, skillRecommendations: skills };
  }, [livePremiumItems, propPremiumItems, className]);

  // Combined filtered items based on active category
  const filteredCurriculumItems = useMemo(() => {
    if (premiumFilter === "all") return curriculumItems;
    if (premiumFilter === "COURSE") {
      return curriculumItems.filter(i => i.type === "COURSE" || i.type === "LECTURE");
    }
    return curriculumItems.filter(i => i.type === premiumFilter);
  }, [curriculumItems, premiumFilter]);

  const filteredSkillItems = useMemo(() => {
    if (premiumFilter === "all") return skillRecommendations;
    if (premiumFilter === "COURSE") {
      return skillRecommendations.filter(i => i.type === "COURSE" || i.type === "LECTURE");
    }
    return skillRecommendations.filter(i => i.type === premiumFilter);
  }, [skillRecommendations, premiumFilter]);

  // Overall display premium items for badges and counts
  const displayPremiumItems = useMemo(() => {
    return [...curriculumItems, ...skillRecommendations];
  }, [curriculumItems, skillRecommendations]);

  const loadCashfreeScript = (): Promise<boolean> => {
    return new Promise(resolve => {
      if ((window as any).Cashfree) { resolve(true); return; }
      const s = document.createElement('script');
      s.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
      s.onload = () => resolve(true);
      s.onerror = () => resolve(false);
      document.body.appendChild(s);
    });
  };

  const handleOpenPremiumItem = async (item: any) => {
    if (item.unlocked) {
      window.location.href = `/premium/${item.id}`;
      return;
    } else {
      setIsPurchasing(true);
      try {
        const res = await fetch('/api/premium/purchase', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ premiumItemId: item.id })
        });

        if (!res.ok) {
          const data = await res.json();
          if (res.status === 401) {
            alert('Please sign in to purchase premium courses.');
            window.location.href = '/login';
            return;
          }
          alert(data.error || 'Failed to initiate purchase.');
          return;
        }

        const orderData = await res.json();

        if (orderData.alreadyUnlocked) {
          fetchLivePremium();
          handleOpenPremiumItem({ ...item, unlocked: true });
          return;
        }

        if (orderData.mode === 'cashfree') {
          const loaded = await loadCashfreeScript();
          if (!loaded) { alert('Failed to load Cashfree payment SDK.'); return; }

          const cashfree = new (window as any).Cashfree({
            mode: orderData.environment || 'production'
          });

          cashfree.checkout({
            paymentSessionId: orderData.paymentSessionId,
            redirectTarget: '_self'
          });
        } else {
          setCheckoutItem(item);
          setCheckoutStep('details');
          setCardNumber(''); setCardExpiry(''); setCardCvv(''); setUpiId('');
        }
      } finally {
        setIsPurchasing(false);
      }
    }
  };

  const handleAuthorizePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkoutItem) return;

    setCheckoutStep('processing');
    setLoaderMessage('Securing Gateway Connection...');
    setTimeout(() => { setLoaderMessage('Verifying simulated funds...'); }, 1000);
    setTimeout(() => { setLoaderMessage('Authorizing purchase transaction...'); }, 2200);
    setTimeout(async () => {
      const res = await fetch('/api/premium/purchase/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ premiumItemId: checkoutItem.id, simulatedConfirm: true })
      });
      if (res.ok) {
        setCheckoutStep('success');
        setLivePremiumItems(prev => prev.map(item => item.id === checkoutItem.id ? { ...item, unlocked: true } : item));
        try {
          const freshRes = await fetch('/api/premium');
          if (freshRes.ok) setLivePremiumItems(await freshRes.json());
        } catch {}
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to complete payment.');
        setCheckoutStep('details');
      }
    }, 3700);
  };

  useEffect(() => {
    try {
      const stored = localStorage.getItem(`recentVideo_${className}`);
      if (stored) {
        setRecentVideo(JSON.parse(stored));
      }
    } catch (e) {}
  }, [className]);

  const handleVideoClick = (video: VideoType) => {
    const watchHref = getWatchLink({ id: video.id });
    recordStudyAction(20);
    const subject = selectedSubjectId ? subjects.find(s => s.id === selectedSubjectId) : undefined;
    saveLastActivity({
      type: "VIDEO",
      id: video.id,
      title: video.title,
      subtitle: `${displayTitle}${subject ? ` · ${subject.name}` : ""}`,
      href: watchHref,
      className,
      subject: subject?.name,
    });
    if (subject) {
      const data = { video, subjectId: subject.id, subjectName: subject.name };
      setRecentVideo(data);
      try {
        localStorage.setItem(`recentVideo_${className}`, JSON.stringify(data));
      } catch (e) {}
    }
    router.push(watchHref);
  };

  const handleOpenDoc = (doc: { title: string; viewUrl: string; downloadUrl: string }, docType: "NOTE" | "PAPER" = "NOTE") => {
    setSelectedDoc(doc);
    recordStudyAction(15);
    saveLastActivity({
      type: docType,
      id: doc.title,
      title: doc.title,
      subtitle: `${displayTitle}${activeSubject ? ` · ${activeSubject.name}` : ""}`,
      href: `/class/${encodeURIComponent(className)}?tab=study`,
      className,
      subject: activeSubject?.name,
    });
  };

  useEffect(() => {
    const fetchFavs = async () => {
      try {
        const res = await fetch('/api/interactions/favorites');
        if (res.ok) {
          const data = await res.json();
          const ids = new Set<string>();
          data.videos?.forEach((v: any) => ids.add(v.id));
          data.notes?.forEach((n: any) => ids.add(n.id));
          data.papers?.forEach((p: any) => ids.add(p.id));
          data.quizzes?.forEach((q: any) => ids.add(q.id));
          setFavoritedIds(ids);
        }
      } catch {}
    };
    fetchFavs();
  }, []);

  const toggleFavorite = async (id: string, type: 'VIDEO' | 'NOTE' | 'PAPER' | 'QUIZ', e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    
    const updated = new Set(favoritedIds);
    const isFav = updated.has(id);
    if (isFav) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setFavoritedIds(updated);

    try {
      const res = await fetch('/api/interactions/favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId: id, targetType: type })
      });
      if (res.status === 401) {
        alert('Please login to add to favorites');
        const reverted = new Set(favoritedIds);
        setFavoritedIds(reverted);
        window.location.href = '/login';
        return;
      }
      if (!res.ok) {
        const reverted = new Set(favoritedIds);
        setFavoritedIds(reverted);
      } else {
        window.dispatchEvent(new Event('bb_favorites_changed'));
        sessionStorage.removeItem('bb_favorites');
      }
    } catch {
      const reverted = new Set(favoritedIds);
      setFavoritedIds(reverted);
    }
  };

  // Quiz state
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [typedQuizAnswer, setTypedQuizAnswer] = useState("");
  const [quizScore, setQuizScore] = useState(0);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizHistory, setQuizHistory] = useState<Array<{ question: string; selected: string; correct: string; isCorrect: boolean }>>([]);
  const [quizMissedItems, setQuizMissedItems] = useState<MistakeQuestionItem[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(`completed_${className}`);
      if (saved) setCompletedItems(JSON.parse(saved));
    } catch {}

    if (className) {
      document.cookie = `selected_class=${encodeURIComponent(className)}; path=/; max-age=31536000; SameSite=Lax`;
      localStorage.setItem('selectedClass', className);
    }
  }, [className]);

  const toggleComplete = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const markingComplete = !completedItems[id];
    const updated = { ...completedItems, [id]: markingComplete };
    setCompletedItems(updated);
    if (markingComplete) recordStudyAction(20);
    try { localStorage.setItem(`completed_${className}`, JSON.stringify(updated)); } catch {}
  };

  const getYoutubeId = (url: string) => {
    const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([^&#?]{11})/);
    return match ? match[1] : null;
  };

  const getEmbedLink = (url: string) => {
    if (url.includes("drive.google.com/file/d/")) {
      return url.replace(/\/view(\?usp=sharing)?$/, "/preview");
    }
    return url;
  };

  const activeSubject = useMemo(() => subjects.find(s => s.id === selectedSubjectId) || null, [selectedSubjectId, subjects]);
  
  const activeChapter = useMemo(() => {
    if (selectedChapterId === "general") {
      return { id: "general", name: "Curriculum Resources", number: 0 };
    }
    return activeSubject?.chapters.find(c => c.id === selectedChapterId) || null;
  }, [selectedChapterId, activeSubject]);

  const getUnassignedCounts = (subject: Subject) => {
    const chapterIds = new Set(subject.chapters.map(c => c.id));
    const vids = subject.videos.filter(v => !v.chapterId || !chapterIds.has(v.chapterId)).length;
    const nts = subject.notes.filter(n => !n.chapterId || !chapterIds.has(n.chapterId)).length;
    const dps = subject.papers.filter(p => !p.chapterId || !chapterIds.has(p.chapterId)).length;
    const qzs = subject.quizzes.filter(q => !q.chapterId || !chapterIds.has(q.chapterId)).length;
    return { vids, nts, dps, qzs, total: vids + nts + dps + qzs };
  };

  const chapterContent = useMemo(() => {
    if (!activeSubject || !selectedChapterId) return { videos: [], notes: [], dpps: [], quizzes: [] };
    if (selectedChapterId === "general") {
      const chapterIds = new Set(activeSubject.chapters.map(c => c.id));
      return {
        videos: activeSubject.videos.filter(v => !v.chapterId || !chapterIds.has(v.chapterId)),
        notes: activeSubject.notes.filter(n => !n.chapterId || !chapterIds.has(n.chapterId)),
        dpps: activeSubject.papers.filter(p => !p.chapterId || !chapterIds.has(p.chapterId)),
        quizzes: activeSubject.quizzes.filter(q => !q.chapterId || !chapterIds.has(q.chapterId)),
      };
    }
    return {
      videos: activeSubject.videos.filter(v => v.chapterId === selectedChapterId),
      notes: activeSubject.notes.filter(n => n.chapterId === selectedChapterId),
      dpps: activeSubject.papers.filter(p => p.chapterId === selectedChapterId),
      quizzes: activeSubject.quizzes.filter(q => q.chapterId === selectedChapterId),
    };
  }, [activeSubject, selectedChapterId]);

  const stats = useMemo(() => {
    let videos = 0, notes = 0, papers = 0, quizzes = 0, completed = 0;
    subjects.forEach(s => {
      videos += s.videos.length;
      notes += s.notes.length;
      papers += s.papers.length;
      quizzes += s.quizzes.length;
    });
    Object.values(completedItems).forEach(v => { if (v) completed++; });
    const total = videos + notes + papers;
    const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { videos, notes, papers, quizzes, completed, total, progress };
  }, [subjects, completedItems]);

  const startQuiz = (quiz: Quiz) => {
    setActiveQuiz(quiz);
    setQuestionIndex(0);
    setSelectedOption(null);
    setTypedQuizAnswer("");
    setQuizScore(0);
    setQuizFinished(false);
    setQuizHistory([]);
    setQuizMissedItems([]);
  };

  const answerQuiz = (opt: string) => {
    if (selectedOption || !activeQuiz) return;
    const q = activeQuiz.questions[questionIndex];
    if (!q) return;
    setSelectedOption(opt);
    const correct = evaluateQuizAnswer(opt, q);
    const correctDisplay = resolveCorrectAnswerDisplay(q);
    if (correct) {
      setQuizScore(p => p + 1);
    } else {
      setQuizMissedItems(prev => [
        ...prev,
        {
          id: q.id,
          quizId: activeQuiz.id,
          quizTitle: activeQuiz.title,
          className,
          subject: activeSubject?.name || displayTitle,
          questionText: q.questionText,
          imageUrl: q.imageUrl,
          type: q.type,
          options: q.options,
          answer: q.answer,
          explanation: q.explanation,
          timeLimit: q.timeLimit,
          userAnswer: opt,
          missedAt: new Date().toISOString(),
        },
      ]);
    }
    setQuizHistory(p => [
      ...p,
      {
        question: q.questionText || `Q${questionIndex + 1}`,
        selected: opt,
        correct: correctDisplay,
        isCorrect: correct,
      },
    ]);
  };

  const nextQuestion = () => {
    if (!activeQuiz) return;
    setSelectedOption(null);
    setTypedQuizAnswer("");
    if (questionIndex + 1 < activeQuiz.questions.length) {
      setQuestionIndex(p => p + 1);
    } else {
      setQuizFinished(true);
      const total = activeQuiz.questions.length;
      const earned = Math.max(25, quizScore * 50);
      recordStudyAction(earned);
      if (quizMissedItems.length > 0) {
        recordMistakes(quizMissedItems);
      }
      try {
        const rawHistory = localStorage.getItem("bba_quiz_history");
        const parsed = rawHistory ? JSON.parse(rawHistory) : [];
        const attempt = {
          id: `${activeQuiz.id}_${Date.now()}`,
          quizId: activeQuiz.id,
          title: activeQuiz.title,
          className,
          subject: activeSubject?.name || displayTitle,
          score: quizScore,
          total,
          percentage: total > 0 ? Math.round((quizScore / total) * 100) : 0,
          xp: earned,
          completedAt: new Date().toISOString(),
        };
        const updated = [
          attempt,
          ...(Array.isArray(parsed) ? parsed.filter((h: any) => h.quizId !== activeQuiz.id) : []),
        ].slice(0, 15);
        localStorage.setItem("bba_quiz_history", JSON.stringify(updated));
      } catch {}
    }
  };

  const goToTab = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setSelectedSubjectId(null);
    setSelectedChapterId(null);
  };

  const pickFirstAvailableTab = (counts: {
    videos: number;
    notes: number;
    papers: number;
    quizzes: number;
  }): "videos" | "notes" | "practice" | "quiz" => {
    if (counts.videos > 0) return "videos";
    if (counts.notes > 0) return "notes";
    if (counts.papers > 0) return "practice";
    if (counts.quizzes > 0) return "quiz";
    return "videos";
  };

  // Handler for clicking on a stat card to jump straight to that resource type in Study
  const handleStatClick = (type: "videos" | "notes" | "practice" | "quiz") => {
    setActiveTab("study");
    setClassroomTab(type);
    if (subjects.length === 1) {
      setSelectedSubjectId(subjects[0].id);
      if (subjects[0].chapters.length === 0) {
        setSelectedChapterId("general");
      }
    }
  };

  const handleOpenSubject = (sub: Subject) => {
    setActiveTab("study");
    setSelectedSubjectId(sub.id);
    if (sub.chapters.length === 0) {
      setSelectedChapterId("general");
      setClassroomTab(
        pickFirstAvailableTab({
          videos: sub.videos.length,
          notes: sub.notes.length,
          papers: sub.papers.length,
          quizzes: sub.quizzes.length,
        })
      );
    } else {
      setSelectedChapterId(null);
    }
  };

  const renderClassroomResources = ({
    videos,
    notes,
    papers,
    quizzes,
    scopeLabel,
    isGeneralScope,
  }: {
    videos: VideoType[];
    notes: Note[];
    papers: QuestionPaper[];
    quizzes: Quiz[];
    scopeLabel: string;
    isGeneralScope: boolean;
  }) => {
    const counts = {
      videos: videos.length,
      notes: notes.length,
      papers: papers.length,
      quizzes: quizzes.length,
    };

    const tabMeta: Array<{
      id: "videos" | "notes" | "practice" | "quiz";
      label: string;
      icon: React.ReactNode;
      count: number;
    }> = [
      { id: "videos", label: "Videos", icon: <VideoIcon size={15} />, count: counts.videos },
      { id: "notes", label: "Notes", icon: <FileText size={15} />, count: counts.notes },
      { id: "practice", label: "Practice", icon: <BookOpen size={15} />, count: counts.papers },
      { id: "quiz", label: "Quiz", icon: <Trophy size={15} />, count: counts.quizzes },
    ];

    const populatedOtherTab = tabMeta.find((t) => t.id !== classroomTab && t.count > 0);
    const scopeNoun = isGeneralScope ? scopeLabel : "this chapter";

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: "1.15rem" }}>
        <div className={styles.subTabs} role="tablist" aria-label="Study resource types">
          {tabMeta.map((tab) => {
            const isSelected = classroomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`${styles.subTab} ${isSelected ? styles.subTabActive : ""}`}
                onClick={() => setClassroomTab(tab.id)}
              >
                {tab.icon}
                <span>{tab.label}</span>
                <span className={styles.subTabCount}>{tab.count}</span>
              </button>
            );
          })}
        </div>

        {classroomTab === "videos" && (
          <div className={styles.contentList}>
            {videos.length === 0 ? (
              <div className={styles.emptyStateFullSpan}>
                <EmptyState
                  icon={<VideoIcon size={28} />}
                  title={isGeneralScope ? "No Video Lectures Yet" : "No Videos in This Chapter"}
                  description={`Video lectures for ${scopeNoun} will appear here once published.`}
                  compact={true}
                  action={
                    populatedOtherTab ? (
                      <Button variant="outline" size="sm" onClick={() => setClassroomTab(populatedOtherTab.id)}>
                        View {populatedOtherTab.label} ({populatedOtherTab.count})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              videos.map((video) => {
                const ytId = getYoutubeId(video.youtubeLink);
                const thumb = ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : null;
                const done = !!completedItems[video.id];
                return (
                  <div
                    key={video.id}
                    className={`${styles.videoCard} ${done ? styles.videoCardDone : ""}`}
                    onClick={() => handleVideoClick(video)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleVideoClick(video);
                      }
                    }}
                  >
                    <div className={styles.videoThumb}>
                      <VideoThumbnail src={thumb} alt={video.title} />
                      <div className={styles.videoPlayOverlay}>
                        <Play size={16} fill="white" color="white" />
                      </div>
                    </div>
                    <div className={styles.videoInfo}>
                      <span className={styles.videoLabel}>Lecture {video.lectureNumber || 1}</span>
                      <h4 className={styles.videoTitle}>{video.title}</h4>
                    </div>
                    <button
                      type="button"
                      className={`${styles.favBtn} ${favoritedIds.has(video.id) ? styles.favBtnActive : ""}`}
                      onClick={(e) => toggleFavorite(video.id, "VIDEO", e)}
                      aria-label={favoritedIds.has(video.id) ? "Remove from Favorites" : "Add to Favorites"}
                      title={favoritedIds.has(video.id) ? "Remove from Favorites" : "Add to Favorites"}
                    >
                      <Heart
                        size={19}
                        fill={favoritedIds.has(video.id) ? "var(--error)" : "none"}
                        color={favoritedIds.has(video.id) ? "var(--error)" : "currentColor"}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      className={`${styles.checkBtn} ${done ? styles.checkBtnDone : ""}`}
                      onClick={(e) => toggleComplete(video.id, e)}
                      aria-label={done ? "Mark incomplete" : "Mark complete"}
                      title={done ? "Completed" : "Mark complete"}
                    >
                      <CheckCircle2 size={19} aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {classroomTab === "notes" && (
          <div className={styles.contentList}>
            {notes.length === 0 ? (
              <div className={styles.emptyStateFullSpan}>
                <EmptyState
                  icon={<FileText size={28} aria-hidden="true" />}
                  title={isGeneralScope ? "No Study Notes Yet" : "No Notes in This Chapter"}
                  description={`Structured notes and PDFs for ${scopeNoun} will appear here once uploaded.`}
                  compact={true}
                  action={
                    populatedOtherTab ? (
                      <Button variant="outline" size="sm" onClick={() => setClassroomTab(populatedOtherTab.id)}>
                        View {populatedOtherTab.label} ({populatedOtherTab.count})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              notes.map((note) => {
                const done = !!completedItems[note.id];
                return (
                  <div
                    key={note.id}
                    className={`${styles.docCard} ${done ? styles.docCardDone : ""}`}
                    onClick={() =>
                      handleOpenDoc(
                        { title: note.title, viewUrl: note.viewUrl, downloadUrl: note.downloadFile },
                        "NOTE"
                      )
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenDoc(
                          { title: note.title, viewUrl: note.viewUrl, downloadUrl: note.downloadFile },
                          "NOTE"
                        );
                      }
                    }}
                  >
                    <div className={styles.docIcon} style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                      <FileText size={18} aria-hidden="true" />
                    </div>
                    <div className={styles.docInfo}>
                      <h4>{note.title}</h4>
                      <span>Study Note · PDF</span>
                    </div>
                    <button
                      type="button"
                      className={`${styles.favBtn} ${favoritedIds.has(note.id) ? styles.favBtnActive : ""}`}
                      onClick={(e) => toggleFavorite(note.id, "NOTE", e)}
                      aria-label={favoritedIds.has(note.id) ? "Remove from Favorites" : "Add to Favorites"}
                      title={favoritedIds.has(note.id) ? "Remove from Favorites" : "Add to Favorites"}
                    >
                      <Heart
                        size={19}
                        fill={favoritedIds.has(note.id) ? "var(--error)" : "none"}
                        color={favoritedIds.has(note.id) ? "var(--error)" : "currentColor"}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      className={`${styles.checkBtn} ${done ? styles.checkBtnDone : ""}`}
                      onClick={(e) => toggleComplete(note.id, e)}
                      aria-label={done ? "Mark incomplete" : "Mark complete"}
                      title={done ? "Completed" : "Mark complete"}
                    >
                      <CheckCircle2 size={19} aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {classroomTab === "practice" && (
          <div className={styles.contentList}>
            {papers.length === 0 ? (
              <div className={styles.emptyStateFullSpan}>
                <EmptyState
                  icon={<BookOpen size={28} aria-hidden="true" />}
                  title="No Practice Papers Yet"
                  description={`Question papers and DPP worksheets for ${scopeNoun} will appear here once added.`}
                  compact={true}
                  action={
                    populatedOtherTab ? (
                      <Button variant="outline" size="sm" onClick={() => setClassroomTab(populatedOtherTab.id)}>
                        View {populatedOtherTab.label} ({populatedOtherTab.count})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              papers.map((dpp) => {
                const done = !!completedItems[dpp.id];
                return (
                  <div
                    key={dpp.id}
                    className={`${styles.docCard} ${done ? styles.docCardDone : ""}`}
                    onClick={() =>
                      handleOpenDoc(
                        { title: dpp.title, viewUrl: dpp.viewUrl, downloadUrl: dpp.downloadFile },
                        "PAPER"
                      )
                    }
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleOpenDoc(
                          { title: dpp.title, viewUrl: dpp.viewUrl, downloadUrl: dpp.downloadFile },
                          "PAPER"
                        );
                      }
                    }}
                  >
                    <div className={styles.docIcon} style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                      <BookOpen size={18} aria-hidden="true" />
                    </div>
                    <div className={styles.docInfo}>
                      <h4>{dpp.title}</h4>
                      <span>Practice Sheet · DPP</span>
                    </div>
                    <button
                      type="button"
                      className={`${styles.favBtn} ${favoritedIds.has(dpp.id) ? styles.favBtnActive : ""}`}
                      onClick={(e) => toggleFavorite(dpp.id, "PAPER", e)}
                      aria-label={favoritedIds.has(dpp.id) ? "Remove from Favorites" : "Add to Favorites"}
                      title={favoritedIds.has(dpp.id) ? "Remove from Favorites" : "Add to Favorites"}
                    >
                      <Heart
                        size={19}
                        fill={favoritedIds.has(dpp.id) ? "var(--error)" : "none"}
                        color={favoritedIds.has(dpp.id) ? "var(--error)" : "currentColor"}
                        aria-hidden="true"
                      />
                    </button>
                    <button
                      type="button"
                      className={`${styles.checkBtn} ${done ? styles.checkBtnDone : ""}`}
                      onClick={(e) => toggleComplete(dpp.id, e)}
                      aria-label={done ? "Mark incomplete" : "Mark complete"}
                      title={done ? "Completed" : "Mark complete"}
                    >
                      <CheckCircle2 size={19} aria-hidden="true" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        )}

        {classroomTab === "quiz" && (
          <div className={styles.contentList}>
            {quizzes.length === 0 ? (
              <div className={styles.emptyStateFullSpan}>
                <EmptyState
                  icon={<Trophy size={28} aria-hidden="true" />}
                  title="No Quizzes Available Yet"
                  description={`Interactive quizzes for ${scopeNoun} will appear here once published.`}
                  compact={true}
                  action={
                    populatedOtherTab ? (
                      <Button variant="outline" size="sm" onClick={() => setClassroomTab(populatedOtherTab.id)}>
                        View {populatedOtherTab.label} ({populatedOtherTab.count})
                      </Button>
                    ) : undefined
                  }
                />
              </div>
            ) : (
              quizzes.map((quiz) => (
                <div key={quiz.id} className={styles.quizRow}>
                  <div className={styles.quizIcon}>
                    <Trophy size={18} aria-hidden="true" />
                  </div>
                  <div className={styles.quizInfo}>
                    <h4>{quiz.title}</h4>
                    <span>
                      {quiz.questions.length} question{quiz.questions.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <button
                      type="button"
                      className={`${styles.favBtn} ${favoritedIds.has(quiz.id) ? styles.favBtnActive : ""}`}
                      onClick={(e) => toggleFavorite(quiz.id, "QUIZ", e)}
                      aria-label={favoritedIds.has(quiz.id) ? "Remove from Favorites" : "Add to Favorites"}
                      title={favoritedIds.has(quiz.id) ? "Remove from Favorites" : "Add to Favorites"}
                    >
                      <Heart
                        size={16}
                        fill={favoritedIds.has(quiz.id) ? "var(--error)" : "none"}
                        color={favoritedIds.has(quiz.id) ? "var(--error)" : "currentColor"}
                        aria-hidden="true"
                      />
                    </button>
                    <button type="button" className={styles.startQuizBtn} onClick={() => startQuiz(quiz)}>
                      Start Quiz
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    );
  };

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className={styles.appShell}>

      {/* ── UNIFIED SAAS WORKSPACE HEADER: Eliminates the duplicate banners ── */}
      <LearningWorkspaceHeader
        className={className}
        displayTitle={displayTitle}
        activeTab={activeTab}
        onTabChange={goToTab}
        onOpenClassSwitcher={() => setIsSwitcherOpen(true)}
        counts={{
          study: subjects.reduce((acc, s) => acc + s.chapters.length, 0) || subjects.length,
          premium: displayPremiumItems.length,
          notices: announcements.length,
        }}
      />

      {/* ── MAIN CONTENT AREA ── */}
      <main className={styles.appMain}>

        {/* ══════════════════════════════
            OVERVIEW TAB
        ══════════════════════════════ */}
        {activeTab === "home" && (
          <div className={`${styles.tabContent} ${styles.overviewTabContent}`}>

            {/* Quick Stats Grid — Navigable to Study Resources */}
            <section aria-label="Curriculum resources summary">
              <div className={styles.statsRow}>
                <div
                  className={`${styles.statCard} ${styles.statCardNavigable}`}
                  onClick={() => handleStatClick("videos")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && handleStatClick("videos")}
                  aria-label={`${stats.videos} Video Lectures. Click to open video lessons.`}
                >
                  <div className={styles.statIcon} style={{ color: 'var(--accent-text)' }}>
                    <VideoIcon size={26} aria-hidden="true" />
                  </div>
                  <div className={styles.statInfo}>
                    <strong>{stats.videos}</strong>
                    <span>Videos</span>
                  </div>
                </div>

                <div
                  className={`${styles.statCard} ${styles.statCardNavigable}`}
                  onClick={() => handleStatClick("notes")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && handleStatClick("notes")}
                  aria-label={`${stats.notes} Chapter Notes. Click to open study notes.`}
                >
                  <div className={styles.statIcon} style={{ color: 'var(--accent-text)' }}>
                    <FileText size={26} aria-hidden="true" />
                  </div>
                  <div className={styles.statInfo}>
                    <strong>{stats.notes}</strong>
                    <span>Notes</span>
                  </div>
                </div>

                <div
                  className={`${styles.statCard} ${styles.statCardNavigable}`}
                  onClick={() => handleStatClick("practice")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && handleStatClick("practice")}
                  aria-label={`${stats.papers} Board & Practice Papers. Click to open practice papers.`}
                >
                  <div className={styles.statIcon} style={{ color: 'var(--accent-text)' }}>
                    <BookOpen size={26} aria-hidden="true" />
                  </div>
                  <div className={styles.statInfo}>
                    <strong>{stats.papers}</strong>
                    <span>Practice Papers</span>
                  </div>
                </div>

                <div
                  className={`${styles.statCard} ${styles.statCardNavigable}`}
                  onClick={() => handleStatClick("quiz")}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && handleStatClick("quiz")}
                  aria-label={`${stats.quizzes} Practice Quizzes. Click to test knowledge.`}
                >
                  <div className={styles.statIcon} style={{ color: 'var(--accent-text)' }}>
                    <Trophy size={26} aria-hidden="true" />
                  </div>
                  <div className={styles.statInfo}>
                    <strong>{stats.quizzes}</strong>
                    <span>Quizzes</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Syllabus Mastery Progress Bar */}
            {stats.total > 0 && (
              <section
                aria-label="Class syllabus completion progress"
                style={{
                  background: "var(--surface)",
                  border: "1px solid var(--surface-border)",
                  borderRadius: "14px",
                  padding: "1rem 1.25rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.55rem",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.86rem", fontWeight: 700 }}>
                    <CheckCheck size={16} color="var(--brand-orange-text)" />
                    <span>{displayTitle} Syllabus Progress</span>
                  </div>
                  <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "var(--brand-orange-text)" }}>
                    {stats.completed} / {stats.total} completed ({stats.progress}%)
                  </span>
                </div>
                <div style={{ height: "7px", borderRadius: "999px", background: "var(--surface-highlight)", overflow: "hidden" }}>
                  <div
                    style={{
                      width: `${Math.min(100, stats.progress)}%`,
                      height: "100%",
                      borderRadius: "999px",
                      background: "var(--brand-orange)",
                      transition: "width 0.3s ease",
                    }}
                  />
                </div>
              </section>
            )}

            {/* Continue Learning — Only shown if actual progress exists */}
            {recentVideo && (
              <section className={styles.section} aria-label="Resume previous study session">
                <div className={styles.sectionHeader}>
                  <h3 className={styles.sectionTitle}>Continue Learning</h3>
                </div>
                <div
                  className={styles.continueCard}
                  onClick={() => {
                    router.push(getWatchLink({ id: recentVideo.video.id }));
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && router.push(getWatchLink({ id: recentVideo.video.id }))}
                >
                  <div className={styles.continueThumb}>
                    <VideoThumbnail
                      src={
                        getYoutubeId(recentVideo.video.youtubeLink)
                          ? `https://img.youtube.com/vi/${getYoutubeId(recentVideo.video.youtubeLink)}/mqdefault.jpg`
                          : null
                      }
                      alt={recentVideo.video.title}
                    />
                    <div className={styles.videoPlayOverlay} style={{ opacity: 1, background: "rgba(0, 0, 0, 0.25)" }}>
                      <Play size={20} fill="white" color="white" />
                    </div>
                  </div>
                  <div className={styles.continueInfo}>
                    <span className={styles.continueMeta}>
                      {recentVideo.subjectName} · Lecture {recentVideo.video.lectureNumber || 1}
                    </span>
                    <p className={styles.continueTitle}>{recentVideo.video.title}</p>
                  </div>
                  <ChevronRight size={22} className={styles.continueArrow} />
                </div>
              </section>
            )}

            {/* Your Subjects — Clean Discovery Grid */}
            <section className={styles.section} aria-label="Available subjects in class">
              <div className={styles.sectionHeader}>
                <div>
                  <h3 className={styles.sectionTitle}>Your Subjects</h3>
                  <p style={{ fontSize: '0.875rem', opacity: 0.7, margin: '0.2rem 0 0' }}>
                    {subjects.length === 1
                      ? `1 active subject in ${displayTitle}`
                      : `${subjects.length} active subjects available`}
                  </p>
                </div>
                {subjects.length > 3 && (
                  <button className={styles.seeAllBtn} onClick={() => goToTab("study")}>
                    See All Subjects
                  </button>
                )}
              </div>

              {subjects.length === 0 ? (
                <EmptyState
                  icon={<BookOpen size={32} />}
                  title="No Subjects Published Yet"
                  description={`Content and notes for ${displayTitle} are currently being prepared. Check back shortly or browse other classes.`}
                  action={
                    <Button variant="outline" size="sm" onClick={() => setIsSwitcherOpen(true)}>
                      Switch Class
                    </Button>
                  }
                />
              ) : (
                <div className={styles.subjectGrid}>
                  {subjects.map(sub => (
                    <SubjectCard
                      key={sub.id}
                      id={sub.id}
                      name={sub.name}
                      chaptersCount={sub.chapters.length}
                      notesCount={sub.notes.length}
                      videosCount={sub.videos.length}
                      papersCount={sub.papers.length}
                      quizzesCount={sub.quizzes.length}
                      onClick={() => handleOpenSubject(sub)}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Featured Premium Resource / Recommended Study Package */}
            {curriculumItems.length > 0 && (
              <section className={styles.section} aria-label="Featured premium course">
                <div className={styles.sectionHeader}>
                  <h3 className={styles.sectionTitle}>Recommended for {displayTitle}</h3>
                  <button className={styles.seeAllBtn} onClick={() => goToTab("premium")}>
                    View All in Store
                  </button>
                </div>
                <div className={styles.premiumGrid}>
                  {curriculumItems.slice(0, 3).map(item => (
                    <PremiumResourceCard
                      key={item.id}
                      item={item}
                      onOpen={handleOpenPremiumItem}
                      onInstantBuy={handleOpenPremiumItem}
                    />
                  ))}
                </div>
              </section>
            )}

          </div>
        )}

        {/* ══════════════════════════════
            STUDY TAB
        ══════════════════════════════ */}
        {activeTab === "study" && (
          <div className={styles.tabContent}>

            {/* LEVEL 1: Subject list */}
            {!selectedSubjectId && (
              <>
                <div className={styles.pageHeading}>
                  <h2>Curriculum & Subjects</h2>
                  <p>
                    {subjects.length > 0
                      ? `Select a subject to explore chapter notes, board papers, and video lectures.`
                      : `No study materials uploaded for ${displayTitle} yet.`}
                  </p>
                </div>

                {subjects.length === 0 ? (
                  <EmptyState
                    icon={<BookOpen size={36} />}
                    title="No Curriculum Uploaded Yet"
                    description={`No syllabus resources or subjects have been configured for ${displayTitle} yet. You can check back soon or switch to another class.`}
                    compact={true}
                    action={
                      <Button variant="primary" onClick={() => setIsSwitcherOpen(true)}>
                        <GraduationCap size={16} /> Switch Class
                      </Button>
                    }
                  />
                ) : (
                  <div className={styles.subjectGrid}>
                    {subjects.map(sub => (
                      <SubjectCard
                        key={sub.id}
                        id={sub.id}
                        name={sub.name}
                        chaptersCount={sub.chapters.length}
                        notesCount={sub.notes.length}
                        videosCount={sub.videos.length}
                        papersCount={sub.papers.length}
                        quizzesCount={sub.quizzes.length}
                        onClick={() => handleOpenSubject(sub)}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {/* LEVEL 2: Chapter list (or direct content if 0 chapters) */}
            {selectedSubjectId && !selectedChapterId && activeSubject && (
              <>
                <div className={styles.breadcrumb}>
                  <button className={styles.breadcrumbBack} onClick={() => setSelectedSubjectId(null)}>
                    <ChevronLeft size={16} /> All Subjects
                  </button>
                  <span>{activeSubject.name}</span>
                </div>

                <div className={styles.pageHeading}>
                  <h2>{activeSubject.name}</h2>
                  <p>
                    {activeSubject.chapters.length > 0
                      ? "Select a chapter below to access specific lectures and notes"
                      : "Core curriculum notes, practice sheets, and video lectures"}
                  </p>
                </div>

                {/* If the subject has chapters, display chapters + general resources */}
                {activeSubject.chapters.length > 0 ? (
                  <div className={styles.chapterList}>
                    {/* General / Unassigned Resources virtual chapter */}
                    {(() => {
                      const counts = getUnassignedCounts(activeSubject);
                      if (counts.total === 0) return null;
                      return (
                        <div
                          className={styles.chapterRow}
                          onClick={() => {
                            setSelectedChapterId("general");
                            setClassroomTab(
                              pickFirstAvailableTab({
                                videos: counts.vids,
                                notes: counts.nts,
                                papers: counts.dps,
                                quizzes: counts.qzs,
                              })
                            );
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedChapterId("general");
                              setClassroomTab(
                                pickFirstAvailableTab({
                                  videos: counts.vids,
                                  notes: counts.nts,
                                  papers: counts.dps,
                                  quizzes: counts.qzs,
                                })
                              );
                            }
                          }}
                        >
                          <div className={styles.chapterNum} style={{ background: "var(--surface-highlight)", color: "var(--secondary)" }}>
                            #
                          </div>
                          <div className={styles.chapterInfo}>
                            <h4>General / Curriculum Resources</h4>
                            <div className={styles.chapterMeta}>
                              {counts.vids > 0 && <span><VideoIcon size={12} /> {counts.vids}</span>}
                              {counts.nts > 0 && <span><FileText size={12} /> {counts.nts}</span>}
                              {counts.dps > 0 && <span><BookOpen size={12} /> {counts.dps}</span>}
                              {counts.qzs > 0 && <span><Trophy size={12} /> {counts.qzs}</span>}
                            </div>
                          </div>
                          <ChevronRight size={18} className={styles.rowArrow} />
                        </div>
                      );
                    })()}

                    {activeSubject.chapters.map(chap => {
                      const vids = activeSubject.videos.filter(v => v.chapterId === chap.id).length;
                      const nts  = activeSubject.notes.filter(n => n.chapterId === chap.id).length;
                      const dps  = activeSubject.papers.filter(p => p.chapterId === chap.id).length;
                      const qzs  = activeSubject.quizzes.filter(q => q.chapterId === chap.id).length;
                      return (
                        <div
                          key={chap.id}
                          className={styles.chapterRow}
                          onClick={() => {
                            setSelectedChapterId(chap.id);
                            setClassroomTab(
                              pickFirstAvailableTab({ videos: vids, notes: nts, papers: dps, quizzes: qzs })
                            );
                          }}
                          role="button"
                          tabIndex={0}
                          onKeyDown={e => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedChapterId(chap.id);
                              setClassroomTab(
                                pickFirstAvailableTab({ videos: vids, notes: nts, papers: dps, quizzes: qzs })
                              );
                            }
                          }}
                        >
                          <div className={styles.chapterNum} style={{ background: "var(--accent-soft)", color: "var(--accent-text)" }}>
                            {chap.number}
                          </div>
                          <div className={styles.chapterInfo}>
                            <h4>{chap.name}</h4>
                            <div className={styles.chapterMeta}>
                              {vids > 0 && <span><VideoIcon size={12} /> {vids}</span>}
                              {nts > 0 && <span><FileText size={12} /> {nts}</span>}
                              {dps > 0 && <span><BookOpen size={12} /> {dps}</span>}
                              {qzs > 0 && <span><Trophy size={12} /> {qzs}</span>}
                            </div>
                          </div>
                          <ChevronRight size={18} className={styles.rowArrow} />
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  renderClassroomResources({
                    videos: activeSubject.videos,
                    notes: activeSubject.notes,
                    papers: activeSubject.papers,
                    quizzes: activeSubject.quizzes,
                    scopeLabel: activeSubject.name,
                    isGeneralScope: true,
                  })
                )}
              </>
            )}

            {/* LEVEL 3: Chapter content (when chapter selected) */}
            {selectedSubjectId && selectedChapterId && activeSubject && activeChapter && (
              <>
                <div className={styles.breadcrumb}>
                  <button
                    type="button"
                    className={styles.breadcrumbBack}
                    onClick={() => {
                      if (activeSubject.chapters.length === 0) {
                        setSelectedSubjectId(null);
                        setSelectedChapterId(null);
                      } else {
                        setSelectedChapterId(null);
                      }
                    }}
                  >
                    <ChevronLeft size={16} />
                    <span>{activeSubject.chapters.length === 0 ? "All Subjects" : activeSubject.name}</span>
                  </button>
                  {activeSubject.chapters.length === 0 && (
                    <>
                      <span aria-hidden="true">/</span>
                      <span>{activeSubject.name}</span>
                    </>
                  )}
                </div>

                <div className={styles.chapterBanner}>
                  <span className={styles.chapterBannerNum}>
                    {activeChapter.id === "general" ? activeSubject.name : `Chapter ${activeChapter.number}`}
                  </span>
                  <h3 className={styles.chapterBannerTitle}>{activeChapter.name}</h3>
                  <div className={styles.chapterBannerMeta}>
                    <span className={styles.chapterBannerBadge}>
                      <VideoIcon size={12} aria-hidden="true" />
                      <span>{chapterContent.videos.length} Videos</span>
                    </span>
                    <span className={styles.chapterBannerBadge}>
                      <FileText size={12} aria-hidden="true" />
                      <span>{chapterContent.notes.length} Notes</span>
                    </span>
                    <span className={styles.chapterBannerBadge}>
                      <BookOpen size={12} aria-hidden="true" />
                      <span>{chapterContent.dpps.length} Papers</span>
                    </span>
                    <span className={styles.chapterBannerBadge}>
                      <Trophy size={12} aria-hidden="true" />
                      <span>{chapterContent.quizzes.length} Quizzes</span>
                    </span>
                  </div>
                </div>

                {renderClassroomResources({
                  videos: chapterContent.videos,
                  notes: chapterContent.notes,
                  papers: chapterContent.dpps,
                  quizzes: chapterContent.quizzes,
                  scopeLabel: activeChapter.id === "general" ? activeSubject.name : activeChapter.name,
                  isGeneralScope: activeChapter.id === "general",
                })}
              </>
            )}

          </div>
        )}

        {/* ══════════════════════════════
            PREMIUM TAB
        ══════════════════════════════ */}
        {activeTab === "premium" && (
          <div className={styles.tabContent}>
            <div className={styles.pageHeading}>
              <h2>Premium Study Material</h2>
              <p>Verified board notes, solved question papers, and full video courses</p>
            </div>

            {/* Category Filter Pills */}
            <div className={styles.premiumFilterBar} role="tablist" aria-label="Premium resource categories">
              <button
                type="button"
                className={`${styles.premiumFilterPill} ${premiumFilter === 'all' ? styles.premiumFilterPillActive : ''}`}
                onClick={() => setPremiumFilter('all')}
                role="tab"
                aria-selected={premiumFilter === 'all'}
              >
                All Resources
              </button>
              <button
                type="button"
                className={`${styles.premiumFilterPill} ${premiumFilter === 'NOTE' ? styles.premiumFilterPillActive : ''}`}
                onClick={() => setPremiumFilter('NOTE')}
                role="tab"
                aria-selected={premiumFilter === 'NOTE'}
              >
                <FileText size={14} />
                Detailed Notes
              </button>
              <button
                type="button"
                className={`${styles.premiumFilterPill} ${premiumFilter === 'PYQ' ? styles.premiumFilterPillActive : ''}`}
                onClick={() => setPremiumFilter('PYQ')}
                role="tab"
                aria-selected={premiumFilter === 'PYQ'}
              >
                <Award size={14} />
                Solved Board PYQs
              </button>
              <button
                type="button"
                className={`${styles.premiumFilterPill} ${premiumFilter === 'COURSE' ? styles.premiumFilterPillActive : ''}`}
                onClick={() => setPremiumFilter('COURSE')}
                role="tab"
                aria-selected={premiumFilter === 'COURSE'}
              >
                <Sparkles size={14} />
                Video Courses
              </button>
            </div>

            {/* Primary Section: Curriculum Premium Packages for this class */}
            {filteredCurriculumItems.length > 0 ? (
              <div className={styles.premiumGrid}>
                {filteredCurriculumItems.map(item => (
                  <PremiumResourceCard
                    key={item.id}
                    item={item}
                    onOpen={handleOpenPremiumItem}
                    onInstantBuy={handleOpenPremiumItem}
                  />
                ))}
              </div>
            ) : curriculumItems.length === 0 ? (
              <EmptyState
                icon={<Star size={30} />}
                title={`No Premium Packages for ${displayTitle} Yet`}
                description={`Premium packages for ${displayTitle} are currently being prepared. In the meantime, explore the available free curriculum materials or practical skill courses below.`}
                compact={true}
                action={
                  <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                    <Button variant="primary" size="sm" onClick={() => goToTab("study")}>
                      <BookOpen size={15} /> Explore Free Study Material
                    </Button>
                    {skillRecommendations.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const el = document.getElementById('skill-recommendations');
                          if (el) el.scrollIntoView({ behavior: 'smooth' });
                        }}
                      >
                        <Sparkles size={15} /> View Skill Courses
                      </Button>
                    )}
                  </div>
                }
              />
            ) : (
              <EmptyState
                icon={<Star size={30} />}
                title="No Matching Resources"
                description={`No resources found matching the selected category. Try selecting 'All Resources'.`}
                compact={true}
                action={
                  <Button variant="outline" size="sm" onClick={() => setPremiumFilter('all')}>
                    View All Resources
                  </Button>
                }
              />
            )}

            {/* Secondary Section: Cross-Category Skill Recommendations (Cleanly Labeled) */}
            {filteredSkillItems.length > 0 && (
              <div className={styles.crossCategoryWrapper} id="skill-recommendations">
                <div className={styles.crossCategoryHeader}>
                  <h3 className={styles.crossCategoryTitle}>
                    <Sparkles size={18} style={{ color: 'var(--accent-text)' }} aria-hidden="true" /> Recommended Skill &amp; AI Courses
                  </h3>
                  <p className={styles.crossCategorySub}>
                    Complement your school curriculum with practical mastery in artificial intelligence, programming, and productivity tools.
                  </p>
                </div>

                <div className={styles.premiumGrid}>
                  {filteredSkillItems.map(item => (
                    <PremiumResourceCard
                      key={item.id}
                      item={item}
                      onOpen={handleOpenPremiumItem}
                      onInstantBuy={handleOpenPremiumItem}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════
            NOTICES TAB
        ══════════════════════════════ */}
        {activeTab === "notices" && (
          <div className={styles.tabContent}>
            <div className={styles.pageHeading}>
              <h2>Notices & Announcements</h2>
              <p>Official curriculum updates, exam schedules, and teacher notes for {displayTitle}</p>
            </div>

            {announcements.length === 0 ? (
              <EmptyState
                icon={<Bell size={30} />}
                title="No Active Notices"
                description={`There are currently no new announcements or routine updates for ${displayTitle}. New updates will appear here automatically.`}
                compact={true}
              />
            ) : (
              <div className={styles.noticeFeed}>
                {announcements.map(notice => (
                  <NoticeCard key={notice.id} notice={notice} />
                ))}
              </div>
            )}
          </div>
        )}

      </main>

      {/* ══════════════════════════════
          MODAL: DOCUMENT VIEWER
      ══════════════════════════════ */}
      {selectedDoc && (
        <div className={styles.modalBackdrop} onClick={() => setSelectedDoc(null)}>
          <div className={styles.docModal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow}>Document Viewer</span>
                <h3 className={styles.modalTitle}>{selectedDoc.title}</h3>
              </div>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                <button
                  type="button"
                  onClick={() => handleDownload(selectedDoc.downloadUrl || selectedDoc.viewUrl, `${selectedDoc.title}.pdf`)}
                  className={styles.downloadBtn}
                  style={{ border: 'none', cursor: 'pointer', fontFamily: 'inherit' }}
                >
                  <Download size={15} /> PDF
                </button>
                <button className={styles.modalClose} onClick={() => setSelectedDoc(null)} aria-label="Close document">
                  <X size={20} />
                </button>
              </div>
            </div>
            <div className={styles.docEmbed}>
              <iframe src={getEmbedLink(selectedDoc.viewUrl)} title={selectedDoc.title} allow="autoplay" />
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════
          MODAL: PACKAGE RESOURCES (UNLOCKED)
      ══════════════════════════════ */}
      {selectedPackageDetail && (
        <div className={styles.modalBackdrop} onClick={() => setSelectedPackageDetail(null)}>
          <div className={styles.quizModal} onClick={e => e.stopPropagation()} style={{ maxWidth: '640px', width: '90%' }}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow} style={{ color: 'var(--success)' }}>Unlocked package</span>
                <h3 className={styles.modalTitle}>{selectedPackageDetail.title}</h3>
              </div>
              <button className={styles.modalClose} onClick={() => setSelectedPackageDetail(null)} aria-label="Close modal">
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.quizBody} style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p style={{ opacity: 0.8, fontSize: '0.9rem', margin: 0 }}>{selectedPackageDetail.description}</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.5rem' }}>
                <h4 style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--secondary)', margin: 0 }}>
                  Package Contents ({selectedPackageDetail.contents?.length || 0})
                </h4>

                {(!selectedPackageDetail.contents || selectedPackageDetail.contents.length === 0) ? (
                  <p style={{ opacity: 0.5, fontSize: '0.85rem' }}>Resource files will be listed here soon.</p>
                ) : (
                  selectedPackageDetail.contents.map((content: any) => (
                    <div
                      key={content.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '0.85rem 1rem',
                        borderRadius: 'var(--radius-md)',
                        background: 'var(--surface-highlight)',
                        border: '1px solid var(--surface-border)',
                        gap: '0.75rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                        {content.contentType === 'VIDEO' ? <VideoIcon size={18} style={{ color: 'var(--accent-text)' }} aria-hidden="true" /> : <FileText size={18} style={{ color: 'var(--accent-text)' }} aria-hidden="true" />}
                        <div style={{ minWidth: 0 }}>
                          <h5 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{content.title}</h5>
                          {content.description && <p style={{ fontSize: '0.78rem', opacity: 0.6, margin: 0 }}>{content.description}</p>}
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                        {content.viewUrl && (
                          <button
                            className="btn-primary"
                            style={{ padding: '0.4rem 0.75rem', fontSize: '0.78rem', fontWeight: 600 }}
                            onClick={() => {
                              setSelectedPackageDetail(null);
                              setSelectedDoc({ title: content.title, viewUrl: content.viewUrl, downloadUrl: content.downloadUrl || '#' });
                            }}
                          >
                            View PDF
                          </button>
                        )}
                        {content.youtubeLink && (
                          <button
                            className="btn-primary"
                            style={{ padding: '0.4rem 0.75rem', fontSize: '0.78rem', fontWeight: 600 }}
                            onClick={() => {
                              const targetUrl = getWatchLink({
                                premiumId: selectedPackageDetail.id,
                                contentId: content.id,
                              });
                              setSelectedPackageDetail(null);
                              router.push(targetUrl);
                            }}
                          >
                            Watch
                          </button>
                        )}
                        {content.downloadUrl && (
                          <a
                            href={content.downloadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '0.4rem',
                              borderRadius: 'var(--radius-xs)',
                              border: '1px solid var(--surface-border)',
                              color: 'var(--foreground)'
                            }}
                          >
                            <Download size={14} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: INLINE CHECKOUT */}
      {checkoutItem && (
        <div className={styles.modalBackdrop} onClick={() => setCheckoutItem(null)}>
          <div className={styles.quizModal} onClick={e => e.stopPropagation()} style={{ maxWidth: '520px', width: '90%' }}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow} style={{ color: "var(--accent-text)" }}>Checkout</span>
                <h3 className={styles.modalTitle}>{checkoutItem.title}</h3>
              </div>
              <button className={styles.modalClose} onClick={() => setCheckoutItem(null)} aria-label="Close modal">
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.quizBody} style={{ padding: '1.25rem' }}>
              {checkoutStep === 'details' && (
                <form onSubmit={handleAuthorizePayment} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ background: 'var(--surface-highlight)', padding: '1rem', borderRadius: '8px', fontSize: '0.9rem' }}>
                    <div style={{ fontWeight: 800, marginBottom: '0.5rem' }}>{checkoutItem.title}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                      <span>Type:</span>
                      <span style={{ textTransform: 'uppercase', fontWeight: 700 }}>{checkoutItem.type}</span>
                    </div>
                    {checkoutItem.originalPrice && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                        <span>Original Listing:</span>
                        <span style={{ textDecoration: 'line-through' }}>₹{checkoutItem.originalPrice.toFixed(2)}</span>
                      </div>
                    )}
                    <hr style={{ margin: '0.5rem 0', borderColor: 'var(--surface-border)' }} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800 }}>
                      <span>Total Payable:</span>
                      <span>₹{checkoutItem.price.toFixed(2)}</span>
                    </div>
                  </div>

                  <div className={styles.payTabs} style={{ display: 'flex', gap: '0.5rem' }}>
                    <button type="button" className={`${styles.payTab} ${payTab === 'card' ? styles.payTabActive : ''}`} onClick={() => setPayTab('card')} style={{ flex: 1, padding: '0.6rem', borderRadius: '6px', cursor: 'pointer' }}>
                      <FaCreditCard size={11} style={{ marginRight: '0.3rem' }} /> Credit/Debit Card
                    </button>
                    <button type="button" className={`${styles.payTab} ${payTab === 'upi' ? styles.payTabActive : ''}`} onClick={() => setPayTab('upi')} style={{ flex: 1, padding: '0.6rem', borderRadius: '6px', cursor: 'pointer' }}>
                      <FaMobileAlt size={11} style={{ marginRight: '0.3rem' }} /> Simulated UPI
                    </button>
                  </div>

                  {payTab === 'card' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                      <div className={styles.formGroup}>
                        <label className={styles.formLabel}>CARD NUMBER (Simulated)</label>
                        <input type="text" maxLength={19} value={cardNumber} onChange={e => setCardNumber(e.target.value.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 '))} placeholder="4111 2222 3333 4444" className={styles.formInput} required />
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>EXPIRY</label>
                          <input type="text" maxLength={5} value={cardExpiry} onChange={e => setCardExpiry(e.target.value.replace(/\D/g, '').replace(/^(\d{2})(?=\d)/g, '$1/'))} placeholder="MM/YY" className={styles.formInput} required />
                        </div>
                        <div className={styles.formGroup}>
                          <label className={styles.formLabel}>CVV</label>
                          <input type="password" maxLength={3} value={cardCvv} onChange={e => setCardCvv(e.target.value.replace(/\D/g, ''))} placeholder="***" className={styles.formInput} required />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className={styles.formGroup}>
                      <label className={styles.formLabel}>UPI ID (Simulated)</label>
                      <input type="text" value={upiId} onChange={e => setUpiId(e.target.value)} placeholder="student@okaxis" className={styles.formInput} required />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isPurchasing}
                    className="btn-primary"
                    style={{ padding: '0.85rem', width: '100%', fontWeight: 800, marginTop: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}
                  >
                    <FaShieldAlt /> Authorize Simulated Payment <FaChevronRight size={10} />
                  </button>
                </form>
              )}

              {checkoutStep === 'processing' && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', padding: '2rem 0' }}>
                  <div className={styles.spinner} />
                  <span style={{ fontWeight: 600 }}>{loaderMessage}</span>
                  <span style={{ opacity: 0.5, fontSize: '0.8rem' }}>Please do not close this window.</span>
                </div>
              )}

              {checkoutStep === 'success' && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', padding: '1rem 0', textAlign: 'center' }}>
                  <Award size={48} style={{ color: 'var(--success)' }} aria-hidden="true" />
                  <h4>Access Unlocked!</h4>
                  <p>Your purchase is complete! Access to <strong>{checkoutItem.title}</strong> is now unlocked.</p>
                  <button
                    className="btn-primary"
                    style={{ padding: '0.8rem 1.5rem', marginTop: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, width: '100%', justifyContent: 'center' }}
                    onClick={() => {
                      const itemToOpen = checkoutItem;
                      setCheckoutItem(null);
                      handleOpenPremiumItem({ ...itemToOpen, unlocked: true });
                    }}
                  >
                    <BookOpen size={16} aria-hidden="true" /> Open Package Resources <ChevronRight size={14} aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: QUIZ PLAYER */}
      {activeQuiz && (
        <div className={styles.modalBackdrop}>
          <div className={styles.quizModal} onClick={e => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <div>
                <span className={styles.modalEyebrow} style={{ color: "var(--accent-text)" }}>Practice Quiz</span>
                <h3 className={styles.modalTitle}>{activeQuiz.title}</h3>
              </div>
              <button className={styles.modalClose} onClick={() => setActiveQuiz(null)} aria-label="Close quiz player">
                <X size={20} aria-hidden="true" />
              </button>
            </div>

            <div className={styles.quizBody}>
              {!quizFinished ? (
                <>
                  <div className={styles.quizMeta}>
                    <span>Q {questionIndex + 1} / {activeQuiz.questions.length}</span>
                  </div>
                  <div className={styles.quizProgressBar}>
                    <div className={styles.quizProgressFill} style={{ width: `${(questionIndex / activeQuiz.questions.length) * 100}%` }} />
                  </div>

                  <p className={styles.quizQuestion}>{activeQuiz.questions[questionIndex].questionText}</p>

                  {activeQuiz.questions[questionIndex].imageUrl && (
                    <div style={{ marginBottom: "1rem", borderRadius: "var(--radius-md)", overflow: "hidden", border: "1px solid var(--surface-border)", background: "var(--surface-card)", display: "flex", justifyContent: "center", padding: "0.5rem" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeQuiz.questions[questionIndex].imageUrl!}
                        alt="Question visual"
                        style={{ maxWidth: "100%", maxHeight: "200px", objectFit: "contain", borderRadius: "6px" }}
                      />
                    </div>
                  )}

                  {activeQuiz.questions[questionIndex].type === "MCQ" ? (
                    <div className={styles.quizOptions}>
                      {parseMcqOptions(activeQuiz.questions[questionIndex].options).map((opt, idx) => {
                        const letter = String.fromCharCode(65 + idx);
                        const qItem = activeQuiz.questions[questionIndex];
                        const correctIdx = resolveCorrectOptionIndex(qItem);
                        const isSelected = selectedOption === opt;
                        const isCorrectOpt = correctIdx >= 0 ? idx === correctIdx : evaluateQuizAnswer(opt, qItem);
                        let cls = styles.quizOption;
                        if (selectedOption) {
                          if (isSelected) cls += isCorrectOpt ? ` ${styles.quizOptCorrect}` : ` ${styles.quizOptWrong}`;
                          else if (isCorrectOpt) cls += ` ${styles.quizOptShow}`;
                          else cls += ` ${styles.quizOptDim}`;
                        }
                        return (
                          <button key={idx} className={cls} disabled={!!selectedOption} onClick={() => answerQuiz(opt)}>
                            <span className={styles.quizLetter}>{letter}</span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (typedQuizAnswer.trim() && !selectedOption) {
                          answerQuiz(typedQuizAnswer.trim());
                        }
                      }}
                      style={{ display: "flex", gap: "0.5rem", marginBottom: "0.75rem" }}
                    >
                      <input
                        type="text"
                        value={typedQuizAnswer}
                        onChange={(e) => setTypedQuizAnswer(e.target.value)}
                        disabled={!!selectedOption}
                        placeholder="Type your answer..."
                        className={styles.formInput}
                        style={{ flex: 1 }}
                      />
                      {!selectedOption && (
                        <button type="submit" disabled={!typedQuizAnswer.trim()} className={styles.nextBtn} style={{ marginTop: 0, width: "auto", padding: "0 1.25rem" }}>
                          Check
                        </button>
                      )}
                    </form>
                  )}

                  {selectedOption && (() => {
                    const qItem = activeQuiz.questions[questionIndex];
                    const isAnsCorrect = evaluateQuizAnswer(selectedOption, qItem);
                    const correctText = resolveCorrectAnswerDisplay(qItem);
                    return (
                      <>
                        <div className={`${styles.quizFeedback} ${isAnsCorrect ? styles.quizFeedbackOk : styles.quizFeedbackWrong}`}>
                          {isAnsCorrect ? (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                              <CheckCircle2 size={16} /> Correct!
                            </span>
                          ) : (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                                <XCircle size={16} aria-hidden="true" /> Incorrect. Correct answer: {correctText}
                              </span>
                            )}
                          </div>
                          {qItem.explanation && (
                            <div className={styles.quizExplain}>
                              <strong>Explanation:</strong>
                              <p>{qItem.explanation}</p>
                            </div>
                          )}
                          <button className={styles.nextBtn} onClick={nextQuestion}>
                            {questionIndex + 1 === activeQuiz.questions.length ? "Finish" : "Next question"}
                          </button>
                        </>
                      );
                    })()}
                  </>
                ) : (
                  <div className={styles.quizResult}>
                    <Award size={48} style={{ color: 'var(--warning)' }} aria-hidden="true" />
                  <h3>Quiz Complete!</h3>
                  <div className={styles.quizScore}>{quizScore} / {activeQuiz.questions.length}</div>
                  <div className={styles.quizReview}>
                    {quizHistory.map((r, i) => (
                      <div key={i} className={`${styles.quizReviewItem} ${r.isCorrect ? styles.reviewOk : styles.reviewWrong}`}>
                        <span>{r.isCorrect ? <CheckCircle2 size={14} /> : <XCircle size={14} />}</span>
                        <div>
                          <p>{r.question}</p>
                          <span>Your answer: {r.selected}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className={styles.quizActions}>
                    <button className={styles.retryBtn} onClick={() => startQuiz(activeQuiz)}>Retry</button>
                    <button className={styles.enrollBtn} onClick={() => setActiveQuiz(null)}>Done</button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Class Switcher Modal */}
      <ClassSwitcherModal 
        isOpen={isSwitcherOpen} 
        onClose={() => setIsSwitcherOpen(false)} 
        currentClass={className}
      />

    </div>
  );
}
