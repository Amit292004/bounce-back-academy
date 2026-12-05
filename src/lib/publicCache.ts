import { unstable_cache } from 'next/cache';
import prisma from '@/lib/prisma';
import { logger } from '@/lib/logger';
import { getActiveHeroAds, HeroAdData } from '@/lib/adConfig';

export interface HomePublicData {
  bannerMessage: string | null;
  users: number;
  papers: number;
  notes: number;
  videos: number;
  activeNow: number;
}

const DEFAULT_HOME_PUBLIC_DATA: HomePublicData = {
  bannerMessage: null,
  users: 0,
  papers: 0,
  notes: 0,
  videos: 0,
  activeNow: 0,
};

/**
 * Caches public homepage banner and aggregate counts across requests for 30s
 * so SSR does not block on 6 remote database roundtrips on every load.
 */
export const getCachedHomePublicData = unstable_cache(
  async (): Promise<HomePublicData> => {
    try {
      const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
      const [announcementsData, userCount, paperCount, noteCount, videoCount, activeNow] =
        await Promise.all([
          prisma.announcement.findMany({
            where: { isActive: true, type: 'BANNER' },
            orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
            take: 1,
          }),
          prisma.user.count({ where: { emailVerified: true } }),
          prisma.questionPaper.count(),
          prisma.note.count(),
          prisma.video.count(),
          prisma.activeSession.count({ where: { lastSeen: { gte: fiveMinutesAgo } } }),
        ]);

      return {
        bannerMessage: announcementsData[0]?.message ?? null,
        users: userCount,
        papers: paperCount,
        notes: noteCount,
        videos: videoCount,
        activeNow,
      };
    } catch (error) {
      logger.error('[publicCache] Failed to fetch home public data:', error);
      return DEFAULT_HOME_PUBLIC_DATA;
    }
  },
  ['home-public-data-v1'],
  { revalidate: 30, tags: ['home-public-data'] }
);

/**
 * Caches initial notes catalog for fast SSR page transitions.
 */
export const getCachedInitialNotes = unstable_cache(
  async () => {
    try {
      const raw = await prisma.note.findMany({
        include: { subject: true, chapter: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      return raw.map((n) => ({
        ...n,
        createdAt: n.createdAt instanceof Date ? n.createdAt.toISOString() : n.createdAt,
      }));
    } catch {
      return [];
    }
  },
  ['initial-notes-v1'],
  { revalidate: 45, tags: ['notes'] }
);

/**
 * Caches initial past question papers catalog for fast SSR page transitions.
 */
export const getCachedInitialPapers = unstable_cache(
  async () => {
    try {
      const raw = await prisma.questionPaper.findMany({
        include: { subject: true, year: true, chapter: true },
        orderBy: { createdAt: 'desc' },
        take: 50,
      });
      return raw.map((p) => ({
        ...p,
        year: p.year ? { id: p.year.id, year: p.year.year } : { id: '', year: '' },
        createdAt: p.createdAt instanceof Date ? p.createdAt.toISOString() : p.createdAt,
      }));
    } catch {
      return [];
    }
  },
  ['initial-papers-v1'],
  { revalidate: 45, tags: ['papers'] }
);

/**
 * Caches initial video lectures catalog for fast SSR page transitions.
 */
export const getCachedInitialVideos = unstable_cache(
  async () => {
    try {
      const raw = await prisma.video.findMany({
        include: { subject: true, chapter: true },
        orderBy: [{ lectureNumber: 'asc' }, { createdAt: 'desc' }],
        take: 50,
      });
      return raw.map((v) => ({
        ...v,
        createdAt: v.createdAt instanceof Date ? v.createdAt.toISOString() : v.createdAt,
      }));
    } catch {
      return [];
    }
  },
  ['initial-videos-v1'],
  { revalidate: 45, tags: ['videos'] }
);

/**
 * Caches approved student reviews for instant homepage and /api/reviews responses.
 */
export const getCachedApprovedReviews = unstable_cache(
  async () => {
    try {
      const reviews = await prisma.review.findMany({
        where: { approved: true },
        orderBy: { createdAt: 'desc' },
      });

      const seenQuotes = new Set<string>();
      const cleaned = reviews.filter((r) => {
        const normalizedQuote = (r.quote || '').trim().replace(/\s+/g, ' ').toLowerCase();
        if (normalizedQuote.length < 20) return false;
        if (seenQuotes.has(normalizedQuote)) return false;
        seenQuotes.add(normalizedQuote);
        return true;
      });

      return cleaned.map((r) => ({
        ...r,
        createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
      }));
    } catch {
      return [];
    }
  },
  ['approved-reviews-v1'],
  { revalidate: 60, tags: ['reviews'] }
);

/**
 * Resolves active homepage hero advertisements from PostgreSQL branding first,
 * falling back to local JSON config if DB is unavailable or unseeded.
 */
export const getCachedHeroAds = unstable_cache(
  async (): Promise<HeroAdData[]> => {
    try {
      const branding = await prisma.branding.findFirst();
      if (branding?.adMessage && branding.adMessage.startsWith('[')) {
        const parsed = JSON.parse(branding.adMessage) as HeroAdData[];
        if (Array.isArray(parsed)) {
          return parsed.filter((ad) => ad && ad.isActive && Boolean(ad.imageUrl?.trim()));
        }
      }
    } catch {
      // Fallback to local JSON config
    }
    return getActiveHeroAds();
  },
  ['hero-ads-v1'],
  { revalidate: 30, tags: ['hero-ads'] }
);
