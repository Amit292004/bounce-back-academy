"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useCart, CartCourse } from '@/context/CartContext';
import styles from './AddToCartButton.module.css';
import { ShoppingCart, Check, BookOpen, ArrowRight, Sparkles } from 'lucide-react';

interface AddToCartButtonProps {
  course: CartCourse;
  variant?: 'primary' | 'secondary' | 'compact' | 'large';
  showViewDetails?: boolean;
  className?: string;
}

export default function AddToCartButton({
  course,
  variant = 'primary',
  showViewDetails = false,
  className = '',
}: AddToCartButtonProps) {
  const { addToCart, isInCart, isEnrolled, openCart } = useCart();
  const [animating, setAnimating] = useState(false);

  const enrolled = isEnrolled(course.id) || course.alreadyEnrolled;
  const inCart = isInCart(course.id);
  const isFree = course.price === 0;

  const handleClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (enrolled) {
      window.location.href = `/premium/${course.id}`;
      return;
    }

    if (inCart) {
      openCart();
      return;
    }

    setAnimating(true);
    addToCart(course);
    setTimeout(() => setAnimating(false), 600);
  };

  const getVariantClass = () => {
    if (variant === 'compact') return styles.variantCompact;
    if (variant === 'large') return styles.variantLarge;
    if (variant === 'secondary') return `${styles.variantDefault} ${styles.variantSecondary}`;
    return styles.variantDefault;
  };

  const getSizeClass = () => {
    if (variant === 'compact') return styles.variantCompact;
    if (variant === 'large') return styles.variantLarge;
    return styles.variantDefault;
  };

  return (
    <div className={`${styles.btnContainer} ${className}`}>
      {enrolled ? (
        <Link
          href={`/premium/${course.id}`}
          className={`${styles.cartBtn} ${styles.btnEnrolled} ${getSizeClass()}`}
        >
          <BookOpen size={15} aria-hidden="true" />
          <span>Go to Course</span>
        </Link>
      ) : inCart ? (
        <button
          type="button"
          onClick={handleClick}
          className={`${styles.cartBtn} ${styles.btnInCart} ${getSizeClass()}`}
          aria-label={`View ${course.title} in cart`}
        >
          <Check size={15} aria-hidden="true" />
          <span>View Cart</span>
        </button>
      ) : isFree ? (
        <Link
          href={`/premium/${course.id}`}
          className={`${styles.cartBtn} ${styles.variantPrimary} ${getSizeClass()}`}
        >
          <Sparkles size={15} aria-hidden="true" />
          <span>Enroll Free</span>
        </Link>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className={`${styles.cartBtn} ${variant === 'secondary' ? styles.variantSecondary : styles.variantPrimary} ${getVariantClass()}`}
          disabled={animating}
          aria-label={`Add ${course.title} to cart`}
        >
          <ShoppingCart size={15} aria-hidden="true" />
          <span>{animating ? 'Added!' : 'Add to Cart'}</span>
        </button>
      )}

      {showViewDetails && (
        <Link
          href={`/premium/${course.id}`}
          className={`${styles.detailsLink} ${getSizeClass()}`}
        >
          <span>View Details</span>
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
