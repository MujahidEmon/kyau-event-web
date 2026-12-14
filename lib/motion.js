/**
 * Shared motion tokens. Variants only carry values; the timing lives in
 * MotionConfig (`components/ui/motion.jsx`) so every surface moves alike.
 */
export const EASE_OUT = [0.22, 1, 0.36, 1];
export const EASE_IN_OUT = [0.65, 0, 0.35, 1];

/** Shared springs: one family for chrome, one softer for modal surfaces. */
export const SPRING = { type: "spring", stiffness: 420, damping: 34 };
export const SPRING_SOFT = { type: "spring", stiffness: 380, damping: 32, mass: 0.7 };
export const SPRING_TOAST = { ...SPRING, mass: 0.6 };
export const DURATION = { fast: 0.2, base: 0.38, slow: 0.56 };

export const fadeIn = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
};

export const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0 },
};

export const scaleIn = {
  hidden: { opacity: 0, y: 10, scale: 0.97 },
  visible: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: 6, scale: 0.98 },
};

export const overlay = {
  hidden: { opacity: 0 },
  visible: { opacity: 1 },
  exit: { opacity: 0 },
};

export const staggerItem = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
};

export function staggerContainer({ step = 0.06, delay = 0 } = {}) {
  return {
    hidden: {},
    visible: { transition: { staggerChildren: step, delayChildren: delay } },
  };
}
