"use client";

import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, useRef } from "react";

const BLOBS = [
  {
    className: "ig-blob ig-blob--brand",
    animate: {
      x: [0, 160, -90, 0],
      y: [0, -120, 90, 0],
      scale: [1, 1.18, 1.04, 1],
    },
    transition: { duration: 16, ease: "easeInOut", repeat: Infinity },
  },
  {
    className: "ig-blob ig-blob--accent",
    animate: {
      x: [0, -140, 100, 0],
      y: [0, 100, -80, 0],
      scale: [1, 1.12, 0.94, 1],
    },
    transition: { duration: 20, ease: "easeInOut", repeat: Infinity, delay: 1 },
  },
  {
    className: "ig-blob ig-blob--cool",
    animate: {
      x: [0, 100, -150, 0],
      y: [0, -90, 120, 0],
      scale: [1, 1.08, 1.2, 1],
    },
    transition: { duration: 24, ease: "easeInOut", repeat: Infinity, delay: 2 },
  },
];

/**
 * Animated mesh backdrop: three blurred theme-coloured glow blobs drift on a
 * flat #E8E9E9 canvas, over a faint grid. The pointer adds a soft spotlight
 * and a small parallax shift so the background reacts to movement.
 */
export function InteractiveGradient({ className = "" }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);

  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.35);
  const x = useSpring(pointerX, { stiffness: 55, damping: 22, mass: 0.8 });
  const y = useSpring(pointerY, { stiffness: 55, damping: 22, mass: 0.8 });

  const xPct = useTransform(x, (value) => `${(value * 100).toFixed(2)}%`);
  const yPct = useTransform(y, (value) => `${(value * 100).toFixed(2)}%`);
  const glow = useMotionTemplate`radial-gradient(42vmax circle at ${xPct} ${yPct}, color-mix(in srgb, var(--brand) 22%, transparent), transparent 68%)`;

  const fieldX = useTransform(x, [0, 1], [24, -24]);
  const fieldY = useTransform(y, [0, 1], [18, -18]);

  useEffect(() => {
    if (reduce) return undefined;

    const onPointerMove = (event) => {
      if (event.pointerType === "touch") return;
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      pointerX.set(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)));
      pointerY.set(Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)));
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [pointerX, pointerY, reduce]);

  return (
    <div
      ref={ref}
      className={`interactive-gradient ${className}`.trim()}
      aria-hidden="true"
    >
      <motion.div
        className="interactive-gradient__field"
        style={reduce ? undefined : { x: fieldX, y: fieldY }}
      >
        {BLOBS.map(({ className: blobClass, animate, transition }) => (
          <motion.span
            key={blobClass}
            className={blobClass}
            animate={reduce ? undefined : animate}
            transition={transition}
          />
        ))}
      </motion.div>
      <span className="interactive-gradient__grid" />
      <motion.div className="interactive-gradient__glow" style={{ background: glow }} />
    </div>
  );
}
