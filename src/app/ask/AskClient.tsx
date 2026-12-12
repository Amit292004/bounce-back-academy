'use client';

import { useState, useRef, useEffect, useCallback, useMemo, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import {
  Bot,
  Send,
  Square,
  Mic,
  Search,
  Trash2,
  Bookmark,
  Copy,
  Check,
  RotateCcw,
  Volume2,
  VolumeX,
  SlidersHorizontal,
  ArrowLeft,
  BookOpen,
  Lightbulb,
  ListOrdered,
  CheckCircle2,
  Compass,
  Atom,
  Calculator,
  GraduationCap,
  Plus,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowRight,
  AlertCircle,
  Printer,
  Maximize2,
  Minimize2,
  Zap,
  Target,
  ChevronDown,
  X
} from 'lucide-react';
import ThemeToggle from '@/components/ThemeToggle';
import { fetchPublicList, fetchStudentMe } from '@/lib/clientCache';
import { recordStudyAction, saveLastActivity } from '@/lib/studyProgress';
import styles from './ask.module.css';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  id: string;
}

interface SavedSession {
  id: string;
  title: string;
  examType: string;
  savedAt: string;
  messages: { id: string; role: 'user' | 'assistant'; content: string }[];
}

interface Subject {
  id: string;
  name: string;
}

const EXAM_TYPES = ['General', 'NBSE', 'CBSE', 'JEE', 'NEET', 'CUET'];
const CLASS_LEVELS = ['All Classes', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12'];

const DIFFICULTY_LEVELS = [
  { id: 'basic', label: 'Foundational', desc: 'Step-by-step conceptual basics' },
  { id: 'standard', label: 'Standard', desc: 'Balanced board & exam preparation' },
  { id: 'advanced', label: 'Advanced', desc: 'Rigorous competitive depth' },
];

const LANGUAGES = [
  { id: 'english', label: 'English' },
  { id: 'hinglish', label: 'Hinglish' },
  { id: 'hindi', label: 'Hindi' },
];

interface StarterPrompt {
  id: string;
  category: string;
  title: string;
  question: string;
  icon: typeof Calculator;
}

const STARTER_PROMPTS: StarterPrompt[] = [
  {
    id: 'math',
    category: 'Mathematics',
    title: 'Calculus & Derivations',
    question: 'Find the integral of (x² + 1) / (x⁴ + 1) dx with complete algebraic substitution steps.',
    icon: Calculator,
  },
  {
    id: 'science',
    category: 'Sciences',
    title: 'Principles & Physical Laws',
    question: 'Derive the kinematic equation v² = u² + 2as using calculus and state its physical conditions.',
    icon: Atom,
  },
  {
    id: 'humanities',
    category: 'Social Science & Commerce',
    title: 'Concepts & Economic Analysis',
    question: 'Explain the circular flow of income in a macroeconomy with injections, leakages, and equilibrium.',
    icon: BookOpen,
  },
  {
    id: 'exam',
    category: 'Exam Strategy',
    title: 'Board & Competitive Scoring',
    question: 'How should I structure 5-mark answers in board examinations to guarantee maximum step marks?',
    icon: GraduationCap,
  },
];


const HISTORY_KEY = 'bba_chat_history';

function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}

function loadHistory(): SavedSession[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]');
  } catch {
    return [];
  }
}

function saveHistory(sessions: SavedSession[]) {
  localStorage.setItem(HISTORY_KEY, JSON.stringify(sessions.slice(0, 25)));
}

function escapeHtmlEntities(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripThinkingTags(raw: string): string {
  // Strip completed <think>...</think> blocks and any trailing incomplete <think>... during streaming
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/<think>[\s\S]*$/gi, '')
    .trimStart();
}

/**
 * Publication-grade renderer using KaTeX for formulas and sanitized markdown for code/text
 */
function renderCleanMarkdown(text: string): string {
  const placeholders: string[] = [];
  const stashHtml = (html: string) => {
    const token = `@@BBAHTML${placeholders.length}@@`;
    placeholders.push(html);
    return token;
  };

  const renderMath = (math: string, displayMode: boolean) => {
    try {
      const rendered = katex.renderToString(math.trim(), { displayMode, throwOnError: false });
      return displayMode
        ? stashHtml(`<div class="${styles.katexBlock}">${rendered}</div>`)
        : stashHtml(rendered);
    } catch {
      return displayMode
        ? stashHtml(`<div class="${styles.katexBlock}"><code>${escapeHtmlEntities(math.trim())}</code></div>`)
        : stashHtml(`<span class="${styles.mathExpr}">${escapeHtmlEntities(math.trim())}</span>`);
    }
  };

  // 1. Stash code blocks first so math inside code snippets isn't transformed
  let out = text.replace(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const safeLang = escapeHtmlEntities((lang || 'CODE').toUpperCase());
    const escaped = escapeHtmlEntities(code.trim());
    return stashHtml(
      `<div class="${styles.codeBlockContainer}"><div class="${styles.codeBlockHeader}"><span>${safeLang}</span></div><pre class="${styles.codePre}"><code>${escaped}</code></pre></div>`
    );
  });

  // 2. Stash inline code
  out = out.replace(/`([^`\n]+)`/g, (_m, code) => stashHtml(`<code>${escapeHtmlEntities(code)}</code>`));

  // 3. Render & stash block math: $$ ... $$ and \[ ... \]
  out = out.replace(/\$\$([\s\S]*?)\$\$/g, (_match, math) => renderMath(math, true));
  out = out.replace(/\\\[([\s\S]*?)\\\]/g, (_match, math) => renderMath(math, true));

  // 4. Render & stash inline math: $ ... $ and \( ... \)
  out = out.replace(/\\\(([\s\S]*?)\\\)/g, (_match, math) => renderMath(math, false));
  out = out.replace(/\$([^\$\n]+)\$/g, (_match, math) => renderMath(math, false));

  // 5. Escape raw HTML in remaining prose before applying markdown tags
  out = escapeHtmlEntities(out);

  // 6. Horizontal rules & subheadings inside sections (e.g. ### Step 1: ...)
  out = out.replace(/^\s*---+\s*$/gm, '');
  out = out.replace(/^#{2,4}\s+(.+)$/gm, `<h4 class="${styles.mdHeading}">$1</h4>`);

  // 7. Bold & Italic
  out = out.replace(/\*\*\*(.+?)\*\*\*/g, '<strong><em>$1</em></strong>');
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/\*([^\*\n]+)\*/g, '<em>$1</em>');

  // 8. Lists
  out = out.replace(/^\d+\.\s+(.+)$/gm, '<li class="clean-oli" style="margin-bottom:0.25rem;">$1</li>');
  out = out.replace(/^[-•*]\s+(.+)$/gm, '<li class="clean-uli" style="margin-bottom:0.25rem;">$1</li>');
  out = out.replace(/(<li class="clean-oli">.*?<\/li>\n?)+/g, m => `<ol style="padding-left:1.3rem;margin:0.5rem 0;">${m}</ol>`);
  out = out.replace(/(<li class="clean-uli">.*?<\/li>\n?)+/g, m => `<ul style="padding-left:1.3rem;margin:0.5rem 0;list-style:disc;">${m}</ul>`);

  // 9. Paragraphs & line breaks (avoid extra breaks around block elements)
  out = out.replace(/\n\n+/g, '</p><p>');
  out = out.replace(/\n/g, '<br />');

  // 10. Restore sanitized KaTeX/code HTML placeholders
  out = out.replace(/@@BBAHTML(\d+)@@/g, (_m, idx) => placeholders[Number(idx)] || '');

  return `<p>${out}</p>`;
}

interface ParsedSections {
  topic?: string;
  concept?: string;
  solution?: string;
  finalAnswer?: string;
  takeaway?: string;
  unstructured?: string;
}

/**
 * Extracts standard structured academic sections from AI response
 */
function parseAcademicSections(rawText: string): ParsedSections {
  const sections: ParsedSections = {};
  const normalized = rawText
    .replace(/^\s*\*\*(#{1,3}\s*[^*\n]+)\*\*\s*$/gm, '$1')
    .replace(/^(#{1,3}\s*)\*\*([^*\n]+)\*\*\s*$/gm, '$1$2');

  const topicMatch = normalized.match(/##\s*Topic\s*\n([\s\S]*?)(?=##\s*(?:Core\s+)?Concept|##\s*Step-by-Step|##\s*Final Answer|##\s*(?:Exam Technique\s*&\s*)?Key Takeaway|$)/i);
  const conceptMatch = normalized.match(/##\s*(?:Core\s+)?Concept\s*\n([\s\S]*?)(?=##\s*Step-by-Step|##\s*Final Answer|##\s*(?:Exam Technique\s*&\s*)?Key Takeaway|$)/i);
  const solutionMatch = normalized.match(/##\s*Step-by-Step(?:\s*Derivation\s*&)?\s*Solution\s*\n([\s\S]*?)(?=##\s*Final Answer|##\s*(?:Exam Technique\s*&\s*)?Key Takeaway|$)/i);
  const finalAnswerMatch = normalized.match(/##\s*Final Answer\s*\n([\s\S]*?)(?=##\s*(?:Exam Technique\s*&\s*)?Key Takeaway|$)/i);
  const takeawayMatch = normalized.match(/##\s*(?:Exam Technique\s*&\s*)?Key Takeaway\s*\n([\s\S]*?$)/i);

  if (topicMatch || conceptMatch || solutionMatch || finalAnswerMatch || takeawayMatch) {
    if (topicMatch) sections.topic = topicMatch[1].trim();
    if (conceptMatch) sections.concept = conceptMatch[1].trim();
    if (solutionMatch) sections.solution = solutionMatch[1].trim();
    if (finalAnswerMatch) sections.finalAnswer = finalAnswerMatch[1].trim();
    if (takeawayMatch) sections.takeaway = takeawayMatch[1].trim();
    return sections;
  }

  sections.unstructured = rawText;
  return sections;
}

function AskClientInner() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const qParam = searchParams.get('q') || searchParams.get('question') || searchParams.get('doubt');
  const classParam = searchParams.get('class');
  const examParam = searchParams.get('exam');
  const subjectParam = searchParams.get('subject');
  const diffParam = searchParams.get('difficulty');

  const [messages, setMessages] = useState<Message[]>([]);
  const [streamingContent, setStreamingContent] = useState('');
  const [input, setInput] = useState(qParam || '');
  const [isStreaming, setIsStreaming] = useState(false);
  const [selectedClass, setSelectedClass] = useState<string>(classParam || '');
  const [examType, setExamType] = useState(examParam || 'General');
  const [subject, setSubject] = useState(subjectParam || '');
  const [difficulty, setDifficulty] = useState(diffParam || 'standard');
  const [language, setLanguage] = useState('english');
  const [isFocusMode, setIsFocusMode] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [error, setError] = useState('');
  const [copiedId, setCopiedId] = useState('');
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [history, setHistory] = useState<SavedSession[]>([]);
  const [historySearch, setHistorySearch] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [sessionSaved, setSessionSaved] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const chatBodyRef = useRef<HTMLDivElement>(null);
  const latestUserRowRef = useRef<HTMLDivElement>(null);
  const pendingTurnScrollRef = useRef(false);
  const settingsRef = useRef<HTMLDivElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamingRef = useRef<string>('');
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Stop voice listening cleanly
  const stopListening = useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    setIsListening(false);
  }, []);

  // Initialize data cleanly on mount (SSR-safe to avoid hydration mismatch)
  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      setHistory(loadHistory());
      if (window.innerWidth > 960) {
        setShowHistory(true);
      }
      if (!classParam) {
        try {
          const savedCls = localStorage.getItem('selectedClass');
          if (savedCls && savedCls !== 'Not Selected') {
            setSelectedClass(savedCls);
          }
        } catch {}
      }
    });

    fetchPublicList<Subject>('/api/admin/subjects', 'bb_subjects')
      .then((data) => {
        if (active) setSubjects(data);
      })
      .catch(() => {});

    fetchStudentMe()
      .then((data) => {
        if (!active) return;
        setIsAuthenticated(Boolean(data?.authenticated));
        if (!classParam && data?.authenticated && data?.class && data.class !== 'Not Selected') {
          setSelectedClass(data.class);
        }
      })
      .catch(() => {
        if (active) setIsAuthenticated(false);
      });

    const mq = window.matchMedia('(max-width: 768px)');
    const handleViewportChange = (e: MediaQueryListEvent) => {
      if (e.matches) setShowHistory(false);
    };
    mq.addEventListener('change', handleViewportChange);

    return () => {
      active = false;
      mq.removeEventListener('change', handleViewportChange);
    };
  }, [classParam]);

  // Focus textarea when arriving with a prefilled ?doubt= or ?q= query
  useEffect(() => {
    if (qParam && textareaRef.current) {
      textareaRef.current.focus();
    }
  }, [qParam]);

  // Close Settings drawer on Escape or outside click
  useEffect(() => {
    if (!showSettings) return;
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        settingsRef.current &&
        !settingsRef.current.contains(target) &&
        settingsBtnRef.current &&
        !settingsBtnRef.current.contains(target)
      ) {
        setShowSettings(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowSettings(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKey);
    };
  }, [showSettings]);

  // Textarea auto-resize
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [input]);

  // Anchor scroll to the newly submitted question so the AI answer reads top-down (never hijack to bottom)
  useEffect(() => {
    if (!pendingTurnScrollRef.current) return;
    pendingTurnScrollRef.current = false;
    const container = chatBodyRef.current;
    const targetRow = latestUserRowRef.current;
    if (container && targetRow) {
      const containerRect = container.getBoundingClientRect();
      const targetRect = targetRow.getBoundingClientRect();
      const nextTop = container.scrollTop + (targetRect.top - containerRect.top) - 16;
      container.scrollTo({
        top: Math.max(0, nextTop),
        behavior: 'smooth',
      });
    }
  }, [messages]);

  const updateScrollBottomVisibility = useCallback(() => {
    const el = chatBodyRef.current;
    if (!el) {
      setShowScrollBottom(false);
      return;
    }
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 120);
  }, []);

  useEffect(() => {
    const id = setTimeout(updateScrollBottomVisibility, 60);
    return () => clearTimeout(id);
  }, [messages, streamingContent, updateScrollBottomVisibility]);

  const scrollToBottom = useCallback(() => {
    const el = chatBodyRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, []);

  // Cleanup timers & speech on unmount
  useEffect(() => {
    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Speech Recognition (Voice Dictation - Streams words in real-time, no premature cutoffs)
  const startListening = useCallback(() => {
    if (isListening) {
      stopListening();
      return;
    }

    interface SpeechResultItem {
      transcript: string;
    }
    interface SpeechResult {
      isFinal: boolean;
      [index: number]: SpeechResultItem;
    }
    interface SpeechEvent {
      resultIndex: number;
      results: {
        length: number;
        [index: number]: SpeechResult;
      };
    }
    interface SpeechInstance {
      lang: string;
      continuous: boolean;
      interimResults: boolean;
      onstart: () => void;
      onend: () => void;
      onerror: (e: { error: string }) => void;
      onresult: (event: SpeechEvent) => void;
      start: () => void;
      stop: () => void;
    }
    interface SpeechConstructor {
      new (): SpeechInstance;
    }

    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: SpeechConstructor }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: SpeechConstructor }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setError('Voice recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.lang = language === 'hindi' ? 'hi-IN' : 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      recognition.onstart = () => {
        setIsListening(true);
        setError('');
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.onerror = (e: { error: string }) => {
        if (e.error !== 'no-speech') {
          console.warn('[Voice Recognition]', e.error);
        }
        setIsListening(false);
      };

      recognition.onresult = (event: SpeechEvent) => {
        let fullTranscript = '';
        for (let i = 0; i < event.results.length; ++i) {
          fullTranscript += event.results[i][0].transcript;
        }

        const trimmed = fullTranscript.trim();
        if (trimmed) {
          setInput(trimmed);
        }

        // Reset silence timer on every spoken word
        if (silenceTimerRef.current) {
          clearTimeout(silenceTimerRef.current);
        }

        // Auto-stop listening after 3.5s of silence so the mic isn't left on,
        // but keep the text in the input box so the student can review and click Send
        silenceTimerRef.current = setTimeout(() => {
          stopListening();
        }, 3500);
      };

      recognition.start();
    } catch (err) {
      console.error('[Voice] Failed to start:', err);
      setIsListening(false);
    }
  }, [isListening, language, stopListening]);

  // Text-to-Speech (Audio Read-Aloud)
  const toggleSpeech = (text: string, msgId: string, rate = speechRate) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setError('Speech synthesis is not supported on this device.');
      return;
    }

    if (speakingMsgId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      return;
    }

    window.speechSynthesis.cancel();
    setSpeakingMsgId(msgId);

    // Clean markdown and LaTeX syntax for smooth natural speech
    const cleanSpeechText = text
      .replace(/##+/g, '')
      .replace(/```[\s\S]*?```/g, 'Code block omitted.')
      .replace(/\$\$[\s\S]*?\$\$/g, 'Mathematical equation.')
      .replace(/\$([^\$\n]+)\$/g, '$1')
      .replace(/[*_`#]/g, '');

    const utterance = new SpeechSynthesisUtterance(cleanSpeechText);
    utterance.rate = rate;
    utterance.pitch = 1.0;
    utterance.lang = language === 'hindi' ? 'hi-IN' : 'en-US';

    utterance.onend = () => setSpeakingMsgId(null);
    utterance.onerror = () => setSpeakingMsgId(null);

    window.speechSynthesis.speak(utterance);
  };

  // Stop generation
  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  // Send message
  const sendMessage = useCallback(
    async (overrideText?: string) => {
      stopListening();

      const text = (overrideText ?? input).trim();
      if (!text || isStreaming) return;

      if (isAuthenticated === false) {
        const freeUsed = parseInt(localStorage.getItem('bba_free_ai_used') || '0', 10);
        if (freeUsed >= 2) {
          setError('Free quota limit reached (2 doubts). Please sign in to continue.');
          const targetPath = typeof window !== 'undefined' ? window.location.pathname : '/ai-tutor';
          setTimeout(() => router.push(`/login?redirect=${encodeURIComponent(targetPath)}`), 2500);
          return;
        }
        localStorage.setItem('bba_free_ai_used', (freeUsed + 1).toString());
      }

      recordStudyAction(15);
      saveLastActivity({
        type: 'AI_TUTOR',
        id: 'ai-tutor-session',
        title: text.length > 68 ? `${text.slice(0, 68)}...` : text,
        subtitle: [selectedClass, examType !== 'General' ? examType : 'AI Doubt Solver'].filter(Boolean).join(' · '),
        href: `/ai-tutor?q=${encodeURIComponent(text)}`,
        className: selectedClass || undefined,
        subject: subject || undefined,
      });

      const userMsg: Message = { role: 'user', content: text, timestamp: new Date(), id: uid() };
      const updatedMessages = [...messages, userMsg];
      pendingTurnScrollRef.current = true;
      setMessages(updatedMessages);
      setInput('');
      setIsStreaming(true);
      streamingRef.current = '';
      setStreamingContent('');
      setError('');

      const ctrl = new AbortController();
      abortRef.current = ctrl;

      try {
        const res = await fetch('/api/ask', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: ctrl.signal,
          body: JSON.stringify({
            question: text,
            examType: [selectedClass, examType !== 'General' ? examType : ''].filter(Boolean).join(' - ') || 'General',
            subject: subject || undefined,
            difficulty,
            language,
            chatHistory: messages.slice(-4).map(m => ({ role: m.role, content: m.content })),
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          const errMsg = data.error || 'Failed to generate solution. Please try again.';
          setError(errMsg);
          setMessages(prev => [
            ...prev,
            {
              role: 'assistant',
              content: `**Error:** ${errMsg}\n\nPlease click **Retry** or ask another question.`,
              timestamp: new Date(),
              id: uid(),
            },
          ]);
          return;
        }

        const reader = res.body!.getReader();
        const decoder = new TextDecoder();
        let full = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          full += decoder.decode(value, { stream: true });
          streamingRef.current = full;
          setStreamingContent(full);
        }

        setMessages(prev => [...prev, { role: 'assistant', content: full, timestamp: new Date(), id: uid() }]);
        streamingRef.current = '';
        setStreamingContent('');
      } catch (err: unknown) {
        if (err instanceof Error && err.name === 'AbortError') {
          if (streamingRef.current) {
            setMessages(prev => [
              ...prev,
              { role: 'assistant', content: streamingRef.current + '\n\n*(Generation stopped by user)*', timestamp: new Date(), id: uid() },
            ]);
            streamingRef.current = '';
            setStreamingContent('');
          }
        } else {
          const errMsg = 'Connection interrupted or timed out. Please retry.';
          setError(errMsg);
          setMessages(prev => [
            ...prev,
            {
              role: 'assistant',
              content: `**Error:** ${errMsg}\n\nPlease verify your connection and try again.`,
              timestamp: new Date(),
              id: uid(),
            },
          ]);
        }
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
        textareaRef.current?.focus();
      }
    },
    [input, isStreaming, messages, selectedClass, examType, subject, difficulty, language, isAuthenticated, router, stopListening]
  );

  // Regenerate latest response
  const regenerate = useCallback(() => {
    if (isStreaming) return;
    const lastUser = [...messages].reverse().find(m => m.role === 'user');
    if (!lastUser) return;
    setError('');
    const lastMsg = messages[messages.length - 1];
    if (lastMsg?.role === 'assistant') {
      setMessages(prev => prev.slice(0, prev.length - 1));
    }
    setTimeout(() => sendMessage(lastUser.content), 50);
  }, [messages, isStreaming, sendMessage]);

  // Copy text to clipboard
  const copyToClipboard = useCallback((text: string, id: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(''), 2000);
    });
  }, []);

  // Print solution as PDF
  const printSolution = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  // Save session with confirmation feedback & deduplication
  const saveSession = useCallback(() => {
    if (messages.length === 0) return;
    const title = messages.find(m => m.role === 'user')?.content.slice(0, 50) ?? 'Academic Session';
    const serialized = messages.map(({ id, role, content }) => ({ id, role, content }));
    const latest = history[0];
    const isDuplicate =
      latest &&
      latest.title === title &&
      latest.messages.length === serialized.length &&
      latest.messages[latest.messages.length - 1]?.content === serialized[serialized.length - 1]?.content;

    if (!isDuplicate) {
      const session: SavedSession = {
        id: uid(),
        title,
        examType,
        savedAt: new Date().toISOString(),
        messages: serialized,
      };
      const updated = [session, ...history];
      setHistory(updated);
      saveHistory(updated);
    }
    setSessionSaved(true);
    setTimeout(() => setSessionSaved(false), 2000);
  }, [messages, history, examType]);

  // Load session
  const loadSession = useCallback((s: SavedSession) => {
    setMessages(s.messages.map(m => ({ ...m, timestamp: new Date(s.savedAt) })));
    setExamType(s.examType);
    if (window.innerWidth <= 768) {
      setShowHistory(false);
    }
    setError('');
    setTimeout(() => {
      chatBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }, 30);
  }, []);

  // Delete session
  const deleteSession = useCallback(
    (id: string) => {
      const updated = history.filter(s => s.id !== id);
      setHistory(updated);
      saveHistory(updated);
    },
    [history]
  );

  const clearChat = () => {
    setMessages([]);
    setError('');
    setStreamingContent('');
    setShowScrollBottom(false);
    chatBodyRef.current?.scrollTo({ top: 0 });
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
    }
  };

  const filteredHistory = useMemo(() => {
    if (!historySearch.trim()) return history;
    const q = historySearch.toLowerCase();
    return history.filter(s => s.title.toLowerCase().includes(q) || s.examType.toLowerCase().includes(q));
  }, [history, historySearch]);

  const lastAiId = [...messages].reverse().find(m => m.role === 'assistant')?.id;
  const hasMessages = messages.length > 0 || isStreaming;

  const renderAcademicBody = (rawContent: string, msgId?: string, showTyping = false) => {
    const clean = stripThinkingTags(rawContent);
    if (!clean) {
      return (
        <div className={styles.thinkingBar}>
          <div className={styles.thinkingPulse}>
            <span />
            <span />
            <span />
          </div>
          <span className={styles.thinkingText}>
            Verifying steps and formatting equations…
          </span>
        </div>
      );
    }

    const sections = parseAcademicSections(clean);
    const cursorHtml = showTyping ? `<span class="${styles.typingCursor}"></span>` : '';

    if (sections.unstructured) {
      return (
        <div
          className={styles.markdownBody}
          dangerouslySetInnerHTML={{
            __html: renderCleanMarkdown(sections.unstructured) + cursorHtml,
          }}
        />
      );
    }

    const lastKey = sections.takeaway
      ? 'takeaway'
      : sections.finalAnswer
      ? 'finalAnswer'
      : sections.solution
      ? 'solution'
      : sections.concept
      ? 'concept'
      : 'topic';

    return (
      <>
        {sections.topic && (
          <div className={styles.topicCard}>
            <div className={styles.topicCardLeft}>
              <BookOpen size={14} style={{ flexShrink: 0 }} />
              <div
                className={styles.topicTitleHtml}
                dangerouslySetInnerHTML={{
                  __html: renderCleanMarkdown(sections.topic),
                }}
              />
            </div>
            <span className={styles.curriculumBadge}>Curriculum Aligned</span>
          </div>
        )}

        {sections.concept && (
          <div className={styles.conceptCard}>
            <div className={styles.sectionHeader}>
              <Lightbulb size={13} />
              <span>Core Concept & Physical Intuition</span>
            </div>
            <div
              className={styles.markdownBody}
              dangerouslySetInnerHTML={{
                __html:
                  renderCleanMarkdown(sections.concept) +
                  (lastKey === 'concept' ? cursorHtml : ''),
              }}
            />
          </div>
        )}

        {sections.solution && (
          <div className={styles.stepContainer}>
            <div className={styles.stepHeader}>
              <ListOrdered size={14} />
              <span>Step-by-Step Derivation & Solution</span>
            </div>
            <div
              className={styles.stepContent}
              dangerouslySetInnerHTML={{
                __html:
                  renderCleanMarkdown(sections.solution) +
                  (lastKey === 'solution' ? cursorHtml : ''),
              }}
            />
          </div>
        )}

        {sections.finalAnswer && (
          <div className={styles.finalAnswerCard}>
            <div className={styles.finalAnswerHeader}>
              <div className={styles.finalAnswerLabel}>
                <CheckCircle2 size={14} />
                <span>Final Answer</span>
              </div>
              {msgId && (
                <button
                  className={styles.cardActionBtn}
                  onClick={() => copyToClipboard(sections.finalAnswer!, `ans_${msgId}`)}
                  title="Copy Result"
                >
                  {copiedId === `ans_${msgId}` ? (
                    <>
                      <Check size={11} />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={11} />
                      <span>Copy Result</span>
                    </>
                  )}
                </button>
              )}
            </div>
            <div
              className={styles.finalAnswerBody}
              dangerouslySetInnerHTML={{
                __html:
                  renderCleanMarkdown(sections.finalAnswer) +
                  (lastKey === 'finalAnswer' ? cursorHtml : ''),
              }}
            />
          </div>
        )}

        {sections.takeaway && (
          <div className={styles.takeawayCard}>
            <div className={styles.takeawayHeader}>
              <Compass size={13} />
              <span>Exam Technique & Key Takeaway</span>
            </div>
            <div
              className={styles.markdownBody}
              dangerouslySetInnerHTML={{
                __html:
                  renderCleanMarkdown(sections.takeaway) +
                  (lastKey === 'takeaway' ? cursorHtml : ''),
              }}
            />
          </div>
        )}
      </>
    );
  };

  return (
    <div className={`${styles.page} ${isFocusMode ? styles.focusMode : ''}`}>
      {/* ==================================================================
          SIDEBAR: STUDY VAULT
          ================================================================== */}
      {!isFocusMode && (
        <aside className={`${styles.sidebar} ${showHistory ? styles.sidebarOpen : styles.sidebarCollapsed}`}>
          <div className={styles.sidebarHeader}>
            <div className={styles.sidebarBrand}>
              <BookOpen size={15} />
              <span>Study Vault</span>
            </div>
            <button className={styles.sidebarCloseBtn} onClick={() => setShowHistory(false)} title="Close Vault">
              <PanelLeftClose size={15} />
            </button>
          </div>

          <div className={styles.sidebarActions}>
            <button
              className={styles.newChatBtn}
              onClick={() => {
                clearChat();
                if (window.innerWidth <= 768) setShowHistory(false);
              }}
            >
              <Plus size={14} />
              <span>New Session</span>
            </button>

            <div className={styles.searchBox}>
              <Search size={13} />
              <input
                type="text"
                placeholder="Search saved doubts..."
                value={historySearch}
                onChange={e => setHistorySearch(e.target.value)}
                className={styles.searchInput}
              />
            </div>
          </div>

          <div className={styles.historyList}>
            {filteredHistory.length === 0 ? (
              <div className={styles.historyEmpty}>
                <p>No saved sessions yet.</p>
                <span style={{ fontSize: '0.72rem', opacity: 0.6 }}>Bookmark solutions to review later.</span>
              </div>
            ) : (
              <>
                <div className={styles.historyGroupTitle}>Recent Doubts ({filteredHistory.length})</div>
                {filteredHistory.map(s => (
                  <div key={s.id} className={styles.historyItem}>
                    <button className={styles.historyBtn} onClick={() => loadSession(s)}>
                      <BookOpen size={13} style={{ flexShrink: 0, opacity: 0.6 }} />
                      <span className={styles.historyText}>{s.title}</span>
                    </button>
                    <button
                      className={styles.historyDeleteBtn}
                      onClick={e => {
                        e.stopPropagation();
                        deleteSession(s.id);
                      }}
                      title="Delete"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </>
            )}
          </div>
        </aside>
      )}

      {/* Mobile Overlay */}
      {showHistory && !isFocusMode && <div className={styles.sidebarOverlay} onClick={() => setShowHistory(false)} />}

      {/* ==================================================================
          MAIN INTERFACE
          ================================================================== */}
      <section className={styles.main} aria-label="Bounce Back AI Tutor Workspace">
        {/* Top Bar */}
        <header className={styles.topBar}>
          <div className={styles.topBarLeft}>
            {!isFocusMode && (
              <button
                className={styles.iconButton}
                onClick={() => setShowHistory(v => !v)}
                title={showHistory ? 'Collapse Vault' : 'Open Vault'}
              >
                {showHistory ? <PanelLeftClose size={15} /> : <PanelLeftOpen size={15} />}
              </button>
            )}

            <Link href="/" className={styles.iconButton} title="Return to Academy Homepage">
              <ArrowLeft size={15} />
            </Link>

            <div className={styles.brandGroup}>
              <div className={styles.brandBotBadge} aria-hidden="true">
                <Bot size={16} />
              </div>
              <h1 className={styles.brandTitle}>Bounce Back AI</h1>
              <span className={styles.statusIndicator}>
                <span className={styles.liveDot} />
                <Zap size={11} />
                <span>Live AI Tutor</span>
              </span>
            </div>
          </div>

          <div className={styles.topBarRight}>
            {hasMessages && (
              <>
                <button className={styles.iconButton} onClick={printSolution} title="Print Solution PDF" aria-label="Print Solution PDF">
                  <Printer size={14} />
                </button>
                <button
                  className={`${styles.iconButton} ${sessionSaved ? styles.iconButtonActive : ''}`}
                  onClick={saveSession}
                  title={sessionSaved ? 'Saved to Study Vault' : 'Bookmark Session'}
                  aria-label="Bookmark Session"
                >
                  {sessionSaved ? <Check size={14} /> : <Bookmark size={14} />}
                </button>
                <button
                  className={`${styles.iconButton} ${styles.iconButtonDanger}`}
                  onClick={clearChat}
                  title="Clear Conversation"
                  aria-label="Clear Conversation"
                >
                  <Trash2 size={14} />
                </button>
              </>
            )}
            <button
              className={`${styles.iconButton} ${isFocusMode ? styles.iconButtonActive : ''}`}
              onClick={() => setIsFocusMode(v => !v)}
              title={isFocusMode ? 'Exit Focus Mode' : 'Focus Mode'}
              aria-label={isFocusMode ? 'Exit Focus Mode' : 'Focus Mode'}
            >
              {isFocusMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
            </button>
            <button
              ref={settingsBtnRef}
              className={`${styles.iconButton} ${showSettings ? styles.iconButtonActive : ''}`}
              onClick={() => setShowSettings(v => !v)}
              title="Curriculum Settings"
              aria-label="Curriculum Settings"
              aria-expanded={showSettings}
            >
              <SlidersHorizontal size={14} />
            </button>
            <ThemeToggle variant="monochrome" className={styles.topBarThemeToggle} />
          </div>
        </header>

        {/* Settings Flyout Panel */}
        {showSettings && (
          <div ref={settingsRef} className={styles.settingsDrawer} role="dialog" aria-label="Curriculum Settings">
            <div className={styles.settingsHeaderRow}>
              <span className={styles.settingsTitle}>Tutor Preferences</span>
              <button
                type="button"
                className={styles.settingsCloseBtn}
                onClick={() => setShowSettings(false)}
                aria-label="Close settings"
              >
                <X size={14} />
              </button>
            </div>
            <div className={styles.settingsSection}>
              <label className={styles.settingsLabel}>
                <GraduationCap size={13} /> Class Level
              </label>
              <div className={styles.chipGroup}>
                {CLASS_LEVELS.map(c => {
                  const isAll = c === 'All Classes';
                  const isAct = isAll ? !selectedClass : selectedClass === c;
                  return (
                    <button
                      key={c}
                      onClick={() => setSelectedClass(isAll ? '' : c)}
                      className={`${styles.settingChip} ${isAct ? styles.settingChipActive : ''}`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={styles.settingsSection}>
              <label className={styles.settingsLabel}>
                <Target size={13} /> Target Exam
              </label>
              <div className={styles.chipGroup}>
                {EXAM_TYPES.map(e => (
                  <button
                    key={e}
                    onClick={() => {
                      setExamType(e);
                      setSubject('');
                    }}
                    className={`${styles.settingChip} ${examType === e ? styles.settingChipActive : ''}`}
                  >
                    {e}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.settingsSection}>
              <label className={styles.settingsLabel}>
                <BookOpen size={13} /> Subject Filter
              </label>
              <select
                value={subject}
                onChange={e => setSubject(e.target.value)}
                className={styles.selectInput}
              >
                <option value="">All Subjects</option>
                {subjects.map(s => (
                  <option key={s.id} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.settingsSection}>
              <label className={styles.settingsLabel}>
                <Compass size={13} /> Solution Depth
              </label>
              <div className={styles.chipGroup}>
                {DIFFICULTY_LEVELS.map(d => (
                  <button
                    key={d.id}
                    onClick={() => setDifficulty(d.id)}
                    className={`${styles.settingChip} ${difficulty === d.id ? styles.settingChipActive : ''}`}
                    title={d.desc}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.settingsSection}>
              <label className={styles.settingsLabel}>
                <Lightbulb size={13} /> Language
              </label>
              <div className={styles.chipGroup}>
                {LANGUAGES.map(l => (
                  <button
                    key={l.id}
                    onClick={() => setLanguage(l.id)}
                    className={`${styles.settingChip} ${language === l.id ? styles.settingChipActive : ''}`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Chat Body */}
        <div
          ref={chatBodyRef}
          className={styles.chatBody}
          onScroll={updateScrollBottomVisibility}
        >
          {!hasMessages ? (
            /* ==========================================================
               EMPTY STATE: MINIMAL & CLEAN
               ========================================================== */
            <div className={styles.welcomeContainer}>
              <div className={styles.welcomeBadge}>
                <Bot size={13} />
                <span>Academic Problem Solver</span>
              </div>

              <h2 className={styles.welcomeTitle}>What would you like to solve today?</h2>
              <p className={styles.welcomeSub}>
                Instant step-by-step solutions, scientific derivations, and conceptual clarity across all academic subjects and competitive exams.
              </p>

              {error && (
                <div className={styles.errorCard} style={{ marginBottom: '1.25rem', width: '100%', maxWidth: '820px' }}>
                  <AlertCircle size={15} />
                  <span>{error}</span>
                </div>
              )}

              {/* Suggested Academic Questions Across Subjects */}
              <div className={styles.promptGrid}>
                {STARTER_PROMPTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      className={styles.promptCard}
                      onClick={() => sendMessage(item.question)}
                    >
                      <div className={styles.promptCardTop}>
                        <div className={styles.promptCardIconWrap}>
                          <Icon size={14} />
                        </div>
                        <span className={styles.promptCardCategory}>{item.category}</span>
                      </div>
                      <h3 className={styles.promptCardTitle}>{item.title}</h3>
                      <p className={styles.promptCardText}>{item.question}</p>
                      <div className={styles.promptCardAction}>
                        <span>Solve with Full Steps</span>
                        <ArrowRight size={12} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* ==========================================================
               MESSAGE STREAM & THREAD
               ========================================================== */
            <div className={styles.messageList}>
              {(() => {
                const lastUserIndex = messages.reduce((acc, m, idx) => (m.role === 'user' ? idx : acc), -1);
                return messages.map((msg, idx) => (
                  <div
                    key={msg.id}
                    ref={idx === lastUserIndex ? latestUserRowRef : undefined}
                    className={msg.role === 'user' ? styles.userRow : styles.aiRow}
                  >
                    {msg.role === 'user' ? (
                      <div className={styles.userCard}>
                        <p className={styles.userText}>{msg.content}</p>
                        <div className={styles.userMeta}>
                          <span>
                            {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className={styles.aiResponseCard}>
                        {/* Card Header */}
                        <div className={styles.aiCardHeader}>
                          <div className={styles.aiCardHeaderLeft}>
                            <Bot size={14} color="var(--ai-accent)" />
                            <span>Academic Solution</span>
                          </div>
                          <div className={styles.aiCardHeaderRight}>
                            {speakingMsgId === msg.id && (
                              <div className={styles.audioPlayerRow}>
                                <div className={styles.soundwave}>
                                  <span />
                                  <span />
                                  <span />
                                  <span />
                                </div>
                                <select
                                  className={styles.speedSelector}
                                  value={speechRate}
                                  onChange={e => {
                                    const r = parseFloat(e.target.value);
                                    setSpeechRate(r);
                                    toggleSpeech(msg.content, msg.id, r);
                                  }}
                                >
                                  <option value="1.0">1.0x</option>
                                  <option value="1.25">1.25x</option>
                                  <option value="1.5">1.5x</option>
                                </select>
                              </div>
                            )}

                            <button
                              className={`${styles.cardActionBtn} ${speakingMsgId === msg.id ? styles.cardActionBtnActive : ''}`}
                              onClick={() => toggleSpeech(msg.content, msg.id)}
                              title={speakingMsgId === msg.id ? 'Stop Speech' : 'Listen'}
                            >
                              {speakingMsgId === msg.id ? (
                                <>
                                  <VolumeX size={12} />
                                  <span>Stop</span>
                                </>
                              ) : (
                                <>
                                  <Volume2 size={12} />
                                  <span>Listen</span>
                                </>
                              )}
                            </button>

                            <button
                              className={styles.cardActionBtn}
                              onClick={() => copyToClipboard(msg.content, msg.id)}
                              title="Copy Solution"
                            >
                              {copiedId === msg.id ? (
                                <>
                                  <Check size={12} />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={12} />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>

                            {msg.id === lastAiId && (
                              <button
                                className={styles.cardActionBtn}
                                onClick={regenerate}
                                disabled={isStreaming}
                                title="Regenerate"
                              >
                                <RotateCcw size={12} />
                                <span>Retry</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Structured Academic Body */}
                        <div className={styles.aiCardBody}>
                          {renderAcademicBody(msg.content, msg.id, false)}

                          {/* Smart Follow-Up Chips */}
                          <div className={styles.followUpSection}>
                            <span className={styles.followUpLabel}>Follow-up:</span>
                            <button
                              type="button"
                              disabled={isStreaming}
                              className={styles.followUpChip}
                              onClick={() =>
                                sendMessage('Explain this concept in simpler terms with an intuitive real-life example.')
                              }
                            >
                              <SlidersHorizontal size={11} />
                              <span>Simplify Explanation</span>
                            </button>
                            <button
                              type="button"
                              disabled={isStreaming}
                              className={styles.followUpChip}
                              onClick={() =>
                                sendMessage('Provide a related practice question with complete numerical solution.')
                              }
                            >
                              <HelpCircle size={11} />
                              <span>Practice Problem</span>
                            </button>
                            <button
                              type="button"
                              disabled={isStreaming}
                              className={styles.followUpChip}
                              onClick={() =>
                                sendMessage('What are the most common exam traps or mistakes students make in this topic?')
                              }
                            >
                              <Compass size={11} />
                              <span>Common Exam Traps</span>
                            </button>
                            <button
                              type="button"
                              disabled={isStreaming}
                              className={styles.followUpChip}
                              onClick={() =>
                                sendMessage('Explain this entire derivation in Hinglish with simple terms.')
                              }
                            >
                              <BookOpen size={11} />
                              <span>Explain in Hinglish</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ));
              })()}

              {/* Real-Time Streaming Card (uses same structured academic cards live!) */}
              {isStreaming && (
                <div className={styles.aiRow}>
                  <div className={styles.aiResponseCard}>
                    <div className={styles.aiCardHeader}>
                      <div className={styles.aiCardHeaderLeft}>
                        <Bot size={14} color="var(--ai-accent)" />
                        <span>Formulating Solution…</span>
                      </div>
                      <button
                        type="button"
                        onClick={stopGeneration}
                        className={styles.cardActionBtn}
                        title="Stop generating"
                      >
                        <Square size={10} />
                        <span>Stop</span>
                      </button>
                    </div>
                    <div className={styles.aiCardBody}>
                      {streamingContent ? (
                        renderAcademicBody(streamingContent, undefined, true)
                      ) : (
                        <div className={styles.thinkingBar}>
                          <div className={styles.thinkingPulse}>
                            <span />
                            <span />
                            <span />
                          </div>
                          <span className={styles.thinkingText}>
                            Analyzing problem and formulating step-by-step solution...
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <div className={styles.errorCard}>
                  <AlertCircle size={15} />
                  <span style={{ flex: 1 }}>{error}</span>
                  {messages.some(m => m.role === 'user') && !isStreaming && (
                    <button type="button" onClick={regenerate} className={styles.errorRetryBtn}>
                      <RotateCcw size={12} />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Floating Jump-to-Bottom Button (when reading long derivation) */}
        {hasMessages && showScrollBottom && (
          <div className={styles.scrollBottomWrap}>
            <button
              type="button"
              onClick={scrollToBottom}
              className={styles.scrollBottomBtn}
              aria-label="Jump to bottom of answer"
            >
              <ChevronDown size={14} />
              <span>Jump to bottom</span>
            </button>
          </div>
        )}

        {/* ==========================================================
            INPUT CONSOLE (CLEAN & INTEGRATED)
            ========================================================== */}
        <div className={styles.inputContainer}>
          <div className={styles.inputCard}>
            {isListening && (
              <div className={styles.listeningNotice}>
                <span className={styles.listeningDot} />
                <span>Listening... Speak clearly. Tap mic or Send when done.</span>
              </div>
            )}
            <textarea
              ref={textareaRef}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={isListening ? 'Listening to speech... speak your question' : 'Ask any doubt, equation, or concept...'}
              className={styles.inputTextarea}
              rows={1}
              disabled={isStreaming}
            />

            <div className={styles.inputBottomBar}>
              <div className={styles.inputPillsRow}>
                <button
                  type="button"
                  className={styles.inlineSelectBtn}
                  onClick={() => setShowSettings(v => !v)}
                  title="Configure Exam & Level"
                >
                  <SlidersHorizontal size={11} />
                  <span>{examType}</span>
                  <span>•</span>
                  <span>{difficulty === 'standard' ? 'Standard' : difficulty === 'advanced' ? 'Advanced' : 'Basic'}</span>
                </button>

                {subject && (
                  <span className={styles.inlineSelectBtn}>
                    {subject}
                  </span>
                )}
              </div>

              <div className={styles.inputActionsRight}>
                <button
                  type="button"
                  className={`${styles.micButton} ${isListening ? styles.micActive : ''}`}
                  onClick={startListening}
                  title="Voice Input"
                >
                  <Mic size={15} />
                </button>

                {isStreaming ? (
                  <button onClick={stopGeneration} className={styles.stopButton}>
                    <Square size={12} />
                    <span>Stop</span>
                  </button>
                ) : (
                  <button
                    onClick={() => sendMessage()}
                    disabled={!input.trim() || isStreaming}
                    className={styles.submitBtn}
                    title="Send"
                  >
                    <Send size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className={styles.inputFooter}>
            AI responses should be verified against textbook curricula.
          </div>
        </div>
      </section>
    </div>
  );
}

export default function AskClient() {
  return (
    <Suspense
      fallback={
        <main style={{ maxWidth: 900, margin: '0 auto', padding: '4rem 1.25rem' }}>
          <h1>AI Tutor &amp; Doubt Solver</h1>
          <p style={{ marginTop: '0.75rem', opacity: 0.78 }}>
            Ask any academic question from NBSE Classes 8–12, JEE, NEET, or CUET and get step-by-step explanations instantly.
          </p>
          <nav aria-label="Study resources" style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginTop: '1.5rem' }}>
            <Link href="/notes">Study Notes</Link>
            <Link href="/papers">Question Papers</Link>
            <Link href="/videos">Video Lectures</Link>
            <Link href="/quiz">Practice Quizzes</Link>
          </nav>
        </main>
      }
    >
      <AskClientInner />
    </Suspense>
  );
}
