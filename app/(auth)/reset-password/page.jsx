import { Suspense } from "react";
import { Splash } from "@/components/layout/splash";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata = {
  title: "Reset password",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<Splash label="Loading…" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
