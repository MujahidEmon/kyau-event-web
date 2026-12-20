"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Crest, Icon } from "@/components/ui/icons";
import { Spinner } from "@/components/ui/skeleton";
import { usePublicQuery } from "@/hooks/use-public-query";
import { verifyCertificate } from "@/lib/api/certificates";
import { isNotFound } from "@/lib/errors";
import { formatDate, formatEnum } from "@/lib/format";

export function VerifyCertificate() {
  const params = useParams();
  const code = params?.code;

  const { data, isPending, error } = usePublicQuery({
    queryKey: ["certificate-verify", code],
    queryFn: () => verifyCertificate(code),
    enabled: Boolean(code),
    retry: false,
  });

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

        {isPending ? (
          <div className="row g10">
            <Spinner />
            <span className="t-cap muted">Checking the certificate…</span>
          </div>
        ) : error ? (
          <div className="empty" style={{ padding: "20px 6px" }}>
            <div className="ei" style={{ background: "var(--bad-wash)", color: "var(--bad-ink)" }}>
              <Icon name={isNotFound(error) ? "search" : "alert"} size={20} />
            </div>
            <h3>{isNotFound(error) ? "No certificate matches this code" : "Could not check right now"}</h3>
            <p>
              {isNotFound(error)
                ? "The code is mistyped, or the certificate was revoked. Check the code printed on the certificate."
                : "The verification service did not respond. Try again in a moment."}
            </p>
          </div>
        ) : (
          <>
            <div className={`banner ${data?.valid === false || data?.status === "REVOKED" ? "bad" : "ok"}`} style={{ marginBottom: 12 }}>
              <Icon name={data?.valid === false || data?.status === "REVOKED" ? "alert" : "check"} size={15} />
              <span>
                {data?.valid === false || data?.status === "REVOKED"
                  ? "This certificate has been revoked and is no longer valid."
                  : "This certificate is valid."}
              </span>
            </div>
            <div className="col g1">
              <div className="kv">
                <span className="k">Holder</span>
                <span className="v">{data?.recipientName ?? data?.participantName ?? "—"}</span>
              </div>
              <div className="kv">
                <span className="k">Event</span>
                <span className="v">{data?.eventTitle ?? data?.event?.title ?? "—"}</span>
              </div>
              <div className="kv">
                <span className="k">Issued</span>
                <span className="v">{formatDate(data?.issuedAt)}</span>
              </div>
              <div className="kv">
                <span className="k">Status</span>
                <span className="v">{formatEnum(data?.status ?? "ACTIVE")}</span>
              </div>
            </div>
          </>
        )}

        <p className="t-cap muted" style={{ marginTop: 16 }}>
          Verification discloses only what is needed to confirm authenticity.
        </p>

        <Link className="btn secondary" href="/login" style={{ marginTop: 14, width: "100%" }}>
          KYAU Events sign in
        </Link>
      </div>
    </main>
  );
}
