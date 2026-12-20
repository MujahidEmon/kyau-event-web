"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { loginSchema } from "@/lib/schemas/auth";
import { useAuth } from "@/lib/auth-context";
import { describeError, fieldErrors, toApiError } from "@/lib/errors";
import { Button, IconButton } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Crest, Icon } from "@/components/ui/icons";
import { DevCredentials } from "./dev-credentials";

const SERVER_FIELDS = {
  email: "identifier",
  studentId: "identifier",
  identifier: "identifier",
  password: "password",
};

export function LoginForm() {
  const { login } = useAuth();
  const [formError, setFormError] = useState(null);
  const [revealPassword, setRevealPassword] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { identifier: "", password: "" },
  });

  const useDevAccount = (account) => {
    setFormError(null);
    setValue("identifier", account.email, { shouldValidate: true });
    setValue("password", account.password, { shouldValidate: true });
  };

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    const identifier = values.identifier.trim();
    const payload = identifier.includes("@")
      ? { email: identifier, password: values.password }
      : { studentId: identifier, password: values.password };

    try {
      await login(payload);
    } catch (error) {
      const apiError = toApiError(error);
      const mapped = Object.entries(fieldErrors(apiError)).filter(
        ([field]) => SERVER_FIELDS[field],
      );

      mapped.forEach(([field, message]) => {
        setError(SERVER_FIELDS[field], { type: "server", message });
      });

      if (!mapped.length) {
        setFormError(
          apiError.status === 401
            ? "Invalid university email/student ID or password."
            : describeError(apiError),
        );
      }
    }
  });

  return (
    <form className="auth-form" onSubmit={onSubmit} noValidate>
      <div className="row g10" style={{ marginBottom: 18 }}>
        <span className="crest">
          <Crest size={21} />
        </span>
        <span>
          <b style={{ fontFamily: "var(--font-display)", fontSize: 14, display: "block" }}>
            KYAU Events
          </b>
          <span className="t-cap muted">University events account</span>
        </span>
      </div>

      <h1>Sign in</h1>
      <div className="lede" style={{ marginBottom: 18 }}>
        Use your university account. Access is limited by role and department.
      </div>

      <div className="col g12">
        {formError ? (
          <div className="banner bad" role="alert">
            <Icon name="alert" size={15} />
            <span>{formError}</span>
          </div>
        ) : null}

        <Field
          label="University email or student ID"
          htmlFor="identifier"
          error={errors.identifier?.message}
        >
          <Input
            id="identifier"
            icon="mail"
            autoComplete="username"
            autoFocus
            placeholder="you@kyau.edu.bd"
            invalid={Boolean(errors.identifier)}
            {...register("identifier")}
          />
        </Field>

        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            icon="lock"
            type={revealPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            invalid={Boolean(errors.password)}
            trailing={
              <IconButton
                label={revealPassword ? "Hide password" : "Show password"}
                small
                onClick={() => setRevealPassword((value) => !value)}
                aria-pressed={revealPassword}
              >
                <Icon name="eye" size={15} />
              </IconButton>
            }
            {...register("password")}
          />
        </Field>

        <Button
          type="submit"
          loading={isSubmitting}
          className="mt8"
          style={{ width: "100%", height: 42 }}
        >
          {isSubmitting ? null : <Icon name="arrowr" size={16} />}
          Sign in
        </Button>

        <div className="row between">
          <span className="t-cap muted2">
            Accounts are issued by the university.
          </span>
        </div>

        <DevCredentials onUse={useDevAccount} />
      </div>
    </form>
  );
}
