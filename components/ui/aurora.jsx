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

/**
 * Ambient aurora: a slowly rotating conic wash, three drifting brand blobs and
 * a pointer-following spotlight. Colours come from the theme variables only.
 */
export function Aurora({ className = "", variant = "hero" }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.25);
  const x = useSpring(pointerX, { stiffness: 70, damping: 22, mass: 0.6 });
  const y = useSpring(pointerY, { stiffness: 70, damping: 22, mass: 0.6 });
  const xPct = useTransform(x, (value) => `${(value * 100).toFixed(1)}%`);
  const yPct = useTransform(y, (value) => `${(value * 100).toFixed(1)}%`);
  const spotlight = useMotionTemplate`radial-gradient(460px circle at ${xPct} ${yPct}, color-mix(in srgb, var(--brand) 18%, transparent), transparent 72%)`;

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

  const drift = reduce
    ? {}
    : {
        animate: {
          x: [0, 40, -18, 0],
          y: [0, -30, 22, 0],
          scale: [1, 1.08, 1.02, 1],
        },
        transition: { duration: 26, ease: "easeInOut", repeat: Infinity },
      };

  return (
    <div
      ref={ref}
      className={`aurora aurora--${variant} ${className}`.trim()}
      aria-hidden="true"
    >
      <motion.div className="aurora__spot" style={{ background: spotlight }} />

      <motion.div
        className="aurora__ring"
        animate={reduce ? undefined : { rotate: 360 }}
        transition={{ duration: 80, ease: "linear", repeat: Infinity }}
      />

      <motion.span className="aurora__blob aurora__blob--brand" {...drift} />
      <motion.span
        className="aurora__blob aurora__blob--accent"
        {...(reduce
          ? {}
          : {
              animate: { x: [0, -34, 20, 0], y: [0, 26, -18, 0], scale: [1, 1.06, 0.98, 1] },
              transition: {
                duration: 32,
                ease: "easeInOut",
                repeat: Infinity,
                delay: 1.5,
              },
            })}
      />
      <motion.span
        className="aurora__blob aurora__blob--cool"
        {...(reduce
          ? {}
          : {
              animate: { x: [0, 26, -32, 0], y: [0, -20, 26, 0], scale: [1, 1.04, 1.08, 1] },
              transition: {
                duration: 38,
                ease: "easeInOut",
                repeat: Infinity,
                delay: 3,
              },
            })}
      />
    </div>
  );
}
