import { Suspense } from "react";
import { Splash } from "@/components/layout/splash";
import { VerifyCertificate } from "./verify-client";

export const metadata = {
  title: "Certificate verification",
  description:
    "Confirm that a KYAU Events certificate is authentic. Verification discloses only the holder, event, issue date and status.",
};

export default function VerifyCertificatePage() {
  return (
    <Suspense fallback={<Splash label="Loading verification…" />}>
      <VerifyCertificate />
    </Suspense>
  );
}
