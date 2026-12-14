"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Crest, Icon } from "@/components/ui/icons";
import { useAuth } from "@/lib/auth-context";

export function PublicHeader() {
  const pathname = usePathname();
  const { status, isAuthenticated } = useAuth();

  return (
    <header className="public-head">
      <div className="public-head-in">
        <Link className="public-brand" href="/discover" aria-label="KYAU Events discover">
          <span className="crest">
            <Crest size={20} />
          </span>
          <span>
            <b>KYAU Events</b>
            <span>Discover</span>
          </span>
        </Link>

        <nav className="public-nav" aria-label="Public">
          <Link href="/" className={pathname === "/" ? "on" : undefined}>
            Home
          </Link>
          <Link
            href="/discover"
            className={pathname?.startsWith("/discover") ? "on" : undefined}
            aria-current={pathname?.startsWith("/discover") ? "page" : undefined}
          >
            Discover
          </Link>
          {isAuthenticated ? <Link href="/registrations">My registrations</Link> : null}
        </nav>

        <div className="public-head-actions">
          {status === "loading" ? (
            <span className="t-cap muted">Checking session…</span>
          ) : isAuthenticated ? (
            <Link className="btn secondary sm" href="/dashboard">
              <Icon name="overview" size={14} />
              Dashboard
            </Link>
          ) : (
            <Link className="btn primary sm" href="/login">
              <Icon name="user" size={14} />
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
