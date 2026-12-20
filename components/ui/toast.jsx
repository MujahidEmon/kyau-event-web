"use client";

import { Toaster, toast as hotToast } from "react-hot-toast";
import { Icon } from "./icons";

const TONE_ICON = { ok: "check", bad: "alert", act: "alert", info: "info" };
const DEFAULT_DURATION = 5000;

function show({ title, sub, tone = "info", duration = DEFAULT_DURATION }) {
  return hotToast.custom(
    (instance) => (
      <div
        className={`toast ${tone} ${instance.visible ? "" : "out"}`.trim()}
        role="status"
        aria-live="polite"
      >
        <span className={`ti ${tone}`}>
          <Icon name={TONE_ICON[tone] ?? "info"} size={14} />
        </span>
        <div className="grow" style={{ minWidth: 0 }}>
          <div className="t-sm strong">{title}</div>
          {sub ? <div className="t-cap muted">{sub}</div> : null}
        </div>
        <button
          type="button"
          onClick={() => hotToast.dismiss(instance.id)}
          aria-label="Dismiss"
          style={{ color: "var(--ink-3)", display: "grid", placeItems: "center" }}
        >
          <Icon name="x" size={13} />
        </button>
      </div>
    ),
    { duration: duration > 0 ? duration : Infinity },
  );
}

const toastApi = {
  push: show,
  ok: (title, sub) => show({ title, sub, tone: "ok" }),
  error: (title, sub) => show({ title, sub, tone: "bad" }),
  info: (title, sub) => show({ title, sub, tone: "info" }),
  warn: (title, sub) => show({ title, sub, tone: "act" }),
};

export function ToastProvider({ children }) {
  return (
    <>
      {children}
      <Toaster
        position="bottom-right"
        gutter={9}
        containerStyle={{ top: "auto", bottom: 18, left: 18, right: 18 }}
        toastOptions={{ duration: DEFAULT_DURATION }}
      />
    </>
  );
}

export function useToast() {
  return toastApi;
}
