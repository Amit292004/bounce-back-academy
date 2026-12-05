import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { checkRateLimit } from '@/lib/rateLimit';
import { getCachedApprovedReviews } from '@/lib/publicCache';

// POST /api/reviews — submit a new review
export async function POST(request: NextRequest) {
  const limited = await checkRateLimit(request, 5, 600);
  if (limited) return limited;

  try {
    const body = await request.json();
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const className = typeof body?.className === 'string' ? body.className.trim() : '';
    const quote = typeof body?.quote === 'string' ? body.quote.trim() : '';
    const score = typeof body?.score === 'string' ? body.score.trim().slice(0, 24) : null;

    if (!name || !className || !quote) {
      return NextResponse.json({ error: 'Name, class and review are required.' }, { status: 400 });
    }
    if (name.length > 100) return NextResponse.json({ error: 'Name too long.' }, { status: 400 });
    if (quote.length < 20) return NextResponse.json({ error: 'Please write at least 20 characters in your review.' }, { status: 400 });
    if (quote.length > 1000) return NextResponse.json({ error: 'Review too long (max 1000 chars).' }, { status: 400 });

    const review = await prisma.review.create({
      data: { name, className, quote, score: score || null, approved: false },
    });

    return NextResponse.json({ success: true, id: review.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: 'Failed to submit review.' }, { status: 500 });
  }
}

// GET /api/reviews — fetch approved reviews for homepage
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const limit = searchParams.get('limit');
    const cleaned = await getCachedApprovedReviews();
    const maxItems = limit === 'all' ? cleaned.length : Number(limit) || 9;
    return NextResponse.json(cleaned.slice(0, maxItems), {
      headers: {
        'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=120',
      },
    });
  } catch {
    return NextResponse.json({ error: 'Failed to fetch reviews.' }, { status: 500 });
  }
}
