"use client";

import { useRouter } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { Splash } from "@/components/layout/splash";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { useAuth } from "@/lib/auth-context";

export default function DashboardLayout({ children }) {
  const { status, logout, reconnect } = useAuth();
  const router = useRouter();
  const [retrying, setRetrying] = useState(false);
  const authenticated = status === "authenticated";

  useEffect(() => {
    if (status === "anonymous") router.replace("/login");
  }, [status, router]);

  // `{children}` must stay in the render tree on every render: dropping it makes
  // Next.js unable to validate the subtree for instant navigation. The gate is an
  // overlay instead, and pages hold their queries until auth resolves.
  //
  // The shell reads navigation hooks (usePathname/useParams), whose values are not
  // known while prerendering a dynamic segment, so it sits inside Suspense.
  return (
    <>
      <Suspense fallback={<Splash label="Loading…" />}>
        <div
          inert={!authenticated}
          aria-hidden={authenticated ? undefined : true}
          className={authenticated ? undefined : "shell-hidden"}
        >
          <AppShell>{children}</AppShell>
        </div>
      </Suspense>

      {authenticated ? null : status === "unavailable" ? (
        <div className="splash">
          <div className="auth-form" style={{ maxWidth: 420 }}>
            <div className="banner warn" style={{ marginBottom: 12 }}>
              <Icon name="alert" size={15} />
              <span>
                The session could not be refreshed. This is usually a network or rate-limit
                problem — your session is still stored.
              </span>
            </div>
            <div className="row g8">
              <Button
                loading={retrying}
                onClick={async () => {
                  setRetrying(true);
                  try {
                    await reconnect();
                  } catch {
                    // The provider already moved to the right state.
                  } finally {
                    setRetrying(false);
                  }
                }}
              >
                <Icon name="refresh" size={15} />
                Retry
              </Button>
              <Button variant="ghost" onClick={logout}>
                Sign out
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <Splash
          label={status === "loading" ? "Restoring your session…" : "Redirecting to sign in…"}
        />
      )}
    </>
  );
}
