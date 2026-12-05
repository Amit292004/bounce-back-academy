import { NextResponse } from 'next/server';
import { getCachedHomePublicData } from '@/lib/publicCache';
import { logger } from '@/lib/logger';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const publicData = await getCachedHomePublicData();
    return NextResponse.json(
      {
        users: publicData.users,
        papers: publicData.papers,
        notes: publicData.notes,
        videos: publicData.videos,
        activeNow: publicData.activeNow,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=20, stale-while-revalidate=60',
        },
      }
    );
  } catch (error) {
    logger.error('[analytics] DB error:', error);
    return NextResponse.json({
      users: 0,
      papers: 0,
      notes: 0,
      videos: 0,
      activeNow: 0,
    });
  }
}
