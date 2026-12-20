"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { EASE_OUT, SPRING_SOFT } from "@/lib/motion";
import { Icon } from "./icons";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Dialog({ open, onClose, title, description, children, footer, width = 520 }) {
  const panelRef = useRef(null);
  const triggerRef = useRef(null);
  // Callers pass inline lambdas; keeping onClose in a ref lets the effect depend
  // on `open` alone, so a parent re-render cannot re-capture the trigger from
  // inside the modal (which broke focus restore).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  const titleId = useId();
  const descriptionId = useId();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open) return undefined;

    triggerRef.current = document.activeElement;

    const focusables = () =>
      panelRef.current
        ? Array.from(panelRef.current.querySelectorAll(FOCUSABLE)).filter(
            (element) => element.offsetParent !== null,
          )
        : [];

    const first = focusables()[0];
    (first ?? panelRef.current)?.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        // An open Select/combobox handles Escape itself (and calls
        // preventDefault) so closing the menu does not close the dialog.
        if (event.defaultPrevented) return;
        closeRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusables();
      if (!items.length) {
        event.preventDefault();
        return;
      }

      const firstItem = items[0];
      const lastItem = items[items.length - 1];

      if (event.shiftKey && (document.activeElement === firstItem || document.activeElement === panelRef.current)) {
        event.preventDefault();
        lastItem.focus();
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault();
        firstItem.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (triggerRef.current instanceof HTMLElement) triggerRef.current.focus();
    };
  }, [open]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <motion.div
          className="scrim"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.2, ease: EASE_OUT }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose?.();
          }}
        >
          <motion.div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            ref={panelRef}
            tabIndex={-1}
            style={{ maxWidth: width }}
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={reduceMotion ? { duration: 0 } : SPRING_SOFT}
          >
            <div className="m-head">
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="t-sec" id={titleId}>
                  {title}
                </div>
                {description ? (
                  <div className="t-cap muted mt4" id={descriptionId}>
                    {description}
                  </div>
                ) : null}
              </div>
              <button className="ib sm" type="button" onClick={onClose} aria-label="Close">
                <Icon name="x" size={15} />
              </button>
            </div>
            <div className="col g12">{children}</div>
            {footer ? <div className="m-foot">{footer}</div> : null}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  tone = "primary",
  loading = false,
  children,
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      width={440}
      footer={
        <>
          <button className="btn secondary" type="button" onClick={onClose} disabled={loading}>
            Cancel
          </button>
          <button className={`btn ${tone}`} type="button" onClick={onConfirm} disabled={loading}>
            {confirmLabel}
          </button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
