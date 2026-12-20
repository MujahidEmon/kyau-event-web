"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { resolvePostLoginPath } from "@/lib/auth-redirect";
import { Crest } from "@/components/ui/icons";
import { Aurora } from "@/components/ui/aurora";
import { LoginForm } from "@/components/auth/login-form";
import { Splash } from "@/components/layout/splash";

export default function LoginPage() {
  const { status, isAuthenticated } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isAuthenticated) return;
    router.replace(resolvePostLoginPath(window.location.search));
  }, [isAuthenticated, router]);

  if (status === "loading" || isAuthenticated) {
    return (
      <Splash label={isAuthenticated ? "Opening your dashboard…" : "Restoring your session…"} />
    );
  }

  return (
    <div className="auth">
      <aside className="auth-side">
        <Aurora variant="panel" className="auth-aurora" />
        <div className="row g10">
          <span className="crest">
            <Crest size={23} />
          </span>
          <span>
            <b style={{ fontFamily: "var(--font-display)", fontSize: 15, display: "block" }}>
              KYAU Events
            </b>
            <span style={{ fontSize: 11.5, opacity: 0.7 }}>University console</span>
          </span>
        </div>

        <div className="auth-emblem">
          <div className="auth-logo-badge" aria-hidden="true">
            <span className="auth-logo-tile">
              <Crest size={120} transparent />
            </span>
          </div>
        </div>

        <div>
          <h2>Run every event with one source of truth.</h2>
          <p>
            Approvals, registrations, manual payments, QR check-in and certificates
            share the same records, so no department has to reconcile a spreadsheet.
          </p>
          <div className="auth-facts">
            <div>
              <b>6</b>event categories
            </div>
            <div>
              <b>4</b>role tracks
            </div>
            <div>
              <b>1</b>audited trail
            </div>
          </div>
        </div>
      </aside>

      <main className="auth-main">
        <LoginForm />
      </main>
    </div>
  );
}
