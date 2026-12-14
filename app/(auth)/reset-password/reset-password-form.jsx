"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Crest, Icon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { resetPassword } from "@/lib/api/auth";
import { describeError, toApiError } from "@/lib/errors";
import { resetPasswordSchema } from "@/lib/schemas/auth";

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const [formError, setFormError] = useState(null);
  const [done, setDone] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await resetPassword({ token, newPassword: values.newPassword });
      setDone(true);
    } catch (error) {
      setFormError(describeError(toApiError(error)));
    }
  });

  return (
    <main className="auth-main" style={{ minHeight: "100vh", padding: 24 }}>
      <div className="auth-form" style={{ maxWidth: 440 }}>
        <div className="row g10" style={{ marginBottom: 18 }}>
          <span className="crest">
            <Crest size={21} />
          </span>
          <span>
            <b style={{ fontFamily: "var(--font-display)", fontSize: 14, display: "block" }}>
              KYAU Events
            </b>
            <span className="t-cap muted">Password reset</span>
          </span>
        </div>

        {!token ? (
          <div className="empty" style={{ padding: "18px 6px" }}>
            <div className="ei" style={{ background: "var(--warn-wash)", color: "var(--warn-ink)" }}>
              <Icon name="key" size={20} />
            </div>
            <h3>This link is incomplete</h3>
            <p>
              The reset link is missing its token. Ask an administrator for a new reset link.
            </p>
            <Link className="btn secondary sm" href="/login">
              Back to sign in
            </Link>
          </div>
        ) : done ? (
          <div className="empty" style={{ padding: "18px 6px" }}>
            <div className="ei">
              <Icon name="check" size={20} />
            </div>
            <h3>Password updated</h3>
            <p>Sign in with your new password. Other sessions were signed out.</p>
            <Link className="btn primary sm" href="/login">
              Continue to sign in
            </Link>
          </div>
        ) : (
          <form className="col g12" onSubmit={onSubmit} noValidate>
            <h1 style={{ fontSize: 20 }}>Choose a new password</h1>
            <p className="lede" style={{ marginTop: 0 }}>
              Reset links expire one hour after an administrator issues them.
            </p>

            {formError ? (
              <div className="banner bad" role="alert">
                {formError}
              </div>
            ) : null}

            <Field
              label="New password"
              htmlFor="reset-password"
              hint="8–128 characters."
              error={errors.newPassword?.message}
            >
              <Input
                id="reset-password"
                type="password"
                autoComplete="new-password"
                autoFocus
                invalid={Boolean(errors.newPassword)}
                {...register("newPassword")}
              />
            </Field>

            <Field
              label="Repeat new password"
              htmlFor="reset-password-confirm"
              error={errors.confirmPassword?.message}
            >
              <Input
                id="reset-password-confirm"
                type="password"
                autoComplete="new-password"
                invalid={Boolean(errors.confirmPassword)}
                {...register("confirmPassword")}
              />
            </Field>

            <Button type="submit" loading={isSubmitting}>
              Set new password
            </Button>
          </form>
        )}

        <p className="t-cap muted" style={{ marginTop: 16 }}>
          Accounts are issued by the university. There is no email self-service reset.
        </p>
      </div>
    </main>
  );
}
