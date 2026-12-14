"use client";

import { AnimatePresence, motion } from "motion/react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { SPRING_TOAST } from "@/lib/motion";
import { Icon } from "./icons";

const ToastContext = createContext(null);
const TONE_ICON = { ok: "check", bad: "alert", act: "alert", info: "info" };
const MAX_VISIBLE = 4;
const DEFAULT_DURATION = 5000;

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const nextId = useRef(0);
  const timers = useRef(new Map());

  const clearTimer = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const dismiss = useCallback(
    (id) => {
      clearTimer(id);
      setItems((list) => list.filter((item) => item.id !== id));
    },
    [clearTimer],
  );

  const schedule = useCallback(
    (id, duration) => {
      clearTimer(id);
      if (duration > 0) {
        timers.current.set(
          id,
          window.setTimeout(() => dismiss(id), duration),
        );
      }
    },
    [clearTimer, dismiss],
  );

  const push = useCallback(
    (toast) => {
      const id = (nextId.current += 1);
      const duration = toast.duration ?? DEFAULT_DURATION;
      setItems((list) => {
        const next = [...list, { id, tone: "info", ...toast }];
        // Drop the oldest visible toast when the stack grows; it keeps the
        // live region short and the timers bounded.
        if (next.length > MAX_VISIBLE) {
          const [dropped] = next;
          clearTimer(dropped.id);
          return next.slice(1);
        }
        return next;
      });
      schedule(id, duration);
    },
    [clearTimer, schedule],
  );

  // Hover/focus pauses the countdown (WCAG 2.2.1); leaving restarts it.
  const hold = useCallback(
    (id) => (event) => {
      if (event.type === "mouseleave" || event.type === "blur") {
        schedule(id, DEFAULT_DURATION);
      } else {
        clearTimer(id);
      }
    },
    [clearTimer, schedule],
  );

  useEffect(() => {
    const active = timers.current;
    return () => {
      for (const timer of active.values()) window.clearTimeout(timer);
      active.clear();
    };
  }, []);

  const toast = useMemo(
    () => ({
      push,
      ok: (title, sub) => push({ title, sub, tone: "ok" }),
      error: (title, sub) => push({ title, sub, tone: "bad" }),
      info: (title, sub) => push({ title, sub, tone: "info" }),
      warn: (title, sub) => push({ title, sub, tone: "act" }),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div className="toasts" aria-live="polite" aria-atomic="false">
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.div
              className={`toast ${item.tone}`}
              key={item.id}
              layout
              initial={{ opacity: 0, y: 14, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.98 }}
              transition={SPRING_TOAST}
              onMouseEnter={hold(item.id)}
              onMouseLeave={hold(item.id)}
              onFocus={hold(item.id)}
              onBlur={hold(item.id)}
            >
              <span className={`ti ${item.tone}`}>
                <Icon name={TONE_ICON[item.tone] ?? "info"} size={14} />
              </span>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="t-sm strong">{item.title}</div>
                {item.sub ? <div className="t-cap muted">{item.sub}</div> : null}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss"
                style={{ color: "var(--ink-3)", display: "grid", placeItems: "center" }}
              >
                <Icon name="x" size={13} />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
