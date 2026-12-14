"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { changePassword } from "@/lib/api/auth";
import { useAuth } from "@/lib/auth-context";
import { describeError, fieldErrors, toApiError } from "@/lib/errors";
import { changePasswordSchema } from "@/lib/schemas/auth";

export function ChangePasswordForm() {
  const { logout } = useAuth();
  const toast = useToast();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      // The backend bumps the token version, so every session is invalidated.
      toast.ok("Password changed", "Sign in again with your new password.");
      await logout();
    } catch (error) {
      const apiError = toApiError(error);
      const mapped = fieldErrors(apiError);
      let used = false;
      if (mapped.currentPassword) {
        setError("currentPassword", { type: "server", message: mapped.currentPassword });
        used = true;
      }
      if (mapped.newPassword) {
        setError("newPassword", { type: "server", message: mapped.newPassword });
        used = true;
      }
      if (!used) setFormError(describeError(apiError));
    }
  });

  return (
    <form className="col g12" onSubmit={onSubmit} noValidate>
      {formError ? (
        <div className="banner bad" role="alert">
          {formError}
        </div>
      ) : null}

      <Field label="Current password" htmlFor="pw-current" error={errors.currentPassword?.message}>
        <Input
          id="pw-current"
          type="password"
          autoComplete="current-password"
          invalid={Boolean(errors.currentPassword)}
          {...register("currentPassword")}
        />
      </Field>

      <Field
        label="New password"
        htmlFor="pw-new"
        hint="8–128 characters. All other sessions will be signed out."
        error={errors.newPassword?.message}
      >
        <Input
          id="pw-new"
          type="password"
          autoComplete="new-password"
          invalid={Boolean(errors.newPassword)}
          {...register("newPassword")}
        />
      </Field>

      <Field label="Repeat new password" htmlFor="pw-confirm" error={errors.confirmPassword?.message}>
        <Input
          id="pw-confirm"
          type="password"
          autoComplete="new-password"
          invalid={Boolean(errors.confirmPassword)}
          {...register("confirmPassword")}
        />
      </Field>

      <div className="row g8">
        <Button type="submit" loading={isSubmitting}>
          Change password
        </Button>
      </div>
    </form>
  );
}
