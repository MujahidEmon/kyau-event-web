import Link from "next/link";
import { PublicHeader } from "@/components/public/public-header";
import { Crest } from "@/components/ui/icons";

export default function PublicLayout({ children }) {
  return (
    <>
      <PublicHeader />
      <main className="public-main">{children}</main>
      <footer className="public-foot">
        <span className="row g8">
          <span className="crest" style={{ width: 26, height: 26, borderRadius: 8 }}>
            <Crest size={14} />
          </span>
          <span className="t-cap">
            KYAU Events · Khwaja Yunus Ali University
          </span>
        </span>
        <Link className="t-cap" href="/certifications/verify">
          Verify a certificate
        </Link>
      </footer>
    </>
  );
}
