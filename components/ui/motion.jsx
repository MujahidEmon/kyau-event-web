"use client";

import { animate, motion, MotionConfig, useReducedMotion, useSpring } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { EASE_OUT, staggerContainer, staggerItem } from "@/lib/motion";

const BASE_TRANSITION = { duration: 0.38, ease: EASE_OUT };

/**
 * One place that owns timing and respects the OS "reduce motion" setting.
 * Transforms are disabled automatically for users who ask for less motion;
 * opacity still animates so state changes remain legible.
 */
export function MotionProvider({ children }) {
  return (
    <MotionConfig reducedMotion="user" transition={BASE_TRANSITION}>
      {children}
    </MotionConfig>
  );
}

export function FadeIn({ children, className, delay = 0, y = 14, inView = false }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      animate={inView ? undefined : { opacity: 1, y: 0 }}
      whileInView={inView ? { opacity: 1, y: 0 } : undefined}
      viewport={inView ? { once: true, amount: 0.2 } : undefined}
      transition={{ ...BASE_TRANSITION, delay }}
    >
      {children}
    </motion.div>
  );
}

export function Stagger({
  children,
  className,
  delay = 0,
  step = 0.06,
  inView = false,
  amount = 0.2,
}) {
  return (
    <motion.div
      className={className}
      variants={staggerContainer({ step, delay })}
      initial="hidden"
      animate={inView ? undefined : "visible"}
      whileInView={inView ? "visible" : undefined}
      viewport={inView ? { once: true, amount } : undefined}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({ children, className, as = "div", hover = false, tilt = false }) {
  if (tilt) {
    return (
      <TiltItem className={className} as={as}>
        {children}
      </TiltItem>
    );
  }

  const Component = motion[as] ?? motion.div;
  return (
    <Component
      className={className}
      variants={staggerItem}
      whileHover={hover ? { y: -3 } : undefined}
      whileTap={hover ? { scale: 0.995 } : undefined}
      transition={hover ? { type: "spring", stiffness: 320, damping: 26 } : undefined}
    >
      {children}
    </Component>
  );
}

function TiltItem({ children, className, as = "div" }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const rotateX = useSpring(0, { stiffness: 260, damping: 22, mass: 0.4 });
  const rotateY = useSpring(0, { stiffness: 260, damping: 22, mass: 0.4 });
  const Component = motion[as] ?? motion.div;

  const reset = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <Component
      ref={ref}
      className={className}
      variants={staggerItem}
      style={{ rotateX, rotateY, transformPerspective: 900 }}
      onPointerMove={(event) => {
        if (reduce || event.pointerType === "touch") return;
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        const px = (event.clientX - rect.left) / rect.width - 0.5;
        const py = (event.clientY - rect.top) / rect.height - 0.5;
        rotateY.set(px * 10);
        rotateX.set(-py * 10);
      }}
      onPointerLeave={reset}
    >
      {children}
    </Component>
  );
}

/**
 * Pulls its child toward the pointer, then springs back. Wraps a single
 * interactive element (link or button).
 */
export function Magnetic({ children, className = "", strength = 10 }) {
  const reduce = useReducedMotion();
  const ref = useRef(null);
  const x = useSpring(0, { stiffness: 260, damping: 18, mass: 0.5 });
  const y = useSpring(0, { stiffness: 260, damping: 18, mass: 0.5 });

  return (
    <motion.div
      ref={ref}
      className={className}
      style={{ x, y, display: "inline-flex" }}
      onPointerMove={(event) => {
        if (reduce || event.pointerType === "touch") return;
        const rect = ref.current?.getBoundingClientRect();
        if (!rect) return;
        x.set(((event.clientX - rect.left) / rect.width - 0.5) * strength * 2);
        y.set(((event.clientY - rect.top) / rect.height - 0.5) * strength);
      }}
      onPointerLeave={() => {
        x.set(0);
        y.set(0);
      }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Counts from 0 to the target on first paint, then animates between values.
 * Jumps straight to the value when the user prefers reduced motion.
 */
export function AnimatedNumber({ value, format = (number) => String(number), duration = 0.9 }) {
  const reduce = useReducedMotion();
  const target = Number(value ?? 0);
  const [animated, setAnimated] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    if (!Number.isFinite(target) || reduce) return undefined;

    const controls = animate(from.current, target, {
      duration,
      ease: EASE_OUT,
      onUpdate: (latest) => setAnimated(Math.round(latest)),
      onComplete: () => {
        from.current = target;
      },
    });

    return () => controls.stop();
  }, [target, reduce, duration]);

  if (!Number.isFinite(target)) return <>{format(value)}</>;
  return <>{format(reduce ? target : animated)}</>;
}

export { motion, useReducedMotion };
