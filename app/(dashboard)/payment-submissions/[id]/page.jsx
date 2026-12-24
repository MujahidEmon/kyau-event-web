"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonDetail, SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { sendTicketEmail } from "@/lib/api/attendance";
import { approveRegistration } from "@/lib/api/registrations";
import {
  addSubmissionNote,
  getProof,
  getSubmission,
  listReviews,
  markUnderReview,
  rejectSubmission,
  requestResubmission,
  verifySubmission,
} from "@/lib/api/payments";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDate, formatDateTime, formatEnum, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const ACTION_COPY = {
  verify: { label: "Verify payment", tone: "primary", field: "note", required: false },
  reject: { label: "Reject payment", tone: "danger", field: "reason", required: true },
  resubmission: {
    label: "Request resubmission",
    tone: "primary",
    field: "reason",
    required: true,
  },
  note: { label: "Add internal note", tone: "secondary", field: "note", required: true },
};

export default function PaymentSubmissionPage() {
  const params = useParams();
  const id = params?.id;
  const { canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [action, setAction] = useState(null);
  const [text, setText] = useState("");
  const [approvePending, setApprovePending] = useState(true);

  const submissionQuery = useAuthedQuery({
    queryKey: queryKeys.submission(id),
    queryFn: () => getSubmission(id),
    enabled: Boolean(id),
  });
  const submission = submissionQuery.data;
  const registrationPending = submission?.registration?.status === "PENDING";

  const proofQuery = useAuthedQuery({
    queryKey: queryKeys.submissionProof(id),
    queryFn: () => getProof(id),
    enabled: Boolean(submission?.proof),
    retry: false,
  });

  const reviewsQuery = useAuthedQuery({
    queryKey: queryKeys.submissionReviews(id),
    queryFn: () => listReviews(id),
    enabled: Boolean(submission),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.submission(id) });
    queryClient.invalidateQueries({ queryKey: queryKeys.submissionReviews(id) });
    if (submission?.registrationId) {
      queryClient.invalidateQueries({ queryKey: ["registration", submission.registrationId] });
    }
    queryClient.invalidateQueries({ queryKey: ["registrations"] });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
    queryClient.invalidateQueries({ queryKey: ["events"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const underReview = useMutation({
    mutationFn: () => markUnderReview(id),
    onSuccess: () => {
      toast.ok("Marked under review");
      invalidate();
    },
    onError: (mutationError) => toast.error("Could not update", describeError(mutationError)),
  });

  const submitAction = useMutation({
    mutationFn: () => {
      const trimmed = text.trim();
      switch (action) {
        case "verify":
          return verifySubmission(id, trimmed || undefined, {
            approvePending: registrationPending && approvePending,
          });
        case "reject":
          return rejectSubmission(id, trimmed);
        case "resubmission":
          return requestResubmission(id, trimmed);
        case "note":
          return addSubmissionNote(id, trimmed);
        default:
          throw new Error("Unknown action");
      }
    },
    onSuccess: (data) => {
      if (action === "verify") {
        const confirmed = data?.registration?.status === "CONFIRMED";
        toast.ok(
          confirmed ? "Payment verified — registration confirmed" : "Payment verified",
          confirmed
            ? "The ticket was issued and its email is queued."
            : "The registration is still pending approval.",
        );
      } else {
        toast.ok(ACTION_COPY[action]?.label ?? "Done");
      }
      setAction(null);
      setText("");
      invalidate();
    },
    onError: (mutationError) => toast.error("Could not update", describeError(mutationError)),
  });

  const approveRegistrationMutation = useMutation({
    mutationFn: () => approveRegistration(submission.registrationId),
    onSuccess: () => {
      toast.ok("Registration approved", "The ticket is issued and its email is queued.");
      invalidate();
    },
    onError: (mutationError) =>
      toast.error("Could not approve registration", describeError(mutationError)),
  });

  const sendTicket = useMutation({
    mutationFn: () => sendTicketEmail(submission.registrationId),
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
        toast.ok("Ticket sent", "Ticket email sent to the participant.");
        return;
      }
      if (data?.lastError) {
        toast.error("Ticket email was not delivered", data.lastError);
        return;
      }
      toast.ok("Ticket queued", "Delivery will be retried automatically if needed.");
    },
    onError: (mutationError) => toast.error("Could not send ticket", describeError(mutationError)),
  });

  if (submissionQuery.isPending) {
    return (
      <SkeletonDetail />
    );
  }

  if (submissionQuery.error) {
    return (
      <div className="card">
        <ErrorState error={submissionQuery.error} onRetry={() => submissionQuery.refetch()} />
      </div>
    );
  }

  const proof = proofQuery.data;
  const copy = action ? ACTION_COPY[action] : null;
  const eventId = submission.registration?.eventId;
  const departmentId = submission.registration?.event?.departmentId;
  const canReadAssigned = canForEvent("payment:read_assigned", eventId, departmentId);
  const canVerify = canForEvent("payment:verify", eventId, departmentId);
  const canReject = canForEvent("payment:reject", eventId, departmentId);
  const canRequestResubmission = canForEvent("payment:request_resubmission", eventId, departmentId);
  const canAddNote =
    canVerify && canForEvent("payment:add_note", eventId, departmentId);
  const canApproveRegistration = canForEvent("registration:approve", eventId, departmentId);
  const canSendTicket =
    canForEvent("event:update", eventId, departmentId) ||
    canVerify ||
    canApproveRegistration;
  const ticketReady =
    submission.status === "VERIFIED" && submission.registration?.status === "CONFIRMED";
  const ticketPending = submission.status === "VERIFIED" && !ticketReady;
  const minText = action === "note" ? 1 : 5;

  return (
    <>
      <PageHeader
        title={`Payment · ${formatMoney(submission.amount)}`}
        description={`${formatEnum(submission.method)} · submitted ${formatDateTime(submission.submittedAt)}`}
        meta={<StatusBadge status={submission.status} />}
        actions={
          <>
            <Link
              className="btn secondary"
              href={
                canReadAssigned
                  ? "/payments"
                  : `/registrations/${submission.registrationId}`
              }
            >
              <Icon name="back" size={15} />
              {canReadAssigned ? "Payment queues" : "Back to registration"}
            </Link>
            {canVerify && submission.status === "SUBMITTED" ? (
              <Button
                variant="secondary"
                loading={underReview.isPending}
                onClick={() => underReview.mutate()}
              >
                Mark under review
              </Button>
            ) : null}
            {canVerify && ["SUBMITTED", "UNDER_REVIEW"].includes(submission.status) ? (
              <Button onClick={() => setAction("verify")}>
                <Icon name="approve" size={15} />
                {registrationPending ? "Verify & approve" : "Verify"}
              </Button>
            ) : null}
            {ticketReady && canSendTicket ? (
              <Button onClick={() => sendTicket.mutate()} loading={sendTicket.isPending}>
                <Icon name="send" size={14} />
                Send Ticket
              </Button>
            ) : null}
            {canReject && ["SUBMITTED", "UNDER_REVIEW"].includes(submission.status) ? (
              <Button variant="danger" onClick={() => setAction("reject")}>
                Reject
              </Button>
            ) : null}
            {canRequestResubmission &&
            ["SUBMITTED", "UNDER_REVIEW"].includes(submission.status) ? (
              <Button variant="secondary" onClick={() => setAction("resubmission")}>
                Request resubmission
              </Button>
            ) : null}
            {canAddNote ? (
              <Button variant="ghost" onClick={() => setAction("note")}>
                Add note
              </Button>
            ) : null}
          </>
        }
      />

      <div className="split">
        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Submitted details</div>
                <div className="sub">Manual transfer details supplied by the participant.</div>
              </div>
            </div>
            <div className="grid g-2">
              <div>
                <div className="kv">
                  <span className="k">Reference</span>
                  <span className="v mono">
                    {submission.referenceRaw ?? submission.referenceNormalized ?? "—"}
                  </span>
                </div>
                <div className="kv">
                  <span className="k">Sender account</span>
                  <span className="v mono">{submission.senderAccount ?? "—"}</span>
                </div>
                <div className="kv">
                  <span className="k">Receiver account</span>
                  <span className="v mono">{submission.receiverAccount ?? "—"}</span>
                </div>
              </div>
              <div>
                <div className="kv">
                  <span className="k">Paid at</span>
                  <span className="v">{formatDateTime(submission.paidAt)}</span>
                </div>
                <div className="kv">
                  <span className="k">Method</span>
                  <span className="v">{formatEnum(submission.method)}</span>
                </div>
                <div className="kv">
                  <span className="k">Amount</span>
                  <span className="v">{formatMoney(submission.amount)}</span>
                </div>
              </div>
            </div>
            {submission.note ? (
              <div className="panel mt12">
                <div className="t-cap muted">Participant note</div>
                <div className="t-sm">{submission.note}</div>
              </div>
            ) : null}
          </Card>

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Proof</div>
                <div className="sub">Private file. Access is audited.</div>
              </div>
            </div>
            {!submission.proof ? (
              <p className="t-cap muted">No proof file is attached or available to your role.</p>
            ) : proofQuery.isPending ? (
              <SkeletonText lines={2} />
            ) : proofQuery.error ? (
              <ErrorState error={proofQuery.error} onRetry={() => proofQuery.refetch()} />
            ) : (
              <div className="col g8">
                <div className="kv">
                  <span className="k">Format</span>
                  <span className="v">{proof?.format ?? "—"}</span>
                </div>
                <div className="kv">
                  <span className="k">Size</span>
                  <span className="v">{proof?.bytes ? `${Math.round(proof.bytes / 1024)} KB` : "—"}</span>
                </div>
                {proof?.url ? (
                  <a className="btn secondary s" href={proof.url} target="_blank" rel="noreferrer">
                    <Icon name="external" size={13} />
                    Open proof
                  </a>
                ) : (
                  <div className="banner info">
                    <Icon name="info" size={15} />
                    <span>
                      Preview unavailable in this environment: managed storage is not configured,
                      so the API returns metadata with <span className="mono">url: null</span>.
                    </span>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Review history</div>
                <div className="sub">Every decision is preserved.</div>
              </div>
            </div>
            {reviewsQuery.isPending ? (
              <SkeletonText lines={3} />
            ) : reviewsQuery.error ? (
              <ErrorState error={reviewsQuery.error} onRetry={() => reviewsQuery.refetch()} />
            ) : reviewsQuery.data?.length ? (
              <div className="tl">
                {reviewsQuery.data.map((review) => (
                  <div className="tl-i hot" key={review.id ?? `${review.decision}-${review.createdAt}`}>
                    <div className="row between g8">
                      <span className="t-sm strong">{formatEnum(review.decision)}</span>
                      <span className="t-cap muted">{formatDate(review.createdAt)}</span>
                    </div>
                    {review.reason ? <div className="t-cap muted">{review.reason}</div> : null}
                    {review.note ? <div className="t-cap muted">Note: {review.note}</div> : null}
                    {review.reviewer?.fullName ? (
                      <div className="t-cap muted2">by {review.reviewer.fullName}</div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="clock"
                title="No decisions yet"
                description="Review decisions will appear here."
              />
            )}
          </Card>

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Registration</div>
                <div className="sub">Confirmation follows a verified payment.</div>
              </div>
            </div>
            <Link className="btn secondary s" href={`/registrations/${submission.registrationId}`}>
              Open registration
            </Link>
            {ticketReady || ticketPending ? (
              <div className="panel col g8 mt12">
                <div className="row g8">
                  <Icon name="ticket" size={15} />
                  <span className="t-sm strong">
                    {ticketReady ? "Ticket ready" : "Payment verified"}
                  </span>
                </div>
                {ticketReady ? (
                  <p className="t-cap muted" style={{ margin: 0 }}>
                    The ticket is issued and its email is queued automatically.
                  </p>
                ) : (
                  <>
                    <p className="t-cap muted" style={{ margin: 0 }}>
                      {registrationPending
                        ? "The registration is still pending approval. Approve it to issue the ticket and queue its email."
                        : "The registration is not confirmed yet."}
                    </p>
                    {registrationPending && canApproveRegistration ? (
                      <Button
                        variant="secondary"
                        size="s"
                        onClick={() => approveRegistrationMutation.mutate()}
                        loading={approveRegistrationMutation.isPending}
                      >
                        <Icon name="approve" size={14} />
                        Approve registration &amp; issue ticket
                      </Button>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}
          </Card>
        </div>
      </div>

      <Dialog
        open={Boolean(action)}
        onClose={() => setAction(null)}
        title={copy?.label ?? "Review"}
        description={
          action === "verify"
            ? registrationPending
              ? "Approving with verification confirms the registration, issues the ticket, and queues its email."
              : "Verifying may confirm the registration if approval is already satisfied."
            : action === "note"
              ? "Internal note — recorded in the audit log and not shown to the participant."
              : "This is recorded on the submission and shown to the participant."
        }
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setAction(null)}
              disabled={submitAction.isPending}
            >
              Cancel
            </Button>
            <Button
              variant={copy?.tone ?? "primary"}
              loading={submitAction.isPending}
              disabled={copy?.required ? text.trim().length < minText : false}
              onClick={() => submitAction.mutate()}
            >
              {action === "verify"
                ? registrationPending && approvePending
                  ? "Verify & approve"
                  : "Verify payment"
                : copy?.label ?? "Confirm"}
            </Button>
          </>
        }
      >
        {action === "verify" && registrationPending ? (
          <div className="panel col g4">
            <Checkbox
              id="submission-approve-pending"
              label="Approve this registration with verification"
              checked={approvePending}
              onChange={(changeEvent) => setApprovePending(changeEvent.target.checked)}
            />
            <p className="t-cap muted" style={{ margin: 0 }}>
              Confirms the registration, issues the ticket, and queues its email in one step.
            </p>
          </div>
        ) : null}
        <Field
          label={action === "note" ? "Note" : action === "verify" ? "Note (optional)" : "Reason"}
          htmlFor="review-text"
          required={copy?.required}
          hint={
            action === "verify"
              ? "Optional; up to 500 characters."
              : `${minText}–500 characters.`
          }
        >
          <Textarea
            id="review-text"
            rows={4}
            value={text}
            onChange={(changeEvent) => setText(changeEvent.target.value)}
            autoFocus
          />
        </Field>
      </Dialog>
    </>
  );
}
