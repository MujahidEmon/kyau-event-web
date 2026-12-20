import Link from "next/link";
import { VerifyLookup } from "@/components/public/verify-lookup";
import { Crest } from "@/components/ui/icons";

export const metadata = {
  title: "Certificate verification",
  description:
    "Confirm that a KYAU Events certificate is authentic. Verification discloses only the holder, event, issue date and status.",
};

export default function VerifyCertificateIndexPage() {
  return (
    <main className="auth-main" style={{ minHeight: "100vh", padding: 24 }}>
      <div className="auth-form" style={{ maxWidth: 460 }}>
        <div className="row g10" style={{ marginBottom: 18 }}>
          <span className="crest">
            <Crest size={21} />
          </span>
          <span>
            <b style={{ fontFamily: "var(--font-display)", fontSize: 14, display: "block" }}>
              KYAU Events
            </b>
            <span className="t-cap muted">Certificate verification</span>
          </span>
        </div>

        <h1 className="t-sec">Verify a certificate</h1>
        <p className="t-cap muted" style={{ marginTop: 4, marginBottom: 14 }}>
          Enter the code printed on the certificate. Only the holder, the event, the issue date,
          and the status are disclosed.
        </p>

        <VerifyLookup />

        <Link className="btn secondary" href="/login" style={{ marginTop: 14, width: "100%" }}>
          Sign in to KYAU Events
        </Link>
      </div>
    </main>
  );
}
