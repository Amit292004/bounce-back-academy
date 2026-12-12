'use client';

import React, { useState } from 'react';
import { getDriveImageUrl } from '@/lib/driveImage';
import { BookOpen, Sparkles, Video as VideoIcon, FileText, Award } from 'lucide-react';

interface SafeImageProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src?: string | null;
  alt: string;
  fallbackType?: 'NOTE' | 'PAPER' | 'VIDEO' | 'COURSE' | 'LECTURE' | 'QUIZ' | 'DEFAULT';
  fallbackText?: string;
  containerClassName?: string;
  aspectRatio?: 'video' | 'square' | 'banner' | 'auto';
}

export default function SafeImage({
  src,
  alt,
  fallbackType = 'DEFAULT',
  fallbackText,
  containerClassName = '',
  className = '',
  aspectRatio = 'auto',
  style,
  ...props
}: SafeImageProps) {
  const [hasError, setHasError] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const resolvedSrc = src ? getDriveImageUrl(src) : null;

  const getFallbackIcon = () => {
    switch (fallbackType) {
      case 'NOTE':
        return <FileText size={28} className="safe-image-icon" />;
      case 'PAPER':
        return <Award size={28} className="safe-image-icon" />;
      case 'VIDEO':
      case 'LECTURE':
        return <VideoIcon size={28} className="safe-image-icon" />;
      case 'COURSE':
        return <Sparkles size={28} className="safe-image-icon" />;
      default:
        return <BookOpen size={28} className="safe-image-icon" />;
    }
  };

  const getFallbackGradient = () => {
    switch (fallbackType) {
      case 'NOTE':
      case 'PAPER':
      case 'VIDEO':
      case 'LECTURE':
      case 'COURSE':
        return 'var(--surface-card)';
      default:
        return 'var(--surface-tint)';
    }
  };

  const aspectStyles: Record<string, React.CSSProperties> = {
    video: { aspectRatio: '16 / 9', width: '100%' },
    square: { aspectRatio: '1 / 1', width: '100%' },
    banner: { aspectRatio: '21 / 9', width: '100%' },
    auto: { width: '100%' },
  };

  if (!resolvedSrc || hasError) {
    return (
      <div
        className={`safe-image-fallback ${containerClassName}`}
        style={{
          ...aspectStyles[aspectRatio],
          background: getFallbackGradient(),
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 'var(--radius-sm)',
          color: 'var(--secondary)',
          padding: '1rem',
          textAlign: 'center',
          border: '1px solid var(--surface-border)',
          position: 'relative',
          overflow: 'hidden',
          ...style,
        }}
      >
        <div style={{ marginBottom: '0.4rem', color: 'var(--accent-text)' }} aria-hidden="true">
          {getFallbackIcon()}
        </div>
        <span
          style={{
            fontSize: '0.78rem',
            fontWeight: 600,
            color: 'var(--secondary)',
            maxWidth: '90%',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {fallbackText || alt}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`safe-image-container ${containerClassName}`}
      style={{
        ...aspectStyles[aspectRatio],
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '8px',
        background: 'var(--surface)',
        ...style,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={resolvedSrc}
        alt={alt}
        className={className}
        onError={() => setHasError(true)}
        onLoad={() => setIsLoading(false)}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          display: hasError ? 'none' : 'block',
          transition: 'opacity 0.25s ease',
          opacity: isLoading ? 0.4 : 1,
        }}
        {...props}
      />
    </div>
  );
}
