"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { uploadMedia } from "@/lib/api/media";
import { submitPayment } from "@/lib/api/payments";
import { createRegistration, listFormFields } from "@/lib/api/registrations";
import { getTour } from "@/lib/api/tours";
import { useAuth } from "@/lib/auth-context";
import { describeError, toApiError } from "@/lib/errors";
import { formatDateTime, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import {
  clearRegistrationDraft,
  getRegistrationDraft,
  saveRegistrationDraft,
} from "@/lib/registration-drafts";

const STEPS = ["Your details", "Registration details", "Review & confirm"];
const PAID_STEPS = ["Your details", "Registration details", "Payment", "Review & confirm"];
const PAYMENT_METHOD_OPTIONS = [
  { value: "BKASH", label: "bKash" },
  { value: "NAGAD", label: "Nagad" },
  { value: "ROCKET", label: "Rocket" },
  { value: "OTHER_MFS", label: "Other MFS" },
  { value: "BANK", label: "Bank transfer" },
];

function newIdempotencyKey() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return undefined;
}

function fieldId(field) {
  return `registration-field-${field.id}`;
}

function isFieldAnswered(field, values) {
  const value = values[field.id];
  switch (field.fieldType) {
    case "MULTISELECT":
      return Array.isArray(value) && value.length > 0;
    case "CHECKBOX":
      return value === true;
    case "FILE":
      return Boolean(value);
    default:
      return typeof value === "string" && value.trim().length > 0;
  }
}

function missingRequiredFields(fields, values) {
  return fields.filter((field) => field.isRequired && !isFieldAnswered(field, values));
}

function buildPayload(fields, values) {
  const answers = [];
  const documentMediaIds = [];

  for (const field of fields) {
    const value = values[field.id];

    if (field.fieldType === "FILE") {
      if (typeof value === "string" && value) documentMediaIds.push(value);
      continue;
    }

    if (field.fieldType === "MULTISELECT") {
      if (Array.isArray(value) && value.length) {
        answers.push({ formFieldId: field.id, valueJson: value });
      }
      continue;
    }

    if (field.fieldType === "CHECKBOX") {
      answers.push({ formFieldId: field.id, value: value ? "true" : "false" });
      continue;
    }

    if (value === null || value === undefined || value === "") continue;
    answers.push({ formFieldId: field.id, value: String(value).trim() });
  }

  return { answers, documentMediaIds };
}

function answerText(field, values, fileNames) {
  const value = values[field.id];
  if (field.fieldType === "FILE") {
    return fileNames[field.id] || (value ? "Uploaded document" : "");
  }
  if (field.fieldType === "MULTISELECT") {
    return Array.isArray(value) ? value.join(", ") : "";
  }
  if (field.fieldType === "CHECKBOX") {
    return value === true ? "Yes" : "";
  }
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function StepIndicator({ step, steps }) {
  return (
    <div className="panel row g8 wrap" aria-label="Registration progress">
      {steps.map((label, index) => {
        const done = step > index;
        const active = step === index;
        return (
          <div key={label} className="row g6" style={{ flex: "1 1 110px", minWidth: 0 }}>
            <span
              style={{
                width: 24,
                height: 24,
                borderRadius: "50%",
                display: "grid",
                placeItems: "center",
                flex: "none",
                fontSize: 12,
                fontWeight: 700,
                background: done
                  ? "var(--ok-wash)"
                  : active
                    ? "var(--brand)"
                    : "var(--sunken)",
                color: done ? "var(--ok-ink)" : active ? "#fff" : "var(--ink-3)",
              }}
            >
              {done ? <Icon name="check" size={12} /> : index + 1}
            </span>
            <span
              className={`t-cap ${active ? "strong" : "muted"}`}
              style={active ? { color: "var(--ink)" } : undefined}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function InfoRow({ label, mono, children }) {
  return (
    <div className="kv">
      <span className="k">{label}</span>
      <span className={`v ${mono ? "mono" : ""}`.trim()}>{children}</span>
    </div>
  );
}

export function EventRegistrationDialog({ event, open, onClose }) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { me } = useAuth();
  const idempotencyRef = useRef(null);
  const paymentIdempotencyRef = useRef(null);

  const isPaid = Boolean(event?.paymentConfig?.isPaid);
  const capacity = Number(event?.capacity) || 0;
  const registered = Number(event?.registeredCount) || 0;
  const full = capacity > 0 && registered >= capacity;
  const collectingPayment = isPaid;
  const steps = collectingPayment ? PAID_STEPS : STEPS;
  const reviewStep = collectingPayment ? 3 : 2;

  const [step, setStep] = useState(0);
  const [values, setValues] = useState({});
  const [fileNames, setFileNames] = useState({});
  const [uploadingId, setUploadingId] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [consent, setConsent] = useState(false);
  const [submittedRegistration, setSubmittedRegistration] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("BKASH");
  const [paymentInfo, setPaymentInfo] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [tourConsent, setTourConsent] = useState(false);
  // The server has the last word, in case the tour details could not be loaded.
  const [tourConsentDemanded, setTourConsentDemanded] = useState(false);
  const [paymentProof, setPaymentProof] = useState({ mediaId: "", name: "" });
  const [paymentProofUploading, setPaymentProofUploading] = useState(false);
  const [paymentErrors, setPaymentErrors] = useState({});

  const fieldsQuery = useAuthedQuery({
    queryKey: queryKeys.formFields(event?.id ?? "none"),
    queryFn: () => listFormFields(event.id),
    enabled: open && Boolean(event?.id),
    staleTime: 30_000,
  });

  const tourQuery = useAuthedQuery({
    queryKey: queryKeys.tour(event?.id ?? "none"),
    queryFn: () => getTour(event.id),
    enabled: open && Boolean(event?.id) && event?.category?.slug === "department-tour",
    // 404 simply means no tour details were added.
    retry: false,
  });
  const needsTourConsent = Boolean(tourQuery.data?.consentRequired) || tourConsentDemanded;
  const consentComplete = consent && (!needsTourConsent || tourConsent);

  useEffect(() => {
    if (!open || !event?.id) return;
    const draft = getRegistrationDraft(me?.id, event.id);
    const maxStep = collectingPayment ? 3 : 2;
    setStep(Math.min(draft?.step ?? 0, maxStep));
    setValues(draft?.values ?? {});
    setFileNames(draft?.fileNames ?? {});
    setFieldErrors({});
    setFormError(null);
    setUploadingId(null);
    setConsent(Boolean(draft?.consent ?? false));
    setPaymentMethod(draft?.paymentMethod ?? "BKASH");
    setPaymentInfo(draft?.paymentInfo ?? "");
    setPaymentReference(draft?.paymentReference ?? "");
    setTourConsent(false);
    setTourConsentDemanded(false);
    setPaymentProof(draft?.paymentProof ?? { mediaId: "", name: "" });
    setPaymentErrors({});
    setPaymentProofUploading(false);
    setSubmittedRegistration(null);
    idempotencyRef.current = newIdempotencyKey();
    paymentIdempotencyRef.current = null;
  }, [open, event?.id, me?.id, collectingPayment]);

  useEffect(() => {
    if (!open || submittedRegistration || !event?.id) return;
    const hasFieldData = Object.values(values).some((value) => {
      if (Array.isArray(value)) return value.length > 0;
      if (typeof value === "string") return value.trim().length > 0;
      return Boolean(value);
    });
    const hasFileData = Object.keys(fileNames).length > 0;
    const hasPaymentData =
      paymentReference.trim().length > 0 ||
      paymentInfo.trim().length > 0 ||
      Boolean(paymentProof.mediaId);
    if (!hasFieldData && !hasFileData && !hasPaymentData) {
      clearRegistrationDraft(me?.id, event.id);
      return;
    }
    saveRegistrationDraft(me?.id, {
      eventId: event.id,
      eventTitle: event.title,
      step,
      values,
      fileNames,
      consent,
      paymentInfo,
      paymentReference,
      paymentMethod,
      paymentProof,
      updatedAt: Date.now(),
    });
  }, [
    open,
    submittedRegistration,
    event?.id,
    event?.title,
    me?.id,
    step,
    values,
    fileNames,
    consent,
    paymentInfo,
    paymentReference,
    paymentMethod,
    paymentProof,
  ]);

  const fieldsData = fieldsQuery.data;
  const fields = Array.isArray(fieldsData) ? fieldsData : (fieldsData?.items ?? []);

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
      setFieldErrors((current) => ({
        ...current,
        [field.id]: describeError(error),
      }));
    } finally {
      setUploadingId(null);
    }
  };

  const uploadPaymentProof = async (file) => {
    if (!file) return;
    setPaymentProofUploading(true);
    setPaymentErrors((current) => ({ ...current, proof: undefined }));
    try {
      const media = await uploadMedia(file, "PAYMENT_PROOF");
      setPaymentProof({ mediaId: media.id, name: file.name });
      toast.ok("Payment proof uploaded");
    } catch (error) {
      setPaymentErrors((current) => ({
        ...current,
        proof: describeError(error),
      }));
    } finally {
      setPaymentProofUploading(false);
    }
  };

  const submit = useMutation({
    mutationFn: async (payload) => {
      const created = await createRegistration(event.id, payload, idempotencyRef.current);
      if (!collectingPayment) {
        return { registration: created, paymentSubmitted: false, paymentError: null };
      }
      if (!paymentProof.mediaId && event.paymentConfig?.proofRequired) {
        return {
          registration: created,
          paymentSubmitted: false,
          paymentError: "Payment proof was not uploaded.",
        };
      }
      if (!paymentIdempotencyRef.current) {
        paymentIdempotencyRef.current = newIdempotencyKey();
      }
      try {
        const payment = await submitPayment(
          created.id,
          {
            method: paymentMethod,
            amount: Number(event.paymentConfig.feeAmount),
            reference: paymentReference.trim(),
            // Verifiers read this text, so it starts with the transaction ID.
            paymentInfo: `TrxID ${paymentReference.trim()}\n${paymentInfo.trim()}`.trim(),
            ...(paymentProof.mediaId ? { proofMediaId: paymentProof.mediaId } : {}),
          },
          paymentIdempotencyRef.current,
        );
        return { registration: created, paymentSubmitted: true, payment, paymentError: null };
      } catch (paymentError) {
        return {
          registration: created,
          paymentSubmitted: false,
          payment: null,
          paymentError: describeError(paymentError),
        };
      }
    },
    onSuccess: ({ registration, paymentSubmitted, paymentError }) => {
      setFormError(null);
      setSubmittedRegistration({
        ...registration,
        paymentStatus: paymentSubmitted ? "SUBMITTED" : registration.paymentStatus,
      });
      setStep(steps.length);
      if (event?.id) clearRegistrationDraft(me?.id, event.id);
      if (isPaid) {
        if (paymentSubmitted) {
          toast.ok(
            "Registration & payment submitted",
            "Registration will be completed after your payment is verified.",
          );
        } else {
          toast.warn(
            "Registration received",
            paymentError ||
              "Payment could not be submitted. You can try again from your registration page.",
          );
        }
      } else {
        const confirmed = registration?.status === "CONFIRMED";
        toast.ok(
          confirmed ? "Registration confirmed" : "Registration submitted",
          confirmed
            ? "Your seat is confirmed. Details are on your registration."
            : "You can track the status from your registration page.",
        );
      }
      queryClient.invalidateQueries({ queryKey: ["events", "public"] });
      queryClient.invalidateQueries({ queryKey: ["registrations", "me"] });
      queryClient.invalidateQueries({ queryKey: ["registrations"] });
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => {
      const apiError = toApiError(error);
      if (apiError.code === "consent_required") setTourConsentDemanded(true);
      const mapped = {};
      for (const item of apiError.errors ?? []) {
        if (item?.formFieldId) {
          mapped[item.formFieldId] = item.message ?? "Invalid value";
        }
      }
      setFieldErrors(mapped);
      if (Object.keys(mapped).length) {
        setFormError("Please fix the highlighted fields before confirming again.");
        setStep(1);
      } else {
        setFormError(describeError(apiError));
      }
      if (
        ["duplicate_registration", "capacity_exceeded", "registration_closed"].includes(
          apiError.code,
        )
      ) {
        queryClient.invalidateQueries({ queryKey: ["events", "public"] });
        queryClient.invalidateQueries({ queryKey: ["registrations", "me"] });
      }
    },
  });

  const goToStep = (nextStep) => {
    setFormError(null);
    setStep(nextStep);
  };

  const continueFromDetails = () => {
    if (!event || fieldsQuery.isPending || fieldsQuery.isError || uploadingId !== null) return;
    const missing = missingRequiredFields(fields, values);
    if (missing.length) {
      setFieldErrors((current) => {
        const next = { ...current };
        for (const field of missing) next[field.id] = "This field is required.";
        return next;
      });
      setFormError("Complete the required fields marked below.");
      return;
    }
    setFieldErrors({});
    setFormError(null);
    setStep(2);
  };

  const paymentValidationErrors = () => {
    const nextErrors = {};
    if (!paymentMethod) nextErrors.method = "Choose a payment method.";
    if (paymentReference.replace(/[^A-Za-z0-9]/g, "").length < 4) {
      nextErrors.reference = "Enter the transaction ID (TrxID) of your payment.";
    }
    if (event?.paymentConfig?.proofRequired && !paymentProof.mediaId) {
      nextErrors.proof = "Upload the payment proof.";
    }
    return nextErrors;
  };

  const continueFromPayment = () => {
    const nextErrors = paymentValidationErrors();
    setPaymentErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setStep(3);
  };

  const confirmRegistration = () => {
    if (!event || !consentComplete || submit.isPending || full) return;
    if (collectingPayment) {
      const nextErrors = paymentValidationErrors();
      if (Object.keys(nextErrors).length > 0) {
        setPaymentErrors(nextErrors);
        setStep(2);
        return;
      }
    }
    if (!idempotencyRef.current) idempotencyRef.current = newIdempotencyKey();
    setFormError(null);
    submit.mutate({
      ...buildPayload(fields, values),
      ...(tourConsent ? { consentAccepted: true } : {}),
    });
  };

  const handleClose = () => {
    if (submit.isPending) return;
    onClose?.();
  };

  const feeLabel = isPaid
    ? formatMoney(event.paymentConfig.feeAmount, {
        currency: event.paymentConfig.currency ?? "BDT",
      })
    : "Free";

  const timeZone = event?.timezone || undefined;
  const venue = event?.venueRef?.name ?? event?.venue ?? "Venue to be announced";
  const eventTime = event ? formatDateTime(event.startAt, { timeZone }) : "";
  const reviewAnswers = fields
    .map((field) => ({
      id: field.id,
      label: field.label,
      value: answerText(field, values, fileNames),
    }))
    .filter((item) => item.value !== "");

  const isSuccess = Boolean(submittedRegistration);
  const successStatus = submittedRegistration?.status;
  const successConfirmed = successStatus === "CONFIRMED";
  const successNeedsPayment =
    collectingPayment &&
    !["VERIFIED", "WAIVED"].includes(submittedRegistration?.paymentStatus ?? "");
  const paymentSubmitted =
    collectingPayment &&
    ["SUBMITTED", "UNDER_REVIEW", "VERIFIED"].includes(submittedRegistration?.paymentStatus ?? "");

  const dialogTitle = isSuccess
    ? successConfirmed
      ? "You're registered!"
      : "Registration submitted"
    : event
      ? `Register for ${event.title}`
      : "Register";

  const dialogDescription = event
    ? `${eventTime} · ${venue} · ${feeLabel}`
    : undefined;

  let footer;
  if (isSuccess) {
    footer = (
      <>
        <Button variant="secondary" onClick={handleClose}>
          Done
        </Button>
        <Link
          className="btn primary"
          href={`/registrations/${submittedRegistration.id}`}
          onClick={handleClose}
        >
          View my registration
          <Icon name="arrowr" size={14} />
        </Link>
      </>
    );
  } else if (step === 0) {
    footer = (
      <>
        <Button variant="secondary" onClick={handleClose}>
          Cancel
        </Button>
        <Button onClick={() => goToStep(1)} disabled={full}>
          Continue
          <Icon name="arrowr" size={14} />
        </Button>
      </>
    );
  } else if (step === 1) {
    footer = (
      <>
        <Button variant="secondary" onClick={() => goToStep(0)}>
          <Icon name="back" size={14} />
          Back
        </Button>
        <Button
          onClick={continueFromDetails}
          disabled={
            full ||
            fieldsQuery.isPending ||
            fieldsQuery.isError ||
            uploadingId !== null
          }
        >
          {collectingPayment ? "Continue to payment" : "Continue to review"}
          <Icon name="arrowr" size={14} />
        </Button>
      </>
    );
  } else if (collectingPayment && step === 2) {
    footer = (
      <>
        <Button variant="secondary" onClick={() => goToStep(1)}>
          <Icon name="back" size={14} />
          Back
        </Button>
        <Button onClick={continueFromPayment} disabled={full || paymentProofUploading}>
          Continue to review
          <Icon name="arrowr" size={14} />
        </Button>
      </>
    );
  } else {
    footer = (
      <>
        <Button
          variant="secondary"
          onClick={() => goToStep(collectingPayment ? 2 : 1)}
          disabled={submit.isPending}
        >
          <Icon name="back" size={14} />
          Back
        </Button>
        <Button
          onClick={confirmRegistration}
          loading={submit.isPending}
          disabled={!consentComplete || full}
        >
          <Icon name="check" size={15} />
          {collectingPayment
            ? "Confirm & submit payment"
            : "Confirm registration"}
        </Button>
      </>
    );
  }

  return (
    <Dialog
      open={open && Boolean(event)}
      onClose={handleClose}
      title={dialogTitle}
      description={dialogDescription}
      width={600}
      footer={footer}
    >
      {isSuccess ? (
        <div
          className="col g12 reg-scroll reg-scroll-tall"
          style={{ alignItems: "center", textAlign: "center" }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: "50%",
              display: "grid",
              placeItems: "center",
              background: successConfirmed ? "var(--ok-wash)" : "var(--brand-wash)",
              color: successConfirmed ? "var(--ok-ink)" : "var(--brand-strong)",
            }}
          >
            <Icon name={successConfirmed ? "check" : "send"} size={28} />
          </div>

          <div>
            <h3 className="t-sec" style={{ margin: 0 }}>
              {successConfirmed
                ? "Your seat is confirmed"
                : successStatus === "PENDING"
                  ? "Waiting for staff approval"
                  : "Your registration was received"}
            </h3>
            <p className="t-cap muted" style={{ margin: "4px 0 0" }}>
              {successConfirmed
                ? "Your registration is confirmed and your ticket is ready."
                : successStatus === "PENDING"
                    ? "A staff member will review your registration. You will be notified when it changes."
                    : successNeedsPayment
                      ? paymentSubmitted
                        ? "Your payment was submitted for verification. Registration will be completed after payment is verified."
                        : "Registration will be completed after your payment is verified."
                      : "Keep your registration reference for follow-up with the organizer."}
            </p>
          </div>

          <div className="panel col g4" style={{ width: "100%", textAlign: "left" }}>
            <div className="t-sm strong">{event?.title}</div>
            <InfoRow label="When">{eventTime}</InfoRow>
            <InfoRow label="Where">{venue}</InfoRow>
            <InfoRow label="Reference" mono>
              {submittedRegistration.id.slice(0, 8).toUpperCase()}
            </InfoRow>
            {submittedRegistration.registeredAt ? (
              <InfoRow label="Submitted">
                {formatDateTime(submittedRegistration.registeredAt)}
              </InfoRow>
            ) : null}
            <div className="row g6 wrap mt4">
              <StatusBadge status={submittedRegistration.status} />
              {submittedRegistration.paymentStatus &&
              submittedRegistration.paymentStatus !== "WAIVED" ? (
                <StatusBadge status={submittedRegistration.paymentStatus} />
              ) : null}
            </div>
          </div>

          <div className="what" style={{ width: "100%", textAlign: "left" }}>
            {event?.requiresApproval && successStatus === "PENDING" ? (
              <div className="ln">
                <Icon name="shield" size={14} />
                <span>Wait for staff approval; the status will update on your registration.</span>
              </div>
            ) : null}
            {successNeedsPayment ? (
              <div className="ln">
                <Icon name="wallet" size={14} />
                <span>
                  {paymentSubmitted
                    ? `Payment of ${feeLabel} was submitted for verification. Registration will be completed after a human verifier approves it.`
                    : `Registration will be completed after your payment of ${feeLabel} is verified.`}
                </span>
              </div>
            ) : null}
            {successConfirmed ? (
              <div className="ln">
                <Icon name="ticket" size={14} />
                <span>Your ticket is available on your registration page.</span>
              </div>
            ) : null}
            <div className="ln">
              <Icon name="registrations" size={14} />
              <span>You can view or track this registration from My registrations.</span>
            </div>
          </div>
        </div>
      ) : (
        <>
          <StepIndicator step={step} steps={steps} />

          {full ? (
            <div className="banner warn">
              <Icon name="alert" size={15} />
              <span>This event is now full. New registrations are not accepted.</span>
            </div>
          ) : null}

          {step === 0 ? (
            <div className="col g12 reg-scroll">
              {event?.requiresApproval ? (
                <div className="banner info">
                  <Icon name="shield" size={15} />
                  <span>A staff member reviews every registration before it is confirmed.</span>
                </div>
              ) : null}
              {collectingPayment ? (
                <div className="banner info">
                  <Icon name="wallet" size={15} />
                  <span>
                    Fee {feeLabel}. Payment details are collected in this registration;
                    registration will be completed after payment is verified.
                  </span>
                </div>
              ) : null}

              <div className="panel col g4">
                <div className="row between g8 wrap">
                  <div className="t-sm strong">Event</div>
                  {event?.category?.name ? (
                    <Badge tone="neutral" dot={false}>
                      {event.category.name}
                    </Badge>
                  ) : null}
                </div>
                <InfoRow label="When">{eventTime}</InfoRow>
                <InfoRow label="Ends">
                  {formatDateTime(event?.endAt, { timeZone })}
                </InfoRow>
                <InfoRow label="Where">{venue}</InfoRow>
                <InfoRow label="Department">
                  {event?.department
                    ? `${event.department.code} · ${event.department.name}`
                    : "—"}
                </InfoRow>
                <InfoRow label="Fee">{feeLabel}</InfoRow>
                <InfoRow label="Registration closes">
                  {formatDateTime(event?.registrationCloseAt, { timeZone })}
                </InfoRow>
              </div>

              <div className="panel col g4">
                <div className="row between g8 wrap">
                  <div className="t-sm strong">Your information</div>
                  <Badge tone="neutral" dot={false}>
                    From your account
                  </Badge>
                </div>
                <InfoRow label="Name">{me?.fullName ?? "—"}</InfoRow>
                <InfoRow label="Student ID" mono>
                  {me?.studentId ?? "—"}
                </InfoRow>
                <InfoRow label="Contact no">{me?.phone || "Not provided"}</InfoRow>
                <InfoRow label="Email">{me?.email ?? "—"}</InfoRow>
                <InfoRow label="Department">
                  {me?.department
                    ? `${me.department.name}${me.department.code ? ` (${me.department.code})` : ""}`
                    : "—"}
                </InfoRow>
                <p className="t-cap muted" style={{ margin: 0 }}>
                  This information is taken from your university account and attached to this
                  registration. Contact no and email can be updated from Profile.
                </p>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="col g12 reg-scroll">
              {formError ? (
                <div className="banner bad" role="alert">
                  <Icon name="alert" size={15} />
                  <span>{formError}</span>
                </div>
              ) : null}

              {fieldsQuery.error ? (
                <ErrorState
                  error={fieldsQuery.error}
                  title="Could not load the registration form"
                  onRetry={() => fieldsQuery.refetch()}
                />
              ) : fieldsQuery.isPending ? (
                <SkeletonText lines={5} />
              ) : (
                <>
                  {fields.length === 0 ? (
                    <div className="panel">
                      <div className="t-sm strong">No extra questions</div>
                      <p className="t-cap muted" style={{ margin: "4px 0 0" }}>
                        This event does not collect additional details. Your student information
                        will be used for the registration.
                      </p>
                    </div>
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
                            onChange={(changeEvent) =>
                              setValue(field, changeEvent.target.value)
                            }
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
                            onChange={(changeEvent) =>
                              setValue(field, changeEvent.target.value)
                            }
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
                              <Icon name="alert" size={12} />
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
                            label={`${field.label}${field.isRequired ? " *" : ""}`}
                            checked={Boolean(values[field.id])}
                            onChange={(changeEvent) =>
                              setValue(field, changeEvent.target.checked)
                            }
                          />
                          {error ? (
                            <div className="err-t" aria-live="polite">
                              <Icon name="alert" size={12} />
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
                              onChange={(changeEvent) =>
                                upload(field, changeEvent.target.files?.[0])
                              }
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
                          onChange={(changeEvent) =>
                            setValue(field, changeEvent.target.value)
                          }
                        />
                      </Field>
                    );
                  })}
                </>
              )}
            </div>
          ) : null}

          {collectingPayment && step === 2 ? (
            <div className="col g12 reg-scroll">
              <div className="banner info">
                <Icon name="clock" size={15} />
                <span>
                  Registration will be completed after your payment is verified by the organizer.
                </span>
              </div>

              <div className="panel col g4">
                <div className="row between g8 wrap">
                  <div className="t-sm strong">Payment instructions</div>
                  <Badge tone="warn" dot={false}>
                    {feeLabel}
                  </Badge>
                </div>
                <InfoRow label="Amount">{feeLabel}</InfoRow>
                {event?.paymentConfig?.paymentDeadline ? (
                  <InfoRow label="Deadline">
                    {formatDateTime(event.paymentConfig.paymentDeadline, { timeZone })}
                  </InfoRow>
                ) : null}
                <p
                  className="t-sm"
                  style={{ margin: 0, whiteSpace: "pre-wrap", color: "var(--ink-2)" }}
                >
                  {event?.paymentConfig?.instructions?.trim() ||
                    "Pay the registration fee to the organizer and enter your payment details below."}
                </p>
              </div>

              <Field
                label="Payment method"
                htmlFor="registration-payment-method"
                error={paymentErrors.method}
                required
              >
                <Select
                  id="registration-payment-method"
                  value={paymentMethod}
                  invalid={Boolean(paymentErrors.method)}
                  onChange={(changeEvent) => {
                    setPaymentMethod(changeEvent.target.value);
                    setPaymentErrors((current) => ({ ...current, method: undefined }));
                  }}
                >
                  {PAYMENT_METHOD_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </Field>

              <Field
                label="Transaction ID (TrxID)"
                htmlFor="registration-payment-reference"
                error={paymentErrors.reference}
                required
                hint="Copy it from your payment message. Each payment can be used only once."
              >
                <Input
                  id="registration-payment-reference"
                  value={paymentReference}
                  invalid={Boolean(paymentErrors.reference)}
                  placeholder="e.g. 8N7A2BXYZ"
                  maxLength={64}
                  onChange={(changeEvent) => {
                    setPaymentReference(changeEvent.target.value);
                    setPaymentErrors((current) => ({ ...current, reference: undefined }));
                  }}
                />
              </Field>

              <Field
                label="Payment note"
                htmlFor="registration-payment-info"
                error={paymentErrors.info}
                hint="Optional. Any other details the instructions ask for, such as sender number and payment time."
              >
                <Textarea
                  id="registration-payment-info"
                  rows={4}
                  value={paymentInfo}
                  invalid={Boolean(paymentErrors.info)}
                  placeholder="e.g. Sent via bKash from 017XXXXXXXX"
                  onChange={(changeEvent) => {
                    setPaymentInfo(changeEvent.target.value);
                    setPaymentErrors((current) => ({ ...current, info: undefined }));
                  }}
                />
              </Field>

              {event?.paymentConfig?.proofRequired ? (
                <Field
                  label="Payment proof"
                  htmlFor="registration-payment-proof"
                  error={paymentErrors.proof}
                  required
                  hint="JPEG, PNG, WebP or PDF · up to 5 MB."
                >
                  <div className="col g6">
                    <input
                      id="registration-payment-proof"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,application/pdf"
                      className="sr-only"
                      onChange={(changeEvent) => {
                        const file = changeEvent.target.files?.[0];
                        changeEvent.target.value = "";
                        uploadPaymentProof(file);
                      }}
                    />
                    <div className="row g8 wrap">
                      <label className="btn secondary sm" htmlFor="registration-payment-proof">
                        <Icon name="upload" size={13} />
                        {paymentProofUploading
                          ? "Uploading…"
                          : paymentProof.name
                            ? "Replace proof"
                            : "Choose proof"}
                      </label>
                      {paymentProof.name && !paymentProofUploading ? (
                        <span className="t-cap">
                          <Icon name="check" size={12} /> {paymentProof.name}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </Field>
              ) : null}
            </div>
          ) : null}

          {step === reviewStep ? (
            <div className="col g12 reg-scroll">
              {formError ? (
                <div className="banner bad" role="alert">
                  <Icon name="alert" size={15} />
                  <span>{formError}</span>
                </div>
              ) : null}

              <div className="panel col g4">
                <div className="t-sm strong">Event</div>
                <InfoRow label="Event">{event?.title}</InfoRow>
                <InfoRow label="When">{eventTime}</InfoRow>
                <InfoRow label="Where">{venue}</InfoRow>
                <InfoRow label="Fee">{feeLabel}</InfoRow>
              </div>

              <div className="panel col g4">
                <div className="t-sm strong">Your information</div>
                <InfoRow label="Name">{me?.fullName ?? "—"}</InfoRow>
                <InfoRow label="Student ID" mono>
                  {me?.studentId ?? "—"}
                </InfoRow>
                <InfoRow label="Contact no">{me?.phone || "Not provided"}</InfoRow>
                <InfoRow label="Email">{me?.email ?? "—"}</InfoRow>
                <InfoRow label="Department">
                  {me?.department
                    ? `${me.department.code ? `${me.department.code} · ` : ""}${me.department.name}`
                    : "—"}
                </InfoRow>
              </div>

              <div className="panel col g4">
                <div className="t-sm strong">Registration answers</div>
                {reviewAnswers.length ? (
                  reviewAnswers.map((item) => (
                    <InfoRow key={item.id} label={item.label}>
                      {item.value}
                    </InfoRow>
                  ))
                ) : (
                  <p className="t-cap muted" style={{ margin: 0 }}>
                    No additional details were requested for this event.
                  </p>
                )}
              </div>

              {collectingPayment ? (
                <div className="panel col g4">
                  <div className="t-sm strong">Payment information</div>
                  <InfoRow label="Method">
                    {PAYMENT_METHOD_OPTIONS.find((option) => option.value === paymentMethod)
                      ?.label ?? paymentMethod}
                  </InfoRow>
                  <InfoRow label="Transaction ID" mono>
                    {paymentReference}
                  </InfoRow>
                  {paymentInfo.trim() ? <InfoRow label="Note">{paymentInfo}</InfoRow> : null}
                  {paymentProof.name ? (
                    <InfoRow label="Proof">{paymentProof.name}</InfoRow>
                  ) : null}
                  <InfoRow label="Status">
                    Registration will be completed after payment verification.
                  </InfoRow>
                </div>
              ) : null}

              <div className="what">
                {event?.requiresApproval ? (
                  <div className="ln">
                    <Icon name="shield" size={14} />
                    <span>
                      Your registration will be reviewed by staff before it is approved.
                    </span>
                  </div>
                ) : (
                  <div className="ln">
                    <Icon name="check" size={14} />
                    <span>This registration is approved automatically.</span>
                  </div>
                )}
                {collectingPayment ? (
                  <div className="ln">
                    <Icon name="wallet" size={14} />
                    <span>
                      Payment of {feeLabel} will be submitted with this registration. Registration
                      will be completed after a human verifier approves the payment.
                    </span>
                  </div>
                ) : (
                  <div className="ln">
                    <Icon name="check" size={14} />
                    <span>This is a free event.</span>
                  </div>
                )}
                <div className="ln">
                  <Icon name="registrations" size={14} />
                  <span>You can track the status from My registrations on your dashboard.</span>
                </div>
              </div>

              <div className="panel">
                <Checkbox
                  id="registration-confirm"
                  label="I confirm that the details above are correct and I want to register for this event."
                  checked={consent}
                  onChange={(changeEvent) => setConsent(changeEvent.target.checked)}
                />
                {needsTourConsent ? (
                  <Checkbox
                    id="registration-tour-consent"
                    label="I agree to take part in this tour and to follow the instructions of the tour supervisor."
                    checked={tourConsent}
                    onChange={(changeEvent) => setTourConsent(changeEvent.target.checked)}
                  />
                ) : null}
              </div>
            </div>
          ) : null}
        </>
      )}
    </Dialog>
  );
}
