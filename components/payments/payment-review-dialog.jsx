"use client";

import Image from "next/image";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { sendTicketEmail } from "@/lib/api/attendance";
import {
  getProof,
  getSubmission,
  rejectSubmission,
  requestResubmission,
  verifySubmission,
} from "@/lib/api/payments";
import { approveRegistration } from "@/lib/api/registrations";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDateTime, formatEnum, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const ACTION_COPY = {
  verify: {
    label: "Verify payment",
    confirm: "Confirm verify",
    variant: "primary",
    fieldLabel: "Review note (optional)",
    required: false,
  },
  reject: {
    label: "Reject payment",
    confirm: "Confirm rejection",
    variant: "danger",
    fieldLabel: "Rejection reason",
    required: true,
  },
  resubmission: {
    label: "Request resubmission",
    confirm: "Send resubmission request",
    variant: "primary",
    fieldLabel: "Reason for resubmission",
    required: true,
  },
};

const IMAGE_FORMATS = new Set(["jpg", "jpeg", "png", "webp"]);

function InfoRow({ label, mono, children }) {
  return (
    <div className="kv">
      <span className="k">{label}</span>
      <span className={`v ${mono ? "mono" : ""}`.trim()}>{children}</span>
    </div>
  );
}

export function PaymentReviewDialog({
  submissionId,
  open,
  onClose,
  onNext,
  nextLabel = "Next submission",
  positionLabel,
}) {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { canForEvent } = usePermissions();

  const [action, setAction] = useState(null);
  const [text, setText] = useState("");
  const [approvePending, setApprovePending] = useState(true);

  const submissionQuery = useAuthedQuery({
    queryKey: queryKeys.submission(submissionId),
    queryFn: () => getSubmission(submissionId),
    enabled: open && Boolean(submissionId),
  });
  const submission = submissionQuery.data;

  const registration = submission?.registration;
  const eventId = registration?.eventId;
  const departmentId = registration?.event?.departmentId;

  const canVerify = canForEvent("payment:verify", eventId, departmentId);
  const canReject = canForEvent("payment:reject", eventId, departmentId);
  const canRequestResubmission = canForEvent(
    "payment:request_resubmission",
    eventId,
    departmentId,
  );
  const canSendTicket =
    canForEvent("event:update", eventId, departmentId) ||
    canVerify ||
    canForEvent("registration:approve", eventId, departmentId);
  const canApproveRegistration = canForEvent("registration:approve", eventId, departmentId);

  const proofQuery = useAuthedQuery({
    queryKey: queryKeys.submissionProof(submissionId),
    queryFn: () => getProof(submissionId),
    enabled: open && Boolean(submission?.proof),
    retry: false,
  });
  const proof = proofQuery.data;

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.submission(submissionId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.submissionReviews(submissionId) });
    if (submission?.registrationId) {
      queryClient.invalidateQueries({ queryKey: ["registration", submission.registrationId] });
    }
    if (eventId) {
      queryClient.invalidateQueries({ queryKey: ["registrations", eventId] });
      queryClient.invalidateQueries({ queryKey: ["payments", eventId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.event(eventId) });
    }
    queryClient.invalidateQueries({ queryKey: ["registrations"] });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
    queryClient.invalidateQueries({ queryKey: ["events"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const decide = useMutation({
    mutationFn: ({ nextAction, note = "", approvePending = false }) => {
      const trimmed = note.trim();
      if (nextAction === "verify") {
        return verifySubmission(submissionId, trimmed || undefined, { approvePending });
      }
      if (nextAction === "reject") return rejectSubmission(submissionId, trimmed);
      if (nextAction === "resubmission") return requestResubmission(submissionId, trimmed);
      throw new Error("Unknown action");
    },
    onSuccess: (data, variables) => {
      setAction(null);
      setText("");
      if (variables.nextAction === "verify") {
        const confirmed = data?.registration?.status === "CONFIRMED";
        toast.ok(
          confirmed ? "Payment verified — registration confirmed" : "Payment verified",
          confirmed
            ? "The ticket was issued and its email is queued. Send Ticket resends it."
            : "The registration is still pending approval. Approve it to issue the ticket.",
        );
        // Reflect the server result immediately so the Send Ticket action
        // appears without waiting for the background refetch.
        queryClient.setQueryData(queryKeys.submission(submissionId), (current) => {
          if (!current) return current;
          return {
            ...current,
            status: data?.submission?.status ?? current.status,
            registration: current.registration
              ? {
                  ...current.registration,
                  ...(data?.registration
                    ? {
                        status: data.registration.status,
                        paymentStatus: data.registration.paymentStatus,
                        confirmedAt: data.registration.confirmedAt,
                      }
                    : {}),
                }
              : current.registration,
          };
        });
      } else {
        toast.ok(ACTION_COPY[variables.nextAction]?.label ?? "Updated");
      }
      refresh();
      // Keep the modal open after verification so the Send Ticket action appears.
      if (variables.nextAction !== "verify") onClose?.();
    },
    onError: (error) => toast.error("Could not update payment", describeError(error)),
  });

  const approveRegistrationMutation = useMutation({
    mutationFn: () => approveRegistration(registration?.id ?? submission?.registrationId),
    onSuccess: () => {
      toast.ok("Registration approved", "The ticket is issued and its email is queued.");
      refresh();
    },
    onError: (error) =>
      toast.error("Could not approve registration", describeError(error)),
  });

  const sendTicket = useMutation({
    mutationFn: () => sendTicketEmail(registration?.id ?? submission?.registrationId),
    onSuccess: (data) => {
      if (data?.queued === false) {
        toast.error("Could not send ticket", "Please try again in a moment.");
        return;
      }
      if (!data?.providerConfigured) {
        toast.warn(
          "Email provider not configured",
          "Add RESEND_API_KEY on the server to send ticket emails.",
        );
        return;
      }
      if (data?.status === "SENT") {
        toast.ok(
          "Ticket sent",
          `Ticket email sent to ${registration?.user?.email ?? "the participant"}.`,
        );
        return;
      }
      if (data?.lastError) {
        toast.error("Ticket email was not delivered", data.lastError);
        return;
      }
      toast.ok("Ticket queued", "Delivery will be retried automatically if needed.");
    },
    onError: (error) => toast.error("Could not send ticket", describeError(error)),
  });

  const copy = action ? ACTION_COPY[action] : null;
  const canAct = ["SUBMITTED", "UNDER_REVIEW"].includes(submission?.status);
  const textTooShort = copy?.required && text.trim().length < 5;
  const registrationPending = registration?.status === "PENDING";
  const ticketReady =
    submission?.status === "VERIFIED" && registration?.status === "CONFIRMED";
  const ticketPending = submission?.status === "VERIFIED" && !ticketReady;
  const verifyWithApproval = registrationPending && approvePending;

  let footer;
  if (copy) {
    footer = (
      <>
        <Button
          variant="secondary"
          onClick={() => {
            setAction(null);
            setText("");
          }}
          disabled={decide.isPending}
        >
          Cancel
        </Button>
        <Button
          variant={copy.variant}
          onClick={() =>
            decide.mutate({
              nextAction: action,
              note: text,
              approvePending: action === "verify" && verifyWithApproval,
            })
          }
          loading={decide.isPending}
          disabled={textTooShort}
        >
          {copy.confirm}
        </Button>
      </>
    );
  } else {
    footer = (
      <>
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
        {submissionId ? (
          <Link
            className="btn ghost"
            href={`/payment-submissions/${submissionId}`}
            onClick={onClose}
          >
            Full page
            <Icon name="arrowr" size={13} />
          </Link>
        ) : null}
        {onNext ? (
          <Button variant="ghost" onClick={onNext} disabled={decide.isPending}>
            {nextLabel}
            <Icon name="arrowr" size={13} />
          </Button>
        ) : null}
        {ticketReady && canSendTicket ? (
          <Button onClick={() => sendTicket.mutate()} loading={sendTicket.isPending}>
            <Icon name="send" size={14} />
            Send Ticket
          </Button>
        ) : null}
        {canAct && canRequestResubmission ? (
          <Button variant="secondary" onClick={() => setAction("resubmission")}>
            Request resubmission
          </Button>
        ) : null}
        {canAct && canReject ? (
          <Button variant="danger" onClick={() => setAction("reject")}>
            Reject
          </Button>
        ) : null}
        {canAct && canVerify ? (
          <Button
            onClick={() =>
              decide.mutate({
                nextAction: "verify",
                note: "",
                approvePending: verifyWithApproval,
              })
            }
            loading={decide.isPending && decide.variables?.nextAction === "verify"}
          >
            <Icon name="approve" size={14} />
            {verifyWithApproval ? "Verify & approve" : "Verify"}
          </Button>
        ) : null}
      </>
    );
  }

  const participant = registration?.user;
  const proofFormat = String(proof?.format ?? submission?.proof?.format ?? "").toLowerCase();
  const proofIsImage = IMAGE_FORMATS.has(proofFormat);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Payment review"
      description={
        submission
          ? [
              `${participant?.fullName ?? "Participant"} · ${registration?.event?.title ?? "Event"}`,
              positionLabel,
            ]
              .filter(Boolean)
              .join(" · ")
          : "Loading payment submission…"
      }
      width={640}
      footer={submission ? footer : null}
    >
      {submissionQuery.isPending ? (
        <SkeletonText lines={6} />
      ) : submissionQuery.error ? (
        <ErrorState
          error={submissionQuery.error}
          onRetry={() => submissionQuery.refetch()}
        />
      ) : submission ? (
        <div className="col g12 reg-scroll">
          <div className="row g8 wrap">
            <StatusBadge status={submission.status} />
            {registration?.status ? <StatusBadge status={registration.status} /> : null}
            {registration?.paymentStatus ? (
              <StatusBadge status={registration.paymentStatus} />
            ) : null}
          </div>

          {submission.note ? (
            <div className="panel col g4">
              <div className="t-cap muted">Payment note / TXID</div>
              <div className="pay-note-value">{submission.note}</div>
            </div>
          ) : null}

          <div className="panel col g4">
            <div className="t-sm strong">Participant</div>
            <InfoRow label="Name">{participant?.fullName ?? "—"}</InfoRow>
            <InfoRow label="Student ID" mono>
              {participant?.studentId ?? "—"}
            </InfoRow>
            <InfoRow label="Email">{participant?.email ?? "—"}</InfoRow>
            <InfoRow label="Phone">{participant?.phone ?? "—"}</InfoRow>
          </div>

          <div className="panel col g4">
            <div className="t-sm strong">Payment submission</div>
            <InfoRow label="Amount">{formatMoney(submission.amount)}</InfoRow>
            <InfoRow label="Method">{formatEnum(submission.method)}</InfoRow>
            <InfoRow label="Reference" mono>
              {submission.referenceRaw ?? submission.referenceNormalized ?? "—"}
            </InfoRow>
            <InfoRow label="Sender account" mono>
              {submission.senderAccount ?? "—"}
            </InfoRow>
            <InfoRow label="Receiver account" mono>
              {submission.receiverAccount ?? "—"}
            </InfoRow>
            <InfoRow label="Paid at">
              {submission.paidAt ? formatDateTime(submission.paidAt) : "—"}
            </InfoRow>
            <InfoRow label="Submitted">{formatDateTime(submission.submittedAt)}</InfoRow>
          </div>

          <div className="panel col g8">
            <div className="t-sm strong">Payment proof</div>
            {!submission.proof ? (
              <p className="t-cap muted" style={{ margin: 0 }}>
                No proof file is attached or visible to your role.
              </p>
            ) : proofQuery.isPending ? (
              <SkeletonText lines={2} />
            ) : proofQuery.error ? (
              <ErrorState error={proofQuery.error} onRetry={() => proofQuery.refetch()} />
            ) : (
              <>
                {proof?.url && proofIsImage ? (
                  <a
                    className="proof-frame"
                    href={proof.url}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Open payment proof in a new tab"
                  >
                    <Image
                      src={proof.url}
                      alt="Payment proof"
                      width={720}
                      height={420}
                      unoptimized
                    />
                  </a>
                ) : null}
                <div className="row g8 wrap">
                  {proof?.url ? (
                    <a
                      className="btn secondary s"
                      href={proof.url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Icon name="external" size={13} />
                      Open proof
                    </a>
                  ) : null}
                  <span className="t-cap muted">
                    {proofFormat ? proofFormat.toUpperCase() : "FILE"}
                    {proof?.bytes ? ` · ${Math.max(1, Math.round(proof.bytes / 1024))} KB` : ""}
                  </span>
                </div>
                {!proof?.url ? (
                  <div className="banner info">
                    <Icon name="info" size={15} />
                    <span>
                      {proof?.note ??
                        "Proof preview is unavailable in this environment. Open the full submission page for metadata."}
                    </span>
                  </div>
                ) : null}
              </>
            )}
          </div>

          {ticketReady || ticketPending ? (
            <div className="panel col g8">
              <div className="row g8">
                <Icon name="ticket" size={15} />
                <span className="t-sm strong">
                  {ticketReady ? "Ticket ready" : "Payment verified"}
                </span>
              </div>
              {ticketReady ? (
                <p className="t-cap muted" style={{ margin: 0 }}>
                  The ticket is issued and its email is queued automatically. Use Send Ticket
                  to resend it.
                </p>
              ) : (
                <>
                  <p className="t-cap muted" style={{ margin: 0 }}>
                    {registrationPending
                      ? "The registration is still pending approval. Once approved, the ticket is issued and its email is queued."
                      : "The registration is not confirmed yet. The ticket can be issued once it is confirmed."}
                  </p>
                  {registrationPending && canApproveRegistration ? (
                    <div className="row g8 wrap">
                      <Button
                        variant="secondary"
                        size="s"
                        onClick={() => approveRegistrationMutation.mutate()}
                        loading={approveRegistrationMutation.isPending}
                      >
                        <Icon name="approve" size={14} />
                        Approve registration &amp; issue ticket
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </div>
          ) : null}

          {canAct && canVerify && registrationPending ? (
            <div className="panel col g4">
              <Checkbox
                id="payment-approve-pending"
                label="Approve this registration with verification"
                checked={approvePending}
                onChange={(changeEvent) => setApprovePending(changeEvent.target.checked)}
              />
              <p className="t-cap muted" style={{ margin: 0 }}>
                Confirms the registration, issues the ticket, and queues its email in one step.
              </p>
            </div>
          ) : null}

          {copy && action !== "verify" ? (
            <div className="panel col g8">
              <Field
                label={copy.fieldLabel}
                htmlFor="payment-review-text"
                hint={copy.required ? "At least 5 characters." : undefined}
              >
                <Textarea
                  id="payment-review-text"
                  rows={3}
                  value={text}
                  placeholder={
                    action === "verify"
                      ? "Optional note for the record"
                      : action === "reject"
                        ? "Explain why the payment was rejected"
                        : "Tell the participant what to correct and resubmit"
                  }
                  onChange={(changeEvent) => setText(changeEvent.target.value)}
                />
              </Field>
            </div>
          ) : null}
        </div>
      ) : null}
    </Dialog>
  );
}
