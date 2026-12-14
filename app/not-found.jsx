import Link from "next/link";
import { Crest, Icon } from "@/components/ui/icons";

export default function NotFound() {
  return (
    <main className="auth-main" style={{ minHeight: "100vh" }}>
      <div className="auth-form" style={{ maxWidth: 420 }}>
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
          <div className="ei">
            <Icon name="search" size={20} />
          </div>
          <h3>Page not found</h3>
          <p>This screen does not exist yet, or the link is out of date.</p>
        </div>

        <Link className="btn primary" href="/dashboard" style={{ width: "100%", height: 42 }}>
          <Icon name="arrowr" size={16} />
          Back to the dashboard
        </Link>
      </div>
    </main>
  );
}
