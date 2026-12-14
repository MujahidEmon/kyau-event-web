"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { PageHeader } from "@/components/layout/page-header";
import { RefundPanel } from "@/components/payments/refund-panel";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { getTicket, reissueTicket } from "@/lib/api/attendance";
import { downloadCertificate, getRegistrationCertificate } from "@/lib/api/certificates";
import { listRegistrationPayments } from "@/lib/api/payments";
import {
  approveRegistration,
  cancelRegistration,
  getRegistration,
  getRegistrationHistory,
  rejectRegistration,
  waitlistRegistration,
} from "@/lib/api/registrations";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { saveBlob } from "@/lib/download";
import { describeError } from "@/lib/errors";
import { formatDate, formatDateTime, formatEnum, formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

export default function RegistrationDetailPage() {
  const params = useParams();
  const id = params?.id;
  const { me } = useAuth();
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [showTicket, setShowTicket] = useState(false);

  const registrationQuery = useAuthedQuery({
    queryKey: queryKeys.registration(id),
    queryFn: () => getRegistration(id),
    enabled: Boolean(id),
  });
  const registration = registrationQuery.data;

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

  const canReadCertificate = can("certificate:read_self") || can("certificate:issue");
  const certificateQuery = useAuthedQuery({
    queryKey: queryKeys.registrationCertificate(id),
    queryFn: () => getRegistrationCertificate(id),
    enabled:
      Boolean(registration) && registration.status === "CONFIRMED" && canReadCertificate,
    retry: false,
  });

  const downloadCertificateFile = useMutation({
    mutationFn: (certificateId) => downloadCertificate(certificateId),
    onSuccess: (blob) => saveBlob(blob, `certificate-${id.slice(0, 8)}.pdf`),
    onError: (mutationError) =>
      toast.error("Download failed", describeError(mutationError)),
  });

  const ticketQuery = useAuthedQuery({
    queryKey: queryKeys.ticket(id),
    queryFn: () => getTicket(id),
    enabled: Boolean(registration) && showTicket && registration?.status === "CONFIRMED",
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
  });

  const reissue = useMutation({
    mutationFn: () => reissueTicket(ticketQuery.data?.ticketId),
    onSuccess: () => {
      ticketQuery.refetch();
      toast.ok("Ticket reissued", "The previous QR no longer checks in.");
    },
    onError: (error) => toast.error("Reissue failed", describeError(error)),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["registration", id] });
    if (registration?.eventId) {
      queryClient.invalidateQueries({ queryKey: ["registrations", registration.eventId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.event(registration.eventId) });
    }
    queryClient.invalidateQueries({ queryKey: ["registrations", "me"] });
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

  const waitlist = useMutation({
    mutationFn: () => waitlistRegistration(id),
    onSuccess: () => {
      toast.ok("Moved to the waiting list");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not waitlist", describeError(mutationError)),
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

  const cancel = useMutation({
    mutationFn: () => cancelRegistration(id, cancelReason.trim() || undefined),
    onSuccess: () => {
      toast.ok("Registration cancelled");
      setCancelling(false);
      setCancelReason("");
      refresh();
    },
    onError: (mutationError) => toast.error("Could not cancel", describeError(mutationError)),
  });

  if (registrationQuery.isPending) {
    return (
      <div className="card">
        <SkeletonText lines={6} />
      </div>
    );
  }

  if (registrationQuery.error) {
    return (
      <div className="card">
        <ErrorState error={registrationQuery.error} onRetry={() => registrationQuery.refetch()} />
      </div>
    );
  }

  const isOwner = registration.userId === me?.id;
  const canSeeAnswers = isOwner || can("registration:read_participant_data");
  const canReview = ["PENDING", "APPROVED", "WAITLISTED", "CONFIRMED"].includes(registration.status);
  const paymentStatus = registration.paymentStatus;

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
            <Link className="btn secondary" href={`/registrations`}>
              <Icon name="back" size={15} />
              All registrations
            </Link>
            {can("registration:approve") && ["PENDING", "WAITLISTED"].includes(registration.status) ? (
              <Button onClick={() => approve.mutate()} loading={approve.isPending}>
                <Icon name="approve" size={15} />
                {registration.status === "WAITLISTED" ? "Promote & approve" : "Approve"}
              </Button>
            ) : null}
            {can("registration:waitlist") && ["PENDING", "APPROVED"].includes(registration.status) ? (
              <Button variant="secondary" onClick={() => waitlist.mutate()} loading={waitlist.isPending}>
                Waitlist
              </Button>
            ) : null}
            {can("registration:reject") && canReview ? (
              <Button variant="danger" onClick={() => setRejecting(true)}>
                <Icon name="reject" size={15} />
                Reject
              </Button>
            ) : null}
            {isOwner &&
            can("registration:cancel_self") &&
            ["PENDING", "APPROVED", "CONFIRMED"].includes(registration.status) ? (
              <Button variant="ghost" onClick={() => setCancelling(true)}>
                Cancel my registration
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
            {registration.status === "APPROVED" && paymentStatus !== "WAIVED" ? (
              <div className="banner info mt12">
                <Icon name="info" size={15} />
                <span>
                  Approved, but not confirmed. A verified payment is still required.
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
            ) : paymentsQuery.data?.length ? (
              <div className="col g2">
                {paymentsQuery.data.map((payment) => (
                  <Link
                    className="row between panel"
                    key={payment.id}
                    href={`/payment-submissions/${payment.id}`}
                  >
                    <span>
                      <span className="t-sm strong">{formatMoney(payment.amount)}</span>
                      <span className="t-cap muted" style={{ display: "block" }}>
                        {formatEnum(payment.method)} · {formatDate(payment.submittedAt)}
                      </span>
                    </span>
                    <StatusBadge status={payment.status} />
                  </Link>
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
        </div>

        <div className="col g16">
          {registration.status === "CONFIRMED" ? (
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Ticket</div>
                  <div className="sub">Each fetch rotates the token.</div>
                </div>
              </div>
              {!isOwner ? (
                <EmptyState
                  icon="qr"
                  title="Ticket is private"
                  description="Only the participant can open their ticket. Staff use the event's attendance screen to check participants in."
                />
              ) : showTicket ? (
                ticketQuery.isPending ? (
                  <SkeletonText lines={4} />
                ) : ticketQuery.error ? (
                  ticketQuery.error.status === 403 || ticketQuery.error.status === 404 ? (
                    <EmptyState
                      icon="qr"
                      title="No active ticket"
                      description="A ticket is issued only once the registration is confirmed."
                    />
                  ) : (
                    <ErrorState error={ticketQuery.error} onRetry={() => ticketQuery.refetch()} />
                  )
                ) : (
                  <div className="col g10 ticket-print" style={{ alignItems: "center" }}>
                    <div style={{ background: "#fff", padding: 12, borderRadius: 12 }}>
                      <QRCodeSVG value={ticketQuery.data?.qrPayload ?? ""} size={168} />
                    </div>
                    <p className="t-cap muted center">
                      {formatEnum(ticketQuery.data?.status)} · issued{" "}
                      {formatDate(ticketQuery.data?.issuedAt)}
                    </p>
                    <div className="row g8">
                      <Button
                        variant="secondary"
                        size="s"
                        onClick={() => ticketQuery.refetch()}
                        loading={ticketQuery.isFetching}
                      >
                        <Icon name="refresh" size={13} />
                        Rotate token
                      </Button>
                      <Button variant="secondary" size="s" onClick={() => window.print()}>
                        <Icon name="download" size={13} />
                        Print
                      </Button>
                      {can("event:update") && ticketQuery.data?.ticketId ? (
                        <Button
                          variant="ghost"
                          size="s"
                          onClick={() => reissue.mutate()}
                          loading={reissue.isPending}
                        >
                          <Icon name="ticket" size={13} />
                          Reissue
                        </Button>
                      ) : null}
                    </div>
                  </div>
                )
              ) : (
                <Button variant="secondary" onClick={() => setShowTicket(true)}>
                  <Icon name="qr" size={15} />
                  Show ticket
                </Button>
              )}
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
              ) : certificateQuery.data ? (
                <div className="col g8">
                  <div className="row between g8">
                    <StatusBadge status={certificateQuery.data.status} />
                    <span className="t-cap muted">
                      {formatDate(certificateQuery.data.issuedAt)}
                    </span>
                  </div>
                  {certificateQuery.data.serial ?? certificateQuery.data.verifyCode ? (
                    <div className="kv">
                      <span className="k">Reference</span>
                      <span className="v mono">
                        {certificateQuery.data.serial ?? certificateQuery.data.verifyCode}
                      </span>
                    </div>
                  ) : null}
                  <div className="row g8 wrap">
                    <Button
                      variant="secondary"
                      size="s"
                      loading={downloadCertificateFile.isPending}
                      onClick={() => downloadCertificateFile.mutate(certificateQuery.data.id)}
                    >
                      <Icon name="download" size={13} />
                      Download PDF
                    </Button>
                    {certificateQuery.data.verifyCode ? (
                      <a
                        className="btn ghost s"
                        href={`/certifications/verify/${certificateQuery.data.verifyCode}`}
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

          <RefundPanel registrationId={id} />

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Status history</div>
                <div className="sub">Chronological record of this registration.</div>
              </div>
            </div>
            {historyQuery.isPending ? (
              <SkeletonText lines={3} />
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

      <Dialog
        open={cancelling}
        onClose={() => setCancelling(false)}
        title="Cancel this registration?"
        description="Cancellation is final for this seat. The reason is optional and is recorded in the history."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setCancelling(false)}
              disabled={cancel.isPending}
            >
              Keep registration
            </Button>
            <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>
              Cancel registration
            </Button>
          </>
        }
      >
        <Field label="Reason (optional)" htmlFor="registration-cancel-reason">
          <Textarea
            id="registration-cancel-reason"
            rows={3}
            value={cancelReason}
            onChange={(changeEvent) => setCancelReason(changeEvent.target.value)}
          />
        </Field>
      </Dialog>
    </>
  );
}
