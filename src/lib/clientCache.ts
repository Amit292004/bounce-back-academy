export interface StudentMeResponse {
  authenticated: boolean;
  id?: string;
  name?: string;
  class?: string;
  email?: string;
  mobile?: string;
  image?: string | null;
  createdAt?: string;
}

const inFlightRequests = new Map<string, Promise<unknown>>();
const memoryCache = new Map<string, { value: unknown; expiresAt: number }>();

const STUDENT_ME_STORAGE_KEY = 'bb_student_me';
const BRANDING_STORAGE_KEY = 'bb_branding_data';

function getSessionJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function setSessionJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

async function fetchDeduplicated<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number,
  storageKey?: string
): Promise<T> {
  const now = Date.now();
  const cached = memoryCache.get(key);
  if (cached && cached.expiresAt > now) {
    return cached.value as T;
  }

  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = fetcher()
    .then((result) => {
      memoryCache.set(key, { value: result, expiresAt: Date.now() + ttlMs });
      if (storageKey) setSessionJson(storageKey, result);
      return result;
    })
    .finally(() => {
      inFlightRequests.delete(key);
    });

  inFlightRequests.set(key, promise);
  return promise;
}

/**
 * Synchronously reads cached student session info inside effects after mount.
 */
export function getCachedStudentMe(): StudentMeResponse | null {
  const mem = memoryCache.get('student_me');
  if (mem && mem.expiresAt > Date.now()) {
    return mem.value as StudentMeResponse;
  }
  return getSessionJson<StudentMeResponse>(STUDENT_ME_STORAGE_KEY);
}

/**
 * Fetches /api/student/me with concurrent in-flight deduplication and short TTL caching.
 */
export async function fetchStudentMe(forceRefresh = false): Promise<StudentMeResponse> {
  if (forceRefresh) {
    memoryCache.delete('student_me');
  }
  return fetchDeduplicated<StudentMeResponse>(
    'student_me',
    async () => {
      const res = await fetch('/api/student/me');
      if (!res.ok) return { authenticated: false };
      return (await res.json()) as StudentMeResponse;
    },
    15_000,
    STUDENT_ME_STORAGE_KEY
  );
}

/**
 * Clears cached student session and favorites data after login, logout, or profile updates.
 */
export function invalidateStudentCache(): void {
  memoryCache.delete('student_me');
  if (typeof window !== 'undefined') {
    try {
      sessionStorage.removeItem(STUDENT_ME_STORAGE_KEY);
      sessionStorage.removeItem('bb_favorites');
      sessionStorage.removeItem('bb_branding_logo');
    } catch {
      // ignore
    }
  }
}

/**
 * Fetches branding metadata once per session across header/footer/reminder components.
 */
export async function fetchPublicBranding(): Promise<{ siteLogo?: string | null }> {
  const cached = getSessionJson<{ siteLogo?: string | null }>(BRANDING_STORAGE_KEY);
  if (cached) return cached;

  return fetchDeduplicated(
    'branding',
    async () => {
      const res = await fetch('/api/admin/branding');
      if (!res.ok) return {};
      return (await res.json()) as { siteLogo?: string | null };
    },
    120_000,
    BRANDING_STORAGE_KEY
  );
}

/**
 * Fetches public read-only taxonomy lists (subjects, chapters, courses, years, material-types)
 * with concurrent deduplication and sessionStorage caching.
 */
export async function fetchPublicList<T>(endpoint: string, storageKey: string): Promise<T[]> {
  const cached = getSessionJson<T[]>(storageKey);
  if (Array.isArray(cached) && cached.length > 0) {
    // Revalidate in background once per page session if desired, return immediately
    return cached;
  }

  return fetchDeduplicated<T[]>(
    `list:${endpoint}`,
    async () => {
      const res = await fetch(endpoint);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? (data as T[]) : [];
    },
    120_000,
    storageKey
  );
}

/**
 * Deduplicates /api/analytics fetches across Hero and sub-components.
 */
export async function fetchPublicAnalytics<T>(): Promise<T | null> {
  return fetchDeduplicated<T | null>(
    'analytics',
    async () => {
      const res = await fetch('/api/analytics');
      if (!res.ok) return null;
      return (await res.json()) as T;
    },
    30_000
  );
}
