export interface LastActivityItem {
  type: 'VIDEO' | 'NOTE' | 'PAPER' | 'QUIZ' | 'AI_TUTOR';
  id: string;
  title: string;
  subtitle?: string;
  href: string;
  className?: string;
  subject?: string;
  updatedAt: string;
}

export interface MistakeQuestionItem {
  id: string;
  quizId: string;
  quizTitle: string;
  className: string;
  subject: string;
  questionText?: string | null;
  imageUrl?: string | null;
  type: string;
  options?: string | null;
  answer: string;
  explanation?: string | null;
  timeLimit?: number | null;
  userAnswer?: string;
  missedAt: string;
}

export interface StudyActivityData {
  activeDates: string[]; // YYYY-MM-DD in local time
  longestStreak: number;
  totalXp: number;
  dailyActionsToday: number;
  dailyGoal: number;
  lastActionDate: string;
}

export interface VideoBookmarkItem {
  id: string;
  timestamp: number;
  label: string;
  createdAt: string;
}

export interface WeekDayStatus {
  date: string;
  label: string;
  active: boolean;
  isToday: boolean;
}

export interface ComputedStreakSummary {
  currentStreak: number;
  longestStreak: number;
  totalXp: number;
  dailyActionsToday: number;
  dailyGoal: number;
  totalActiveDays: number;
  weekDays: WeekDayStatus[];
}

const LAST_ACTIVITY_KEY = 'bba_last_activity';
const MISTAKE_BANK_KEY = 'bba_mistake_bank';
const STUDY_ACTIVITY_KEY = 'bba_study_activity';
const DEFAULT_DAILY_GOAL = 3;

function isBrowser(): boolean {
  return typeof window !== 'undefined' && typeof localStorage !== 'undefined';
}

function emitProgressUpdate(): void {
  if (!isBrowser()) return;
  try {
    window.dispatchEvent(new Event('bba_progress_updated'));
  } catch {
    // ignore dispatch failures
  }
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + deltaDays);
  return formatLocalDateKey(dt);
}

/**
 * Computes current streak, longest streak, and last 7 days activity from sorted YYYY-MM-DD keys.
 */
export function computeStreakFromDates(
  activeDates: string[],
  todayKey: string = formatLocalDateKey(),
  storedLongest = 0
): { currentStreak: number; longestStreak: number; weekDays: WeekDayStatus[] } {
  const uniqueSet = new Set(activeDates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)));
  const sorted = Array.from(uniqueSet).sort();

  // Compute longest consecutive run
  let longest = storedLongest;
  let run = 0;
  let prev: string | null = null;
  for (const d of sorted) {
    if (prev && shiftDateKey(prev, 1) === d) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longest) longest = run;
    prev = d;
  }

  // Compute current active streak (allows today OR yesterday as latest active day)
  let currentStreak = 0;
  let cursor = uniqueSet.has(todayKey)
    ? todayKey
    : uniqueSet.has(shiftDateKey(todayKey, -1))
    ? shiftDateKey(todayKey, -1)
    : '';

  while (cursor && uniqueSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  // Rolling 7-day window ending today
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const weekDays: WeekDayStatus[] = [];
  for (let offset = -6; offset <= 0; offset++) {
    const dateStr = shiftDateKey(todayKey, offset);
    const [yy, mm, dd] = dateStr.split('-').map(Number);
    const dt = new Date(yy, (mm || 1) - 1, dd || 1);
    weekDays.push({
      date: dateStr,
      label: DAY_NAMES[dt.getDay()] || '',
      active: uniqueSet.has(dateStr),
      isToday: dateStr === todayKey,
    });
  }

  return { currentStreak, longestStreak: Math.max(longest, currentStreak), weekDays };
}

export function getStudyActivitySummary(todayKey: string = formatLocalDateKey()): ComputedStreakSummary {
  const empty: StudyActivityData = {
    activeDates: [],
    longestStreak: 0,
    totalXp: 0,
    dailyActionsToday: 0,
    dailyGoal: DEFAULT_DAILY_GOAL,
    lastActionDate: '',
  };

  let rawData = empty;
  if (isBrowser()) {
    try {
      const raw = localStorage.getItem(STUDY_ACTIVITY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StudyActivityData>;
        rawData = {
          activeDates: Array.isArray(parsed.activeDates) ? parsed.activeDates : [],
          longestStreak: typeof parsed.longestStreak === 'number' ? parsed.longestStreak : 0,
          totalXp: typeof parsed.totalXp === 'number' ? parsed.totalXp : 0,
          dailyActionsToday:
            parsed.lastActionDate === todayKey && typeof parsed.dailyActionsToday === 'number'
              ? parsed.dailyActionsToday
              : 0,
          dailyGoal: typeof parsed.dailyGoal === 'number' && parsed.dailyGoal > 0 ? parsed.dailyGoal : DEFAULT_DAILY_GOAL,
          lastActionDate: typeof parsed.lastActionDate === 'string' ? parsed.lastActionDate : '',
        };
      }
    } catch {
      rawData = empty;
    }
  }

  const streakInfo = computeStreakFromDates(rawData.activeDates, todayKey, rawData.longestStreak);

  return {
    currentStreak: streakInfo.currentStreak,
    longestStreak: streakInfo.longestStreak,
    totalXp: rawData.totalXp,
    dailyActionsToday: rawData.dailyActionsToday,
    dailyGoal: rawData.dailyGoal,
    totalActiveDays: new Set(rawData.activeDates).size,
    weekDays: streakInfo.weekDays,
  };
}

/**
 * Records a meaningful study action (watching a video, reading notes/papers, solving AI doubts,
 * completing a lesson, or finishing a quiz) to maintain daily streak & XP.
 */
export function recordStudyAction(xpBonus = 15, todayKey: string = formatLocalDateKey()): ComputedStreakSummary {
  if (!isBrowser()) {
    return getStudyActivitySummary(todayKey);
  }

  try {
    const raw = localStorage.getItem(STUDY_ACTIVITY_KEY);
    const parsed: Partial<StudyActivityData> = raw ? JSON.parse(raw) : {};
    const activeSet = new Set<string>(Array.isArray(parsed.activeDates) ? parsed.activeDates : []);
    activeSet.add(todayKey);

    const activeDates = Array.from(activeSet).sort().slice(-90);
    const prevActionsToday =
      parsed.lastActionDate === todayKey && typeof parsed.dailyActionsToday === 'number'
        ? parsed.dailyActionsToday
        : 0;
    const prevLongest = typeof parsed.longestStreak === 'number' ? parsed.longestStreak : 0;
    const prevXp = typeof parsed.totalXp === 'number' ? parsed.totalXp : 0;
    const streakInfo = computeStreakFromDates(activeDates, todayKey, prevLongest);

    const nextData: StudyActivityData = {
      activeDates,
      longestStreak: streakInfo.longestStreak,
      totalXp: prevXp + Math.max(0, xpBonus),
      dailyActionsToday: prevActionsToday + 1,
      dailyGoal: typeof parsed.dailyGoal === 'number' && parsed.dailyGoal > 0 ? parsed.dailyGoal : DEFAULT_DAILY_GOAL,
      lastActionDate: todayKey,
    };

    localStorage.setItem(STUDY_ACTIVITY_KEY, JSON.stringify(nextData));
    emitProgressUpdate();
  } catch {
    // ignore storage errors
  }

  return getStudyActivitySummary(todayKey);
}

export function saveLastActivity(item: Omit<LastActivityItem, 'updatedAt'>): void {
  if (!isBrowser() || !item.title || !item.href) return;
  try {
    const payload: LastActivityItem = {
      ...item,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(LAST_ACTIVITY_KEY, JSON.stringify(payload));
    emitProgressUpdate();
  } catch {
    // ignore storage errors
  }
}

export function getLastActivity(): LastActivityItem | null {
  if (!isBrowser()) return null;
  try {
    const raw = localStorage.getItem(LAST_ACTIVITY_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastActivityItem;
    if (!parsed?.title || !parsed?.href) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function getMistakes(): MistakeQuestionItem[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(MISTAKE_BANK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function recordMistakes(items: MistakeQuestionItem[]): MistakeQuestionItem[] {
  if (!isBrowser() || items.length === 0) return getMistakes();
  try {
    const existing = getMistakes();
    const map = new Map<string, MistakeQuestionItem>();
    for (const item of items) {
      map.set(item.id, item);
    }
    for (const prev of existing) {
      if (!map.has(prev.id)) {
        map.set(prev.id, prev);
      }
    }
    const merged = Array.from(map.values()).slice(0, 40);
    localStorage.setItem(MISTAKE_BANK_KEY, JSON.stringify(merged));
    emitProgressUpdate();
    return merged;
  } catch {
    return getMistakes();
  }
}

export function resolveMistake(questionId: string): MistakeQuestionItem[] {
  if (!isBrowser()) return [];
  try {
    const updated = getMistakes().filter((m) => m.id !== questionId);
    localStorage.setItem(MISTAKE_BANK_KEY, JSON.stringify(updated));
    emitProgressUpdate();
    return updated;
  } catch {
    return getMistakes();
  }
}

export function clearMistakes(): void {
  if (!isBrowser()) return;
  try {
    localStorage.removeItem(MISTAKE_BANK_KEY);
    emitProgressUpdate();
  } catch {
    // ignore
  }
}

export function getVideoBookmarks(videoKey: string): VideoBookmarkItem[] {
  if (!isBrowser() || !videoKey) return [];
  try {
    const raw = localStorage.getItem(`bba_video_bookmarks_${videoKey}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveVideoBookmarks(videoKey: string, items: VideoBookmarkItem[]): void {
  if (!isBrowser() || !videoKey) return;
  try {
    localStorage.setItem(`bba_video_bookmarks_${videoKey}`, JSON.stringify(items.slice(0, 20)));
  } catch {
    // ignore
  }
}
