"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { useToast } from "@/components/ui/toast";
import { useAuth } from "@/lib/auth-context";
import { updateMe } from "@/lib/api/users";
import { describeError, fieldErrors, toApiError } from "@/lib/errors";
import { profileSchema } from "@/lib/schemas/auth";

export function ProfileForm({ me }) {
  const { reload } = useAuth();
  const toast = useToast();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    reset,
    control,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: me?.fullName ?? "",
      email: me?.email ?? "",
      phone: me?.phone ?? "",
      currentPassword: "",
    },
  });
  const savedEmail = (me?.email ?? "").toLowerCase();
  const typedEmail = useWatch({ control, name: "email" }) ?? "";
  const emailChanged = typedEmail.trim().toLowerCase() !== savedEmail;

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const phone = values.phone?.trim();
    const body = {
      fullName: values.fullName.trim(),
      email: values.email.trim().toLowerCase(),
      phone: phone ? phone : null,
    };
    if (body.email !== savedEmail) {
      if (!values.currentPassword) {
        setError("currentPassword", { message: "Enter your current password to change your email." });
        return;
      }
      body.currentPassword = values.currentPassword;
    }

    try {
      const updated = await updateMe(body);
      await reload();
      reset({
        fullName: updated?.fullName ?? body.fullName,
        email: updated?.email ?? body.email,
        phone: updated?.phone ?? "",
        currentPassword: "",
      });
      toast.ok("Profile updated", "Your changes are saved.");
    } catch (error) {
      const apiError = toApiError(error);
      if (apiError.code === "email_in_use") {
        setError("email", { type: "server", message: "That email is already in use." });
        return;
      }
      const mapped = fieldErrors(apiError);
      let used = false;
      if (mapped.fullName) {
        setError("fullName", { type: "server", message: mapped.fullName });
        used = true;
      }
      if (mapped.email) {
        setError("email", { type: "server", message: mapped.email });
        used = true;
      }
      if (mapped.currentPassword) {
        setError("currentPassword", { type: "server", message: mapped.currentPassword });
        used = true;
      }
      if (mapped.phone) {
        setError("phone", { type: "server", message: mapped.phone });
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

      <Field label="Full name" htmlFor="profile-name" error={errors.fullName?.message}>
        <Input
          id="profile-name"
          autoComplete="name"
          invalid={Boolean(errors.fullName)}
          {...register("fullName")}
        />
      </Field>

      <Field
        label="University email"
        htmlFor="profile-email"
        error={errors.email?.message}
        hint="Used for sign-in, tickets, certificates and event notifications."
      >
        <Input
          id="profile-email"
          type="email"
          autoComplete="email"
          invalid={Boolean(errors.email)}
          suppressHydrationWarning
          {...register("email")}
        />
      </Field>

      {emailChanged ? (
        <Field
          label="Current password"
          htmlFor="profile-current-password"
          error={errors.currentPassword?.message}
          hint="Needed because your email is also your sign-in name."
        >
          <Input
            id="profile-current-password"
            type="password"
            autoComplete="current-password"
            invalid={Boolean(errors.currentPassword)}
            {...register("currentPassword")}
          />
        </Field>
      ) : null}

      <Field
        label="Contact no"
        htmlFor="profile-phone"
        hint="Optional. Shown to event organizers."
        error={errors.phone?.message}
      >
        <Input
          id="profile-phone"
          type="tel"
          autoComplete="tel"
          invalid={Boolean(errors.phone)}
          {...register("phone")}
        />
      </Field>

      <div className="row g8">
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
