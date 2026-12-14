"use client";

import Link from "next/link";
import { Crest, Icon } from "@/components/ui/icons";
import { describeError } from "@/lib/errors";

export default function Error({ error, reset }) {
  return (
    <main className="auth-main" style={{ minHeight: "100vh" }}>
      <div className="auth-form" style={{ maxWidth: 440 }}>
        <div className="row g10" style={{ marginBottom: 18 }}>
          <span className="crest">
            <Crest size={21} />
          </span>
          <span>
            <b style={{ fontFamily: "var(--font-display)", fontSize: 14, display: "block" }}>
              KYAU Events
            </b>
            <span className="t-cap muted">Admin &amp; organizer console</span>
          </span>
        </div>

        <div className="empty" style={{ padding: "18px 6px 10px" }}>
          <div className="ei" style={{ background: "var(--bad-wash)", color: "var(--bad-ink)" }}>
            <Icon name="alert" size={20} />
          </div>
          <h3>Something went wrong</h3>
          <p>{describeError(error)}</p>
        </div>

        <div className="row g10">
          <button className="btn primary grow" type="button" onClick={() => reset()}>
            <Icon name="refresh" size={15} />
            Try again
          </button>
          <Link className="btn secondary grow" href="/dashboard">
            Dashboard
          </Link>
        </div>

        {process.env.NODE_ENV !== "production" && error?.message ? (
          <pre
            className="t-cap muted mono"
            style={{ marginTop: 16, whiteSpace: "pre-wrap", wordBreak: "break-word" }}
          >
            {error.message}
          </pre>
        ) : null}
      </div>
    </main>
  );
}
