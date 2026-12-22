import type { Transition } from 'motion/react';

/** Shared Apple-inspired spring & easing curves for silky compositor-only motion. */
export const GLASS_SPRING: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 32,
  mass: 0.85,
};

export const PILL_SPRING: Transition = {
  type: 'spring',
  stiffness: 410,
  damping: 34,
  mass: 0.78,
};

export const VIEW_TRANSITION: Transition = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1],
};

export const SHEET_TRANSITION: Transition = {
  type: 'spring',
  stiffness: 340,
  damping: 32,
  mass: 0.9,
};

export const COLLAPSE_TRANSITION: Transition = {
  duration: 0.26,
  ease: [0.22, 1, 0.36, 1],
};
