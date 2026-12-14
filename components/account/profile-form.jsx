"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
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
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      fullName: me?.fullName ?? "",
      phone: me?.phone ?? "",
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const body = { fullName: values.fullName.trim() };
    const phone = values.phone?.trim();
    if (phone) body.phone = phone;

    try {
      const updated = await updateMe(body);
      await reload();
      reset({
        fullName: updated?.fullName ?? body.fullName,
        phone: updated?.phone ?? body.phone ?? "",
      });
      toast.ok("Profile updated");
    } catch (error) {
      const apiError = toApiError(error);
      const mapped = fieldErrors(apiError);
      let used = false;
      if (mapped.fullName) {
        setError("fullName", { type: "server", message: mapped.fullName });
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

      <Field label="Phone" htmlFor="profile-phone" hint="Optional. Shown to event organizers." error={errors.phone?.message}>
        <Input
          id="profile-phone"
          type="tel"
          autoComplete="tel"
          invalid={Boolean(errors.phone)}
          {...register("phone")}
        />
      </Field>

      <Field label="Email" htmlFor="profile-email" hint="Email changes are handled by university IT.">
        <Input id="profile-email" value={me?.email ?? ""} readOnly disabled />
      </Field>

      <div className="row g8">
        <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
          Save profile
        </Button>
      </div>
    </form>
  );
}
