"use client";

import { useState, useRef } from 'react';
import { FaHeart, FaRegHeart, FaShareAlt, FaBookmark, FaRegBookmark } from 'react-icons/fa';
import { logger } from '@/lib/logger';
import { recordStudyAction } from '@/lib/studyProgress';

interface InteractionButtonsProps {
  targetId: string;
  targetType: 'VIDEO' | 'NOTE' | 'PAPER' | 'QUIZ';
  initialLikes?: number;
  initialShares?: number;
  initialFavorites?: number;
  isLiked?: boolean;
  isFavorited?: boolean;
  isAuthenticated: boolean;
}

export default function InteractionButtons({
  targetId,
  targetType,
  initialLikes = 0,
  initialShares = 0,
  initialFavorites = 0,
  isLiked: initialIsLiked = false,
  isFavorited: initialIsFavorited = false,
  isAuthenticated
}: InteractionButtonsProps) {
  const [likes, setLikes] = useState(initialLikes);
  const [shares, setShares] = useState(initialShares);
  const [favorites, setFavorites] = useState(initialFavorites);
  const [isLiked, setIsLiked] = useState(initialIsLiked);
  const [isFavorited, setIsFavorited] = useState(initialIsFavorited);
  const [feedback, setFeedback] = useState<string | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const showFeedback = (msg: string) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setFeedback(msg);
    timerRef.current = setTimeout(() => setFeedback(null), 2400);
  };

  const handleLike = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      showFeedback('Sign in to like study items');
      return;
    }

    const newIsLiked = !isLiked;
    setIsLiked(newIsLiked);
    setLikes((prev) => (newIsLiked ? prev + 1 : Math.max(0, prev - 1)));

    try {
      const res = await fetch('/api/interactions/like', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, targetType })
      });
      if (!res.ok) throw new Error();
    } catch {
      setIsLiked(!newIsLiked);
      setLikes((prev) => (!newIsLiked ? prev + 1 : Math.max(0, prev - 1)));
      showFeedback('Could not update like');
    }
  };

  const handleFavorite = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthenticated) {
      showFeedback('Sign in to save favorites');
      return;
    }

    const newIsFavorited = !isFavorited;
    setIsFavorited(newIsFavorited);
    setFavorites((prev) => (newIsFavorited ? prev + 1 : Math.max(0, prev - 1)));

    try {
      const res = await fetch('/api/interactions/favorite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, targetType })
      });
      if (!res.ok) throw new Error();
      if (newIsFavorited) {
        recordStudyAction(5);
        showFeedback('Saved to Favorites');
      } else {
        showFeedback('Removed from Favorites');
      }
      try {
        sessionStorage.removeItem('bb_favorites');
      } catch {}
    } catch {
      setIsFavorited(!newIsFavorited);
      setFavorites((prev) => (!newIsFavorited ? prev + 1 : Math.max(0, prev - 1)));
      showFeedback('Could not update favorite');
    }
  };

  const handleShare = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Bounce Back Academy',
          text: 'Check out this educational content on Bounce Back Academy!',
          url: window.location.href
        });
      } else {
        await navigator.clipboard.writeText(window.location.href);
        showFeedback('Link copied');
      }

      setShares((prev) => prev + 1);
      await fetch('/api/interactions/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, targetType })
      });
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        logger.error('Share error:', error);
      }
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.75rem', paddingTop: '0.75rem', borderTop: '1px solid var(--surface-border)' }}>
      <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleLike}
          title="Like"
          aria-label={isLiked ? 'Unlike' : 'Like'}
          style={{ background: 'transparent', border: 'none', color: isLiked ? '#ef4444' : 'var(--secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 500, padding: 0, transition: 'var(--transition)' }}
        >
          {isLiked ? <FaHeart style={{ fontSize: '1rem' }} /> : <FaRegHeart style={{ fontSize: '1rem' }} />}
          <span>{likes}</span>
        </button>

        <button
          type="button"
          onClick={handleFavorite}
          title="Add to Favorite"
          aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
          style={{ background: 'transparent', border: 'none', color: isFavorited ? 'var(--brand-orange-text)' : 'var(--secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 500, padding: 0, transition: 'var(--transition)' }}
        >
          {isFavorited ? <FaBookmark style={{ fontSize: '1rem' }} /> : <FaRegBookmark style={{ fontSize: '1rem' }} />}
          <span>{favorites}</span>
        </button>

        <button
          type="button"
          onClick={handleShare}
          title="Share"
          aria-label="Share link"
          style={{ background: 'transparent', border: 'none', color: 'var(--secondary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', fontWeight: 500, padding: 0, transition: 'var(--transition)' }}
        >
          <FaShareAlt style={{ fontSize: '1rem' }} />
          <span>{shares}</span>
        </button>
      </div>
      {feedback && (
        <span
          role="status"
          style={{
            fontSize: '0.72rem',
            fontWeight: 600,
            color: 'var(--brand-orange-text)',
          }}
        >
          {feedback}
        </span>
      )}
    </div>
  );
}
