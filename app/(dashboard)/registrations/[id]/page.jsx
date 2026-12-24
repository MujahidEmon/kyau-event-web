"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { PageHeader } from "@/components/layout/page-header";
import { PaymentReviewDialog } from "@/components/payments/payment-review-dialog";
import { PaymentSubmissionForm } from "@/components/registrations/payment-submission-form";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonDetail, SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { previewTicketEmail, reissueTicket, sendTicketEmail } from "@/lib/api/attendance";
import { downloadCertificate, getRegistrationCertificate } from "@/lib/api/certificates";
import { getPaymentConfig, listRegistrationPayments } from "@/lib/api/payments";
import {
  approveRegistration,
  getRegistration,
  getRegistrationHistory,
  rejectRegistration,
} from "@/lib/api/registrations";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { saveBlob } from "@/lib/download";
import { describeError } from "@/lib/errors";
import {
  formatDate,
  formatDateTime,
  formatEnum,
  formatMoney,
} from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { ticketBlockedReason } from "@/lib/ticket";

export default function RegistrationDetailPage() {
  const params = useParams();
  const id = params?.id;
  const { me } = useAuth();
  const { canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [reissued, setReissued] = useState(null);
  const [selectedPaymentId, setSelectedPaymentId] = useState(null);

  const registrationQuery = useAuthedQuery({
    queryKey: queryKeys.registration(id),
    queryFn: () => getRegistration(id),
    enabled: Boolean(id),
  });
  const registration = registrationQuery.data;
  const isOwner = Boolean(registration && me?.id && registration.userId === me.id);
  const paymentStatus = registration?.paymentStatus;
  const canSubmitPayment =
    isOwner &&
    Boolean(registration) &&
    ["PENDING", "APPROVED", "CONFIRMED"].includes(registration.status) &&
    ["UNPAID", "RESUBMISSION_REQUIRED"].includes(paymentStatus);

  const historyQuery = useAuthedQuery({
    queryKey: queryKeys.registrationHistory(id),
    queryFn: () => getRegistrationHistory(id, { limit: 50 }),
    enabled: Boolean(registration),
  });

  const paymentsQuery = useAuthedQuery({
    queryKey: ["registration", id, "payments"],
    queryFn: () => listRegistrationPayments(id),
    enabled: Boolean(registration),
  });

  const paymentConfigQuery = useAuthedQuery({
    queryKey: queryKeys.paymentConfig(registration?.eventId),
    queryFn: () => getPaymentConfig(registration.eventId),
    enabled: Boolean(registration?.eventId) && canSubmitPayment,
    retry: false,
  });

  const certificateQuery = useAuthedQuery({
    queryKey: queryKeys.registrationCertificate(id),
    queryFn: () => getRegistrationCertificate(id),
    enabled:
      Boolean(registration) &&
      registration.status === "CONFIRMED" &&
      canForEvent(
        "certificate:issue",
        registration?.eventId,
        registration?.event?.departmentId,
      ),
    retry: false,
  });

  const downloadCertificateFile = useMutation({
    mutationFn: (certificateId) => downloadCertificate(certificateId),
    onSuccess: (blob) => saveBlob(blob, `certificate-${id.slice(0, 8)}.pdf`),
    onError: (mutationError) =>
      toast.error("Download failed", describeError(mutationError)),
  });

  const reissue = useMutation({
    mutationFn: (ticketId) => reissueTicket(ticketId),
    onSuccess: (data) => {
      setReissued(data);
      queryClient.invalidateQueries({ queryKey: ["registration", id] });
      toast.ok("Ticket reissued", "The previous QR no longer checks in.");
    },
    onError: (error) => toast.error("Reissue failed", describeError(error)),
  });

  const sendEmail = useMutation({
    mutationFn: () => sendTicketEmail(id),
    onSuccess: (data) => {
      if (data?.queued === false) {
        toast.error("Could not queue ticket email", "Please try again in a moment.");
        return;
      }
      if (!data?.providerConfigured) {
        toast.warn(
          "Email provider not configured",
          "Ticket email was prepared, but no provider is set. Use Preview email or set RESEND_API_KEY on the server.",
        );
        return;
      }
      if (data?.status === "SENT") {
        toast.ok(
          "Ticket email sent",
          `Sent to ${registration?.user?.email ?? "the participant"}.`,
        );
        return;
      }
      if (data?.lastError) {
        toast.error("Ticket email was not delivered", data.lastError);
        return;
      }
      toast.ok("Ticket email queued", "Delivery will be retried automatically if needed.");
    },
    onError: (error) => toast.error("Could not send ticket email", describeError(error)),
  });

  const previewEmail = useMutation({
    mutationFn: () => previewTicketEmail(id),
    onSuccess: (data) => {
      const blob = new Blob([data.html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const popup = window.open("", "_blank");
      if (popup) {
        popup.location.href = url;
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.download = `ticket-email-${id.slice(0, 8)}.html`;
        link.click();
      }
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    },
    onError: (error) => toast.error("Could not preview ticket email", describeError(error)),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["registration", id] });
    if (registration?.eventId) {
      queryClient.invalidateQueries({ queryKey: ["registrations", registration.eventId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.event(registration.eventId) });
    }
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard });
  };

  const approve = useMutation({
    mutationFn: () => approveRegistration(id),
    onSuccess: () => {
      toast.ok("Registration approved", "Confirmed only once payment is verified.");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not approve", describeError(mutationError)),
  });

  const reject = useMutation({
    mutationFn: () => rejectRegistration(id, reason.trim()),
    onSuccess: () => {
      toast.ok("Registration rejected");
      setRejecting(false);
      setReason("");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not reject", describeError(mutationError)),
  });

  if (registrationQuery.isPending) {
    return (
      <SkeletonDetail />
    );
  }

  if (registrationQuery.error) {
    return (
      <div className="card">
        <ErrorState error={registrationQuery.error} onRetry={() => registrationQuery.refetch()} />
      </div>
    );
  }

  const canReg = (key) =>
    canForEvent(key, registration.eventId, registration.event?.departmentId);
  const canSeeAnswers = isOwner || canReg("registration:read_participant_data");
  const canApproveRegistration =
    canReg("registration:approve") && ["PENDING", "WAITLISTED"].includes(registration.status);
  const canRejectRegistration =
    canReg("registration:reject") &&
    ["PENDING", "APPROVED", "WAITLISTED"].includes(registration.status) &&
    // Verified payments are not refunded, so the server keeps those seats.
    paymentStatus !== "VERIFIED";
  const activeTicket = (registration.tickets ?? []).find((ticket) => ticket.status === "ACTIVE");
  const canReissueTicket = canReg("event:update");
  const canSendTicketEmail =
    canReg("event:update") || canReg("payment:verify") || canReg("registration:approve");
  const ticketBlocked = ticketBlockedReason(registration);
  const canReadCertificate = canReg("certificate:issue");
  const canListRegistrations =
    canReg("registration:read_dept") || canReg("registration:read_assigned");
  const backHref = isOwner
    ? "/dashboard"
    : canListRegistrations
      ? `/events/${registration.eventId}/registrations`
      : "/registrations";
  const certificate = certificateQuery.data;

  return (
    <>
      <PageHeader
        title={registration.user?.fullName ?? "Registration"}
        description={`${registration.event?.title ?? "Event"} · registered ${formatDate(registration.registeredAt)}`}
        meta={
          <>
            <StatusBadge status={registration.status} />
            <StatusBadge status={paymentStatus} />
          </>
        }
        actions={
          <>
            <Link className="btn secondary" href={backHref}>
              <Icon name="back" size={15} />
              {isOwner ? "Back to dashboard" : "All registrations"}
            </Link>
            {canApproveRegistration ? (
              <Button onClick={() => approve.mutate()} loading={approve.isPending}>
                <Icon name="approve" size={15} />
                Approve
              </Button>
            ) : null}
            {canRejectRegistration ? (
              <Button variant="danger" onClick={() => setRejecting(true)}>
                <Icon name="reject" size={15} />
                Reject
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
                <div className="t-card">Registration</div>
                <div className="sub">
                  Approval and payment are separate: only both together confirm a seat.
                </div>
              </div>
            </div>
            <div className="grid g-2">
              <div>
                <div className="kv">
                  <span className="k">Participant</span>
                  <span className="v">{registration.user?.fullName ?? registration.userId}</span>
                </div>
                <div className="kv">
                  <span className="k">Contact</span>
                  <span className="v">
                    {registration.user?.email ?? registration.user?.studentId ?? "—"}
                  </span>
                </div>
                <div className="kv">
                  <span className="k">Registered</span>
                  <span className="v">{formatDateTime(registration.registeredAt)}</span>
                </div>
              </div>
              <div>
                <div className="kv">
                  <span className="k">Status</span>
                  <span className="v">{formatEnum(registration.status)}</span>
                </div>
                <div className="kv">
                  <span className="k">Payment</span>
                  <span className="v">{formatEnum(paymentStatus)}</span>
                </div>
                <div className="kv">
                  <span className="k">Confirmed</span>
                  <span className="v">{formatDateTime(registration.confirmedAt)}</span>
                </div>
              </div>
            </div>
            {registration.status === "APPROVED" &&
            !["WAIVED", "VERIFIED"].includes(paymentStatus) ? (
              <div className="banner info mt12">
                <Icon name="info" size={15} />
                <span>
                  {["SUBMITTED", "UNDER_REVIEW"].includes(paymentStatus)
                    ? "Approved, but not confirmed. Payment is submitted and awaiting verification."
                    : ["REJECTED", "RESUBMISSION_REQUIRED"].includes(paymentStatus)
                      ? "Approved, but not confirmed. The payment submission needs attention."
                      : "Approved, but not confirmed. A verified payment is still required."}
                </span>
              </div>
            ) : null}
          </Card>

          {canSeeAnswers && registration.answers?.length ? (
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Answers</div>
                  <div className="sub">Submitted registration form values.</div>
                </div>
              </div>
              <div className="col g2">
                {registration.answers.map((answer) => (
                  <div className="kv" key={answer.formFieldId}>
                    <span className="k">{answer.formField?.label ?? "Field"}</span>
                    <span className="v">
                      {answer.value ?? (answer.valueJson ? JSON.stringify(answer.valueJson) : "—")}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          ) : null}

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Payment submissions</div>
                <div className="sub">Append-only; earlier evidence is never overwritten.</div>
              </div>
            </div>
            {paymentsQuery.isPending ? (
              <SkeletonText lines={2} />
            ) : paymentsQuery.error ? (
              <ErrorState error={paymentsQuery.error} onRetry={() => paymentsQuery.refetch()} />
            ) : paymentsQuery.data?.length ? (
              <div className="col g2">
                {paymentsQuery.data.map((payment) => (
                  <button
                    type="button"
                    className="row between panel"
                    key={payment.id}
                    style={{ width: "100%", textAlign: "left" }}
                    onClick={() => setSelectedPaymentId(payment.id)}
                  >
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="t-sm strong">{formatMoney(payment.amount)}</span>
                      <span className="t-cap muted" style={{ display: "block" }}>
                        {formatEnum(payment.method)} · {formatDate(payment.submittedAt)}
                      </span>
                      {payment.note ? (
                        <span
                          className="t-cap"
                          style={{
                            display: "block",
                            marginTop: 2,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                          title={payment.note}
                        >
                          {payment.note}
                        </span>
                      ) : null}
                      {payment.reviews?.[0]?.reason ? (
                        <span className="t-cap" style={{ display: "block", color: "var(--bad-ink)" }}>
                          {payment.reviews[0].reason}
                        </span>
                      ) : null}
                    </span>
                    <span className="row g6">
                      <StatusBadge status={payment.status} />
                      <Icon name="chevr" size={14} />
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="wallet"
                title="No payment submissions"
                description="Nothing has been submitted for this registration."
              />
            )}
          </Card>

          {canSubmitPayment ? (
            paymentConfigQuery.isPending ? (
              <Card>
                <SkeletonText lines={4} />
              </Card>
            ) : paymentConfigQuery.error ? (
              <Card>
                <ErrorState
                  error={paymentConfigQuery.error}
                  onRetry={() => paymentConfigQuery.refetch()}
                />
              </Card>
            ) : paymentConfigQuery.data?.isPaid ? (
              <PaymentSubmissionForm
                registration={registration}
                config={paymentConfigQuery.data}
              />
            ) : null
          ) : null}

        </div>

        <div className="col g16">
          {ticketBlocked && canSendTicketEmail && !isOwner ? (
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Ticket</div>
                  <div className="sub">Not ready yet.</div>
                </div>
              </div>
              <div className="col g8">
                <p className="t-cap muted">{ticketBlocked}</p>
                <div className="row g8 wrap">
                  <Button variant="secondary" size="s" disabled>
                    <Icon name="send" size={13} />
                    Send Ticket
                  </Button>
                </div>
              </div>
            </Card>
          ) : null}
          {registration.status === "CONFIRMED" ? (
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Ticket</div>
                  <div className="sub">Staff actions: reissue or email the participant&apos;s ticket.</div>
                </div>
              </div>
              <div className="col g8">
                <p className="t-cap muted">
                  The participant sees the same fixed QR code in the mobile app and the ticket
                  email. Staff with event access can reissue or email a ticket; check-in uses
                  the event attendance screen.
                </p>
                {activeTicket ? (
                  <div className="kv">
                    <span className="k">Active ticket</span>
                    <span className="v">issued {formatDate(activeTicket.issuedAt)}</span>
                  </div>
                ) : (
                  <EmptyState
                    icon="qr"
                    title="No active ticket"
                    description="The participant may already be checked in or hold a revoked ticket."
                  />
                )}
                {activeTicket && canReissueTicket ? (
                  <div className="row g8 wrap">
                    <Button
                      variant="secondary"
                      size="s"
                      onClick={() => reissue.mutate(activeTicket.id)}
                      loading={reissue.isPending}
                    >
                      <Icon name="ticket" size={13} />
                      Reissue ticket
                    </Button>
                  </div>
                ) : null}
                {reissued ? (
                  <div className="col g8 ticket-print" style={{ alignItems: "center" }}>
                    <div style={{ background: "#fff", padding: 12, borderRadius: 12 }}>
                      <QRCodeSVG value={reissued.qrPayload ?? ""} size={168} />
                    </div>
                    <p className="t-cap muted center">
                      New ticket issued {formatDate(reissued.issuedAt)} — hand this QR to the
                      participant.
                    </p>
                  </div>
                ) : null}
                <div className="banner info">
                  <Icon name="mail" size={15} />
                  <span>
                    Ticket email goes to{" "}
                    <strong>{registration.user?.email ?? "the participant"}</strong>.
                  </span>
                </div>
                {canSendTicketEmail ? (
                  <div className="row g8 wrap">
                    <Button
                      variant="secondary"
                      size="s"
                      onClick={() => sendEmail.mutate()}
                      loading={sendEmail.isPending}
                    >
                      <Icon name="send" size={13} />
                      Send Ticket
                    </Button>
                    <Button
                      variant="ghost"
                      size="s"
                      onClick={() => previewEmail.mutate()}
                      loading={previewEmail.isPending}
                    >
                      <Icon name="eye" size={13} />
                      Preview email
                    </Button>
                  </div>
                ) : null}
              </div>
            </Card>
          ) : null}

          {canReadCertificate && registration.status === "CONFIRMED" ? (
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Certificate</div>
                  <div className="sub">Issued by the university. The PDF is authoritative.</div>
                </div>
              </div>
              {certificateQuery.isPending ? (
                <SkeletonText lines={3} />
              ) : certificateQuery.error ? (
                certificateQuery.error.status === 403 || certificateQuery.error.status === 404 ? (
                  <EmptyState
                    icon="certificate"
                    title="No certificate yet"
                    description="A certificate appears here once it has been issued for this registration."
                  />
                ) : (
                  <ErrorState
                    error={certificateQuery.error}
                    onRetry={() => certificateQuery.refetch()}
                  />
                )
              ) : certificate ? (
                <div className="col g8">
                  <div className="row between g8">
                    <StatusBadge status={certificate.status} />
                    <span className="t-cap muted">{formatDate(certificate.issuedAt)}</span>
                  </div>
                  {certificate.certificateNumber ? (
                    <div className="kv">
                      <span className="k">Reference</span>
                      <span className="v mono">{certificate.certificateNumber}</span>
                    </div>
                  ) : null}
                  <div className="row g8 wrap">
                    <Button
                      variant="secondary"
                      size="s"
                      loading={downloadCertificateFile.isPending}
                      onClick={() => downloadCertificateFile.mutate(certificate.id)}
                    >
                      <Icon name="download" size={13} />
                      Download PDF
                    </Button>
                    {certificate.verificationCode ? (
                      <a
                        className="btn ghost s"
                        href={`/certifications/verify/${certificate.verificationCode}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <Icon name="shield" size={13} />
                        Verify
                      </a>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </Card>
          ) : null}

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Status history</div>
                <div className="sub">Chronological record of this registration.</div>
              </div>
            </div>
            {historyQuery.isPending ? (
              <SkeletonText lines={3} />
            ) : historyQuery.error ? (
              <ErrorState error={historyQuery.error} onRetry={() => historyQuery.refetch()} />
            ) : historyQuery.data?.items?.length ? (
              <div className="tl">
                {historyQuery.data.items.map((entry) => (
                  <div className="tl-i ok" key={entry.id}>
                    <div className="row between g8">
                      <span className="t-sm strong">{formatEnum(entry.toStatus)}</span>
                      <span className="t-cap muted">{formatDate(entry.createdAt)}</span>
                    </div>
                    {entry.reason ? <div className="t-cap muted">{entry.reason}</div> : null}
                    {entry.actor?.fullName ? (
                      <div className="t-cap muted2">by {entry.actor.fullName}</div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="t-cap muted">No history entries.</p>
            )}
          </Card>
        </div>
      </div>

      <Dialog
        open={rejecting}
        onClose={() => setRejecting(false)}
        title="Reject registration"
        description="The participant sees this reason. Rejection frees the capacity slot."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(false)} disabled={reject.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={reject.isPending}
              disabled={reason.trim().length < 3}
              onClick={() => reject.mutate()}
            >
              Reject registration
            </Button>
          </>
        }
      >
        <Field label="Reason" htmlFor="registration-reject-reason" required hint="3–500 characters.">
          <Textarea
            id="registration-reject-reason"
            rows={4}
            value={reason}
            onChange={(changeEvent) => setReason(changeEvent.target.value)}
            autoFocus
          />
        </Field>
      </Dialog>

      {selectedPaymentId ? (
        <PaymentReviewDialog
          key={selectedPaymentId}
          submissionId={selectedPaymentId}
          open
          onClose={() => setSelectedPaymentId(null)}
        />
      ) : null}
    </>
  );
}

