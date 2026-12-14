"use client";

import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/badge";
import { ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listFormFields, createRegistration, listMyRegistrations } from "@/lib/api/registrations";
import { uploadMedia } from "@/lib/api/media";
import { useAuth } from "@/lib/auth-context";
import { describeError, toApiError } from "@/lib/errors";
import { formatDate, formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import {
  buildRegistrationPayload,
  missingRequiredFields,
} from "@/lib/registration-answers";

const BLOCKING = ["PENDING", "APPROVED", "CONFIRMED", "WAITLISTED"];

function fieldId(field) {
  return `registration-field-${field.id}`;
}

export function RegistrationPanel({ event }) {
  const { status, isAuthenticated } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [values, setValues] = useState({});
  const [fileNames, setFileNames] = useState({});
  const [uploadingId, setUploadingId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitted, setSubmitted] = useState(null);
  const idempotencyRef = useRef(null);

  const mine = useAuthedQuery({
    queryKey: queryKeys.myRegistrations({ limit: 100 }),
    queryFn: () => listMyRegistrations({ limit: 100 }),
    enabled: isAuthenticated,
  });

  const registration = mine.data?.items?.find((item) => item.eventId === event.id);
  const blocked = registration && BLOCKING.includes(registration.status);

  const fieldsQuery = useAuthedQuery({
    queryKey: queryKeys.formFields(event.id),
    queryFn: () => listFormFields(event.id),
    enabled: isAuthenticated && !blocked,
  });

  const fieldsData = fieldsQuery.data;
  const fields = Array.isArray(fieldsData) ? fieldsData : (fieldsData?.items ?? []);
  const windowOpen = Boolean(event.derivedState?.registrationOpen);

  const setValue = (field, value) => {
    setValues((current) => ({ ...current, [field.id]: value }));
    setFieldErrors((current) => ({ ...current, [field.id]: undefined }));
  };

  const upload = async (field, file) => {
    if (!file) return;
    setUploadingId(field.id);
    setFieldErrors((current) => ({ ...current, [field.id]: undefined }));
    try {
      const media = await uploadMedia(file, "REGISTRATION_DOCUMENT");
      setValue(field, media.id);
      setFileNames((current) => ({ ...current, [field.id]: file.name }));
    } catch (error) {
      setFieldErrors((current) => ({ ...current, [field.id]: describeError(error) }));
    } finally {
      setUploadingId(null);
    }
  };

  const submit = useMutation({
    mutationFn: (payload) => createRegistration(event.id, payload, idempotencyRef.current),
    onSuccess: (created) => {
      setSubmitted(created);
      setFormError(null);
      toast.ok("Registration submitted", "We will update the status as staff review it.");
      queryClient.invalidateQueries({ queryKey: ["registrations"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.publicEvent(event.id) });
      queryClient.invalidateQueries({ queryKey: ["public-events"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
    onError: (error) => {
      const apiError = toApiError(error);
      setFormError(describeError(apiError));
    },
  });

  const onSubmit = (submitEvent) => {
    submitEvent.preventDefault();
    if (!windowOpen) return;

    const missing = missingRequiredFields(fields, values);
    if (missing.length) {
      setFieldErrors((current) => {
        const next = { ...current };
        missing.forEach((field) => {
          next[field.id] = "This field is required.";
        });
        return next;
      });
      setFormError("Complete the required fields marked below.");
      return;
    }

    if (!idempotencyRef.current) idempotencyRef.current = crypto.randomUUID();
    setFormError(null);
    const documentMediaIds = fields
      .filter((field) => field.fieldType === "FILE")
      .map((field) => values[field.id])
      .filter(Boolean);
    submit.mutate(buildRegistrationPayload(fields, values, documentMediaIds));
  };

  if (status === "loading") {
    return (
      <Card>
        <SkeletonText lines={4} />
      </Card>
    );
  }

  if (!isAuthenticated) {
    return (
      <Card>
        <div className="card-h">
          <div>
            <div className="t-card">Registration</div>
            <div className="sub">Sign in with your university account to register.</div>
          </div>
        </div>
        <div className="col g10">
          <div className="banner info">
            <Icon name="shield" size={15} />
            <span>Registration is tied to your KYAU account.</span>
          </div>
          <Link className="btn primary" href={`/login?next=/discover/${event.id}`}>
            <Icon name="user" size={15} />
            Sign in to register
          </Link>
          <p className="t-cap muted">
            No account? Accounts are issued by the university. Contact the event organizer if
            you need access.
          </p>
        </div>
      </Card>
    );
  }

  if (submitted || blocked) {
    const record = submitted ?? registration;
    return (
      <Card>
        <div className="card-h">
          <div>
            <div className="t-card">Your registration</div>
            <div className="sub">Server-confirmed status for this event.</div>
          </div>
        </div>
        <div className="col g10">
          <div className="row g8 wrap">
            <StatusBadge status={record.status} />
            <StatusBadge status={record.paymentStatus} />
          </div>
          <div className="kv">
            <span className="k">Registered</span>
            <span className="v">{formatDate(record.registeredAt)}</span>
          </div>
          {record.confirmedAt ? (
            <div className="kv">
              <span className="k">Confirmed</span>
              <span className="v">{formatDate(record.confirmedAt)}</span>
            </div>
          ) : null}
          <Link className="btn primary" href={`/registrations/${record.id}`}>
            <Icon name="registrations" size={15} />
            Open my registration
          </Link>
          <p className="t-cap muted">
            The QR ticket becomes available once the registration is confirmed. Payment status is
            updated by staff after manual verification.
          </p>
        </div>
      </Card>
    );
  }

  if (!windowOpen) {
    return (
      <Card>
        <div className="card-h">
          <div>
            <div className="t-card">Registration closed</div>
            <div className="sub">The server controls the registration window.</div>
          </div>
        </div>
        <div className="col g8">
          <div className="kv">
            <span className="k">Opens</span>
            <span className="v">
              {formatDateTime(event.registrationOpenAt, { timeZone: event.timezone })}
            </span>
          </div>
          <div className="kv">
            <span className="k">Closes</span>
            <span className="v">
              {formatDateTime(event.registrationCloseAt, { timeZone: event.timezone })}
            </span>
          </div>
          <p className="t-cap muted">
            {event.status === "PUBLISHED"
              ? "You are viewing this event outside its registration window."
              : "Registration opens once the event is published."}
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="card-h">
        <div>
          <div className="t-card">Register</div>
          <div className="sub">
            {event.requiresApproval
              ? "A staff member reviews every registration."
              : "Free events are confirmed automatically when approval is not required."}
          </div>
        </div>
      </div>

      {fieldsQuery.error ? (
        <ErrorState
          error={fieldsQuery.error}
          title="Could not load the registration form"
          onRetry={() => fieldsQuery.refetch()}
        />
      ) : fieldsQuery.isPending ? (
        <SkeletonText lines={5} />
      ) : (
        <form className="col g12" onSubmit={onSubmit} noValidate>
          {formError ? (
            <div className="banner bad" role="alert">
              <Icon name="alert" size={15} />
              <span>{formError}</span>
            </div>
          ) : null}

          {fields.length === 0 ? (
            <p className="t-cap muted">
              This event does not collect additional details. Submitting confirms your
              registration for your signed-in account.
            </p>
          ) : null}

          {fields.map((field) => {
            const id = fieldId(field);
            const error = fieldErrors[field.id];
            const common = {
              label: field.label,
              htmlFor: id,
              error,
              required: field.isRequired,
            };

            if (field.fieldType === "TEXTAREA") {
              return (
                <Field key={field.id} {...common}>
                  <Textarea
                    id={id}
                    rows={3}
                    value={values[field.id] ?? ""}
                    onChange={(changeEvent) => setValue(field, changeEvent.target.value)}
                  />
                </Field>
              );
            }

            if (field.fieldType === "SELECT") {
              return (
                <Field key={field.id} {...common}>
                  <Select
                    id={id}
                    value={values[field.id] ?? ""}
                    onChange={(changeEvent) => setValue(field, changeEvent.target.value)}
                  >
                    <option value="">Select…</option>
                    {(field.options ?? []).map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </Select>
                </Field>
              );
            }

            if (field.fieldType === "MULTISELECT") {
              const selected = values[field.id] ?? [];
              return (
                <div className="fld" key={field.id}>
                  <span className="t-sm strong">
                    {field.label}
                    {field.isRequired ? " *" : ""}
                  </span>
                  <div className="col g6">
                    {(field.options ?? []).map((option) => (
                      <Checkbox
                        key={option}
                        id={`${id}-${option}`}
                        label={option}
                        checked={selected.includes(option)}
                        onChange={(changeEvent) =>
                          setValue(
                            field,
                            changeEvent.target.checked
                              ? [...selected, option]
                              : selected.filter((item) => item !== option),
                          )
                        }
                      />
                    ))}
                  </div>
                  {error ? (
                    <div className="err-t" aria-live="polite">
                      {error}
                    </div>
                  ) : null}
                </div>
              );
            }

            if (field.fieldType === "CHECKBOX") {
              return (
                <div className="fld" key={field.id}>
                  <Checkbox
                    id={id}
                    label={field.label}
                    checked={Boolean(values[field.id])}
                    onChange={(changeEvent) => setValue(field, changeEvent.target.checked)}
                  />
                  {error ? (
                    <div className="err-t" aria-live="polite">
                      {error}
                    </div>
                  ) : null}
                </div>
              );
            }

            if (field.fieldType === "FILE") {
              return (
                <Field
                  key={field.id}
                  {...common}
                  error={error}
                  hint="JPEG, PNG, WebP or PDF · up to 5 MB."
                >
                  <div className="col g6">
                    <input
                      id={id}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="sr-only"
                      onChange={(changeEvent) => upload(field, changeEvent.target.files?.[0])}
                    />
                    <div className="row g8 wrap">
                      <label className="btn secondary sm" htmlFor={id}>
                        <Icon name="upload" size={13} />
                        {fileNames[field.id] ? "Replace file" : "Choose file"}
                      </label>
                      {uploadingId === field.id ? (
                        <span className="t-cap muted">Uploading…</span>
                      ) : fileNames[field.id] ? (
                        <span className="t-cap">
                          <Icon name="check" size={12} /> {fileNames[field.id]}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </Field>
              );
            }

            return (
              <Field key={field.id} {...common}>
                <Input
                  id={id}
                  type={
                    field.fieldType === "DATE"
                      ? "date"
                      : field.fieldType === "NUMBER"
                        ? "number"
                        : "text"
                  }
                  value={values[field.id] ?? ""}
                  onChange={(changeEvent) => setValue(field, changeEvent.target.value)}
                />
              </Field>
            );
          })}

          <div className="col g8">
            <Button loading={submit.isPending} type="submit">
              <Icon name="check" size={15} />
              Complete registration
            </Button>
            <p className="t-cap muted">
              By registering you agree to the university event rules. Duplicate registrations are
              rejected by the server.
            </p>
          </div>
        </form>
      )}
    </Card>
  );
}
