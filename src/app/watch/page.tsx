import { cache } from 'react';
import type { Metadata } from 'next';
import { cookies } from 'next/headers';
import prisma from '@/lib/prisma';
import { verifyToken } from '@/lib/auth';
import { validateAllowedMediaUrl } from '@/lib/urlSecurity';
import { getViewLink } from '@/lib/utils';
import { normalizeClassName } from '@/lib/classNormalizer';
import WatchClient, {
  type WatchClientProps,
  type WatchPlaylistItem,
  type WatchRelatedResource,
} from './WatchClient';

export const dynamic = 'force-dynamic';

interface WatchSearchParams {
  id?: string;
  url?: string;
  title?: string;
  subtitle?: string;
  pdf?: string;
  premiumId?: string;
  contentId?: string;
}

interface WatchPageProps {
  searchParams: Promise<WatchSearchParams>;
}

function getYoutubeId(url: string | null | undefined): string | null {
  if (!url) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([^&?/\s]{11})/
  );
  return match ? match[1] : null;
}

function resolveSafeMediaSource(rawUrl?: string | null): { youtubeUrl?: string; directSrc?: string } {
  if (!rawUrl) return {};
  const trimmed = rawUrl.trim();
  if (!trimmed) return {};
  if (getYoutubeId(trimmed)) {
    return { youtubeUrl: trimmed };
  }
  const allowed = validateAllowedMediaUrl(trimmed);
  if (allowed) {
    return { directSrc: allowed.toString() };
  }
  return {};
}

function resolveSafePdfUrl(rawPdf?: string | null): string | null {
  if (!rawPdf) return null;
  const trimmed = rawPdf.trim();
  if (!trimmed || trimmed === '#') return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function buildResourceViewerHref(rawUrl: string | null | undefined, title: string): string | null {
  const safeUrl = resolveSafePdfUrl(rawUrl);
  if (!safeUrl) return null;
  const base = getViewLink(safeUrl);
  if (base.startsWith('/view')) {
    return `${base}&title=${encodeURIComponent(title)}`;
  }
  return base;
}

function buildClassCandidates(rawClass: string): string[] {
  const trimmed = rawClass.trim();
  if (!trimmed) return [];
  const normalized = normalizeClassName(trimmed);
  const numOnly = normalized.replace(/^Class\s+/i, '').trim();
  return Array.from(new Set([trimmed, normalized, numOnly].filter(Boolean)));
}

const getWatchPageData = cache(async (paramsKey: string): Promise<WatchClientProps> => {
  const params = JSON.parse(paramsKey) as WatchSearchParams;
  const { id, url, title, subtitle, pdf, premiumId, contentId } = params;

  // Check student authentication safely
  let userId: string | null = null;
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get('student_token')?.value;
    if (token) {
      const payload = await verifyToken(token);
      if (payload?.userId) {
        userId = payload.userId as string;
      }
    }
  } catch {
    userId = null;
  }

  // 1. Premium course lecture mode (strict purchase gate)
  if (premiumId && contentId) {
    try {
      const [premiumItem, contents] = await Promise.all([
        prisma.premiumItem.findUnique({
          where: { id: premiumId },
          select: { id: true, title: true },
        }),
        prisma.premiumContent.findMany({
          where: { premiumItemId: premiumId },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        }),
      ]);

      if (!premiumItem) {
        return {
          mode: 'empty',
          video: null,
          playlist: [],
          playlistHeading: 'Course Lectures',
          playlistSub: '',
          isAuthenticated: Boolean(userId),
          backHref: '/premium',
          backLabel: 'All Courses',
          currentHref: `/watch?premiumId=${encodeURIComponent(premiumId)}&contentId=${encodeURIComponent(contentId)}`,
        };
      }

      let isUnlocked = false;
      let completedIds = new Set<string>();

      if (userId) {
        const purchase = await prisma.purchase.findUnique({
          where: { userId_premiumItemId: { userId, premiumItemId: premiumId } },
          select: { id: true },
        });
        isUnlocked = Boolean(purchase);

        if (isUnlocked && contents.length > 0) {
          const completions = await prisma.lessonCompletion.findMany({
            where: {
              userId,
              contentId: { in: contents.map((c) => c.id) },
            },
            select: { contentId: true },
          });
          completedIds = new Set(completions.map((c) => c.contentId));
        }
      }

      if (!isUnlocked) {
        return {
          mode: 'locked',
          video: null,
          playlist: [],
          playlistHeading: 'Course Lectures',
          playlistSub: premiumItem.title,
          isAuthenticated: Boolean(userId),
          backHref: `/premium/${encodeURIComponent(premiumId)}`,
          backLabel: 'Back to Course',
          currentHref: `/watch?premiumId=${encodeURIComponent(premiumId)}&contentId=${encodeURIComponent(contentId)}`,
          lockedCourseTitle: premiumItem.title,
        };
      }

      const target = contents.find((c) => c.id === contentId && c.contentType === 'VIDEO');
      if (!target) {
        return {
          mode: 'empty',
          video: null,
          playlist: [],
          playlistHeading: 'Course Lectures',
          playlistSub: premiumItem.title,
          isAuthenticated: Boolean(userId),
          backHref: `/premium/${encodeURIComponent(premiumId)}`,
          backLabel: 'Back to Course',
          currentHref: `/watch?premiumId=${encodeURIComponent(premiumId)}&contentId=${encodeURIComponent(contentId)}`,
        };
      }

      const siblingVideos = contents.filter(
        (c) =>
          c.contentType === 'VIDEO' &&
          (target.moduleId ? c.moduleId === target.moduleId : !c.moduleId)
      );
      const playlistSource = siblingVideos.length > 1
        ? siblingVideos
        : contents.filter((c) => c.contentType === 'VIDEO');

      const playlist: WatchPlaylistItem[] = playlistSource.map((v, idx) => ({
        id: v.id,
        title: v.title,
        href: `/watch?premiumId=${encodeURIComponent(premiumId)}&contentId=${encodeURIComponent(v.id)}`,
        youtubeUrl: v.youtubeLink || '',
        lectureNumber: v.sortOrder || idx + 1,
        isCompleted: completedIds.has(v.id),
      }));

      const relatedResources: WatchRelatedResource[] = contents
        .filter(
          (c) =>
            (c.contentType === 'NOTE' || c.contentType === 'PAPER') &&
            (!target.moduleId || c.moduleId === target.moduleId)
        )
        .slice(0, 8)
        .reduce<WatchRelatedResource[]>((acc, c) => {
          const href = buildResourceViewerHref(c.viewUrl || c.downloadUrl, c.title);
          if (!href) return acc;
          acc.push({
            id: c.id,
            kind: c.contentType === 'PAPER' ? 'PAPER' : 'NOTE',
            title: c.title,
            subtitle: c.contentType === 'PAPER' ? 'Course Question Paper' : 'Course Notes PDF',
            href,
          });
          return acc;
        }, []);

      const media = resolveSafeMediaSource(target.youtubeLink);

      return {
        mode: 'premium',
        video: {
          id: target.id,
          contentId: target.id,
          premiumId,
          title: target.title,
          subtitle: `${premiumItem.title} · Premium Lecture`,
          youtubeUrl: media.youtubeUrl,
          directSrc: media.directSrc,
          description: target.description,
          lectureNumber: target.sortOrder || undefined,
          isCompleted: completedIds.has(target.id),
        },
        playlist,
        playlistHeading: 'Course Lectures',
        playlistSub: premiumItem.title,
        relatedResources,
        isAuthenticated: Boolean(userId),
        backHref: `/premium/${encodeURIComponent(premiumId)}`,
        backLabel: 'Back to Course',
        currentHref: `/watch?premiumId=${encodeURIComponent(premiumId)}&contentId=${encodeURIComponent(target.id)}`,
      };
    } catch {
      return {
        mode: 'empty',
        video: null,
        playlist: [],
        playlistHeading: 'Course Lectures',
        playlistSub: '',
        isAuthenticated: Boolean(userId),
        backHref: '/premium',
        backLabel: 'All Courses',
        currentHref: '/watch',
      };
    }
  }

  // 2. Public Video lecture mode (by DB id)
  if (id) {
    try {
      const video = await prisma.video.findUnique({
        where: { id },
        include: { subject: true, chapter: true },
      });

      if (!video) {
        return {
          mode: 'empty',
          video: null,
          playlist: [],
          playlistHeading: 'Up Next',
          playlistSub: '',
          isAuthenticated: Boolean(userId),
          backHref: '/videos',
          backLabel: 'All Videos',
          currentHref: `/watch?id=${encodeURIComponent(id)}`,
        };
      }

      const siblingWhere = video.chapterId
        ? { chapterId: video.chapterId }
        : {
            category: video.category,
            ...(video.subjectId ? { subjectId: video.subjectId } : {}),
          };

      const classCandidates = buildClassCandidates(video.category);
      const resourceFilter = video.chapterId
        ? { chapterId: video.chapterId }
        : {
            ...(classCandidates.length > 0 ? { className: { in: classCandidates } } : {}),
            ...(video.subjectId ? { subjectId: video.subjectId } : {}),
          };

      const [siblings, userLike, userFavorite, matchingNotes, matchingPapers, matchingQuizzes] = await Promise.all([
        prisma.video.findMany({
          where: siblingWhere,
          include: { subject: true, chapter: true },
          orderBy: [{ lectureNumber: 'asc' }, { createdAt: 'desc' }],
          take: 30,
        }),
        userId
          ? prisma.like.findUnique({
              where: {
                userId_targetId_targetType: {
                  userId,
                  targetId: video.id,
                  targetType: 'VIDEO',
                },
              },
              select: { id: true },
            })
          : Promise.resolve(null),
        userId
          ? prisma.favorite.findUnique({
              where: {
                userId_targetId_targetType: {
                  userId,
                  targetId: video.id,
                  targetType: 'VIDEO',
                },
              },
              select: { id: true },
            })
          : Promise.resolve(null),
        prisma.note
          .findMany({
            where: resourceFilter,
            include: { subject: true, chapter: true },
            orderBy: { createdAt: 'desc' },
            take: 6,
          })
          .catch(() => []),
        prisma.questionPaper
          .findMany({
            where: resourceFilter,
            include: { subject: true, year: true },
            orderBy: { createdAt: 'desc' },
            take: 6,
          })
          .catch(() => []),
        prisma.quiz
          .findMany({
            where: resourceFilter,
            include: { subject: true, _count: { select: { questions: true } } },
            orderBy: { createdAt: 'desc' },
            take: 4,
          })
          .catch(() => []),
      ]);

      let playlistSource = siblings;
      let playlistHeading = video.chapter ? 'Chapter Lectures' : 'Subject Lectures';
      let playlistSub = video.chapter
        ? `Ch ${video.chapter.number}: ${video.chapter.name}`
        : `${video.category}${video.subject ? ` · ${video.subject.name}` : ''}`;

      // When a chapter/subject has only 1 video, surface other lectures from the same class or academy
      if (playlistSource.length <= 1) {
        const sameClassVideos = await prisma.video
          .findMany({
            where: {
              category: { in: classCandidates.length > 0 ? classCandidates : [video.category] },
              id: { not: video.id },
            },
            include: { subject: true, chapter: true },
            orderBy: [{ createdAt: 'desc' }],
            take: 14,
          })
          .catch(() => []);

        if (sameClassVideos.length > 0) {
          playlistSource = [video, ...sameClassVideos];
          playlistHeading = `More in ${video.category}`;
          playlistSub = video.subject?.name ? `${video.subject.name} & related subjects` : 'Related class lectures';
        } else {
          const recentVideos = await prisma.video
            .findMany({
              where: { id: { not: video.id } },
              include: { subject: true, chapter: true },
              orderBy: { createdAt: 'desc' },
              take: 12,
            })
            .catch(() => []);
          if (recentVideos.length > 0) {
            playlistSource = [video, ...recentVideos];
            playlistHeading = 'Recommended Lectures';
            playlistSub = 'Popular academy lessons';
          }
        }
      }

      const playlist: WatchPlaylistItem[] = playlistSource.map((v) => ({
        id: v.id,
        title: v.title,
        href: `/watch?id=${encodeURIComponent(v.id)}`,
        youtubeUrl: v.youtubeLink,
        lectureNumber: v.lectureNumber,
        subtitle: `${v.category}${v.subject ? ` · ${v.subject.name}` : ''}`,
      }));

      const relatedResources: WatchRelatedResource[] = [];
      for (const note of matchingNotes) {
        const href = buildResourceViewerHref(note.viewUrl || note.downloadFile, note.title);
        if (href) {
          relatedResources.push({
            id: `note_${note.id}`,
            kind: 'NOTE',
            title: note.title,
            subtitle: `${note.subject?.name || note.className}${note.chapter ? ` · Ch ${note.chapter.number}` : ''}`,
            href,
          });
        }
      }
      for (const paper of matchingPapers) {
        const href = buildResourceViewerHref(paper.viewUrl || paper.downloadFile, paper.title);
        if (href) {
          relatedResources.push({
            id: `paper_${paper.id}`,
            kind: 'PAPER',
            title: paper.title,
            subtitle: `${paper.subject?.name || paper.className}${paper.year?.year ? ` · ${paper.year.year}` : ''}`,
            href,
          });
        }
      }
      for (const quiz of matchingQuizzes) {
        relatedResources.push({
          id: `quiz_${quiz.id}`,
          kind: 'QUIZ',
          title: quiz.title,
          subtitle: `${quiz.subject?.name || quiz.className} · ${quiz._count.questions} Qs`,
          href: `/quiz?class=${encodeURIComponent(quiz.className)}`,
        });
      }

      const subtitleParts = [
        video.category,
        video.subject?.name,
        video.lectureNumber > 0 ? `Lecture ${video.lectureNumber}` : null,
      ].filter(Boolean);

      const media = resolveSafeMediaSource(video.youtubeLink);

      return {
        mode: 'video',
        video: {
          id: video.id,
          title: video.title,
          subtitle: subtitleParts.join(' · ') || 'Video Lecture',
          youtubeUrl: media.youtubeUrl,
          directSrc: media.directSrc,
          pdfUrl: video.pdfUrl,
          category: video.category,
          subjectName: video.subject?.name || null,
          chapterId: video.chapterId,
          chapterName: video.chapter ? `Ch ${video.chapter.number}: ${video.chapter.name}` : null,
          lectureNumber: video.lectureNumber,
          likesCount: video.likesCount,
          sharesCount: video.sharesCount,
          favoritesCount: video.favoritesCount,
          isLiked: Boolean(userLike),
          isFavorited: Boolean(userFavorite),
        },
        playlist,
        playlistHeading,
        playlistSub,
        relatedResources,
        isAuthenticated: Boolean(userId),
        backHref: `/videos?class=${encodeURIComponent(video.category)}${
          video.subjectId ? `&subject=${encodeURIComponent(video.subjectId)}` : ''
        }`,
        backLabel: 'All Videos',
        currentHref: `/watch?id=${encodeURIComponent(video.id)}`,
      };
    } catch {
      return {
        mode: 'empty',
        video: null,
        playlist: [],
        playlistHeading: 'Up Next',
        playlistSub: '',
        isAuthenticated: Boolean(userId),
        backHref: '/videos',
        backLabel: 'All Videos',
        currentHref: `/watch?id=${encodeURIComponent(id)}`,
      };
    }
  }

  // 3. Direct URL mode (/watch?url=...&title=...)
  if (url) {
    const media = resolveSafeMediaSource(url);
    if (!media.youtubeUrl && !media.directSrc) {
      return {
        mode: 'empty',
        video: null,
        playlist: [],
        playlistHeading: 'Up Next',
        playlistSub: '',
        isAuthenticated: Boolean(userId),
        backHref: '/videos',
        backLabel: 'All Videos',
        currentHref: '/watch',
      };
    }

    const safePdf = resolveSafePdfUrl(pdf);
    const sp = new URLSearchParams();
    sp.set('url', url);
    if (title) sp.set('title', title);
    if (subtitle) sp.set('subtitle', subtitle);
    if (safePdf) sp.set('pdf', safePdf);

    return {
      mode: 'direct',
      video: {
        title: title || 'Video Lecture',
        subtitle: subtitle || 'Online Class Lecture',
        youtubeUrl: media.youtubeUrl,
        directSrc: media.directSrc,
        pdfUrl: safePdf,
      },
      playlist: [],
      playlistHeading: 'Up Next',
      playlistSub: '',
      isAuthenticated: Boolean(userId),
      backHref: '/videos',
      backLabel: 'All Videos',
      currentHref: `/watch?${sp.toString()}`,
    };
  }

  // 4. Empty state (no id or url)
  return {
    mode: 'empty',
    video: null,
    playlist: [],
    playlistHeading: 'Up Next',
    playlistSub: '',
    isAuthenticated: Boolean(userId),
    backHref: '/videos',
    backLabel: 'All Videos',
    currentHref: '/watch',
  };
});

export async function generateMetadata({ searchParams }: WatchPageProps): Promise<Metadata> {
  const sp = await searchParams;
  const data = await getWatchPageData(JSON.stringify(sp));

  if (data.video?.title) {
    return {
      title: data.video.title,
      description: data.video.subtitle
        ? `Watch ${data.video.title} (${data.video.subtitle}) on Bounce Back Academy.`
        : `Watch ${data.video.title} on Bounce Back Academy.`,
    };
  }

  return {
    title: 'Video Player',
  };
}

export default async function WatchPage({ searchParams }: WatchPageProps) {
  const sp = await searchParams;
  const props = await getWatchPageData(JSON.stringify(sp));

  return <WatchClient key={props.currentHref} {...props} />;
}
