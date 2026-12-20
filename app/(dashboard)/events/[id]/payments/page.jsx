"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { PaymentReviewDialog } from "@/components/payments/payment-review-dialog";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { Segmented, Toolbar } from "@/components/ui/segmented";
import { AccessDenied, EmptyState, ErrorState } from "@/components/ui/state";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  deleteMethodAccount,
  getPaymentConfig,
  listEventSubmissions,
  putPaymentConfig,
  upsertMethodAccount,
} from "@/lib/api/payments";
import { getEvent } from "@/lib/api/events";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDate, formatEnum, formatMoney, fromDateTimeInput, toDateTimeInput } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;
const METHODS = ["BKASH", "NAGAD", "ROCKET", "OTHER_MFS", "BANK"];
const STATUSES = [
  { value: "", label: "All" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "VERIFIED", label: "Verified" },
  { value: "REJECTED", label: "Rejected" },
  { value: "RESUBMISSION_REQUIRED", label: "Resubmission" },
];

export default function EventPaymentsPage() {
  const params = useParams();
  const eventId = params?.id;
  const { me } = useAuth();
  const { canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [reviewId, setReviewId] = useState(null);

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });
  const departmentId = eventQuery.data?.departmentId ?? me?.department?.id;
  const canConfigure = canForEvent("payment:configure", eventId, departmentId);
  const canReadSubmissions = canForEvent("payment:read_assigned", eventId, departmentId);
  const canView = canConfigure || canReadSubmissions;

  const configQuery = useAuthedQuery({
    queryKey: queryKeys.paymentConfig(eventId),
    queryFn: () => getPaymentConfig(eventId),
    enabled: Boolean(eventId) && canView,
    retry: false,
  });
  const config = configQuery.data;

  const filters = { page, limit: PAGE_SIZE, status, method };
  const submissions = useAuthedQuery({
    queryKey: queryKeys.submissions(eventId, filters),
    queryFn: () => listEventSubmissions(eventId, filters),
    enabled: Boolean(eventId) && canReadSubmissions,
    placeholderData: keepPreviousData,
  });

  const refreshConfig = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.paymentConfig(eventId) });
    queryClient.invalidateQueries({ queryKey: ["registrations", eventId] });
    queryClient.invalidateQueries({ queryKey: ["registrations"] });
    queryClient.invalidateQueries({ queryKey: ["event", eventId] });
    queryClient.invalidateQueries({ queryKey: ["events"] });
    queryClient.invalidateQueries({ queryKey: ["payments"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const columns = [
    {
      key: "participant",
      label: "Participant",
      render: (row) => (
        <div>
          <div className="t-sm strong">
            {row.registration?.user?.fullName ?? row.registrationId?.slice(0, 8)}
          </div>
          <div className="sub">{row.registration?.user?.email ?? "—"}</div>
        </div>
      ),
    },
    {
      key: "amount",
      label: "Amount",
      className: "num",
      render: (row) => <span className="tnum">{formatMoney(row.amount)}</span>,
    },
    { key: "method", label: "Method", render: (row) => formatEnum(row.method) },
    {
      key: "note",
      label: "Payment note / TXID",
      render: (row) => {
        const text = row.note || row.referenceRaw || row.referenceNormalized || "—";
        return (
          <span
            className="t-cap"
            style={{
              display: "block",
              maxWidth: 220,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={text}
          >
            {text}
          </span>
        );
      },
    },
    { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
    {
      key: "submittedAt",
      label: "Submitted",
      className: "nowrap",
      render: (row) => <span className="t-cap muted">{formatDate(row.submittedAt)}</span>,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) => (
        <Button variant="secondary" size="sm" onClick={() => setReviewId(row.id)}>
          Review
        </Button>
      ),
    },
  ];

  if (!canView) {
    return (
      <div className="card">
        <AccessDenied
          title="Payments are not available to you"
          description="Payment tools need payment:configure or payment:read_assigned on this event."
        />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={eventQuery.data ? `Payments · ${eventQuery.data.title}` : "Payments"}
        description="Manual MFS/bank payments. A human verifier approves each submitted reference."
        actions={
          <Link className="btn secondary" href="/dashboard">
            <Icon name="overview" size={15} />
            Dashboard
          </Link>
        }
      />

      {eventId ? <EventTabs eventId={eventId} /> : null}

      <div className="split">
        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Payment configuration</div>
                <div className="sub">
                  Paid events require a fee; free events waive payment for every registration.
                </div>
              </div>
            </div>
            {configQuery.isPending ? (
              <SkeletonText lines={4} />
            ) : configQuery.error && configQuery.error.status !== 404 ? (
              <ErrorState error={configQuery.error} onRetry={() => configQuery.refetch()} />
            ) : (
              <ConfigForm
                key={config?.id ?? "new"}
                eventId={eventId}
                config={config}
                canEdit={canConfigure}
                onSaved={refreshConfig}
                onError={(message) => toast.error("Could not save", message)}
                onSavedToast={() => toast.ok("Payment configuration saved")}
              />
            )}
          </Card>

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Method accounts</div>
                <div className="sub">Receiver numbers/accounts shown to participants.</div>
              </div>
            </div>
            {config?.methods?.length ? (
              <div className="col g2">
                {config.methods.map((account) => (
                  <div className="row between panel" key={account.id}>
                    <div>
                      <div className="t-sm strong">
                        {formatEnum(account.method)} · {account.receiverAccount}
                      </div>
                      <div className="t-cap muted">
                        {formatEnum(account.accountType ?? "PERSONAL")}
                        {account.isEnabled === false ? " · disabled" : ""}
                      </div>
                    </div>
                    {canConfigure ? (
                      <Button
                        variant="ghost"
                        size="s"
                        disabled={!config?.id}
                        onClick={() =>
                          deleteMethodAccount(config.id, account.id)
                            .then(() => {
                              toast.ok("Method account removed");
                              refreshConfig();
                            })
                            .catch((mutationError) =>
                              toast.error("Could not remove", describeError(mutationError)),
                            )
                        }
                      >
                        Remove
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <p className="t-cap muted">No method accounts configured.</p>
            )}

            {canConfigure && config ? (
              <MethodAccountForm
                eventId={eventId}
                currency={config.currency}
                onSaved={() => {
                  toast.ok("Method account saved");
                  refreshConfig();
                }}
                onError={(message) => toast.error("Could not save", message)}
              />
            ) : null}
          </Card>
        </div>

        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Submissions</div>
                <div className="sub">Newest first. Assigned verifiers only.</div>
              </div>
            </div>
            {!canReadSubmissions ? (
              <EmptyState
                icon="shield"
                title="Submissions need an assigned verifier"
                description="Reviewing payment submissions requires a PAYMENT_VERIFIER event assignment. Assign one from the event's Staff assignments card, then return here to review submissions."
              />
            ) : submissions.error ? (
              <ErrorState error={submissions.error} onRetry={() => submissions.refetch()} />
            ) : (
              <>
                <Toolbar>
                  <Segmented
                    value={status}
                    onChange={(value) => {
                      setStatus(value);
                      setPage(1);
                    }}
                    options={STATUSES}
                  />
                  <Select
                    aria-label="Filter by method"
                    style={{ width: 160 }}
                    value={method}
                    onChange={(changeEvent) => {
                      setMethod(changeEvent.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="">Any method</option>
                    {METHODS.map((value) => (
                      <option key={value} value={value}>
                        {formatEnum(value)}
                      </option>
                    ))}
                  </Select>
                </Toolbar>
                <DataTable
                  columns={columns}
                  rows={submissions.data?.items}
                  loading={submissions.isPending}
                  meta={submissions.data?.meta}
                  onPageChange={setPage}
                  empty={
                    <EmptyState
                      icon="wallet"
                      title="No submissions"
                      description="Nothing matches the current filters."
                    />
                  }
                />
              </>
            )}
          </Card>
        </div>
      </div>

      {reviewId ? (
        <PaymentReviewDialog
          key={reviewId}
          submissionId={reviewId}
          open
          onClose={() => setReviewId(null)}
        />
      ) : null}
    </>
  );
}

function ConfigForm({ eventId, config, canEdit, onSaved, onError, onSavedToast }) {
  const [form, setForm] = useState({
    isPaid: config?.isPaid ?? false,
    feeAmount: config?.feeAmount ?? "0",
    paymentDeadline: toDateTimeInput(config?.paymentDeadline),
    proofRequired: config?.proofRequired ?? true,
    instructions: config?.instructions ?? "",
  });

  const save = useMutation({
    mutationFn: () =>
      putPaymentConfig(eventId, {
        isPaid: form.isPaid,
        feeAmount: Number(form.feeAmount || 0),
        currency: "BDT",
        ...(form.paymentDeadline
          ? { paymentDeadline: fromDateTimeInput(form.paymentDeadline) }
          : {}),
        proofRequired: form.proofRequired,
        ...(form.instructions.trim() ? { instructions: form.instructions.trim() } : {}),
      }),
    onSuccess: () => {
      onSavedToast();
      onSaved();
    },
    onError: (mutationError) => onError(describeError(mutationError)),
  });

  return (
    <div className="col g12">
      {config ? null : (
        <div className="banner info">
          <Icon name="info" size={15} />
          <span>No configuration yet. Saving creates it.</span>
        </div>
      )}
      <div className="grid g-2">
        <Field label="Event is paid" htmlFor="config-paid">
          <Switch
            id="config-paid"
            label={form.isPaid ? "Paid event" : "Free event"}
            description="Free events waive payment for every registration."
            checked={form.isPaid}
            disabled={!canEdit}
            onChange={(changeEvent) => {
              const isPaid = changeEvent.target.checked;
              setForm((current) => ({
                ...current,
                isPaid,
                feeAmount: isPaid ? current.feeAmount : "0",
              }));
            }}
          />
        </Field>
        <Field label="Proof required" htmlFor="config-proof">
          <Switch
            id="config-proof"
            label={form.proofRequired ? "Proof required" : "Proof optional"}
            description="Participants upload a screenshot or PDF."
            checked={form.proofRequired}
            disabled={!canEdit}
            onChange={(changeEvent) =>
              setForm((current) => ({ ...current, proofRequired: changeEvent.target.checked }))
            }
          />
        </Field>
      </div>
      <div className="grid g-2">
        <Field label="Fee (BDT)" htmlFor="config-fee">
          <Input
            id="config-fee"
            type="number"
            min={0}
            value={form.feeAmount}
            disabled={!canEdit || !form.isPaid}
            onChange={(changeEvent) =>
              setForm((current) => ({ ...current, feeAmount: changeEvent.target.value }))
            }
          />
        </Field>
        <Field label="Payment deadline" htmlFor="config-deadline">
          <Input
            id="config-deadline"
            type="datetime-local"
            value={form.paymentDeadline}
            disabled={!canEdit}
            onChange={(changeEvent) =>
              setForm((current) => ({ ...current, paymentDeadline: changeEvent.target.value }))
            }
          />
        </Field>
      </div>
      <Field label="Instructions" htmlFor="config-instructions">
        <Textarea
          id="config-instructions"
          rows={3}
          value={form.instructions}
          disabled={!canEdit}
          onChange={(changeEvent) =>
            setForm((current) => ({ ...current, instructions: changeEvent.target.value }))
          }
        />
      </Field>
      {canEdit ? (
        <div className="row">
          <Button size="s" variant="secondary" loading={save.isPending} onClick={() => save.mutate()}>
            Save configuration
          </Button>
        </div>
      ) : null}
    </div>
  );
}

function MethodAccountForm({ eventId, currency, onSaved, onError }) {
  const [form, setForm] = useState({
    method: "BKASH",
    receiverAccount: "",
    accountType: "PERSONAL",
    instructions: "",
  });

  const save = useMutation({
    mutationFn: () =>
      upsertMethodAccount(eventId, {
        method: form.method,
        receiverAccount: form.receiverAccount.trim(),
        accountType: form.accountType,
        isEnabled: true,
        ...(form.instructions.trim() ? { instructions: form.instructions.trim() } : {}),
      }),
    onSuccess: () => {
      setForm({ method: "BKASH", receiverAccount: "", accountType: "PERSONAL", instructions: "" });
      onSaved();
    },
    onError: (mutationError) => onError(describeError(mutationError)),
  });

  return (
    <div className="col g8 mt16">
      <div className="t-sm strong">Add or update a method ({currency})</div>
      <div className="grid g-3">
        <Field label="Method" htmlFor="account-method">
          <Select
            id="account-method"
            value={form.method}
            onChange={(changeEvent) =>
              setForm((current) => ({ ...current, method: changeEvent.target.value }))
            }
          >
            {METHODS.map((value) => (
              <option key={value} value={value}>
                {formatEnum(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Receiver account" htmlFor="account-receiver">
          <Input
            id="account-receiver"
            value={form.receiverAccount}
            onChange={(changeEvent) =>
              setForm((current) => ({ ...current, receiverAccount: changeEvent.target.value }))
            }
            placeholder="018XXXXXXXX"
          />
        </Field>
        <Field label="Account type" htmlFor="account-type">
          <Select
            id="account-type"
            value={form.accountType}
            onChange={(changeEvent) =>
              setForm((current) => ({ ...current, accountType: changeEvent.target.value }))
            }
          >
            <option value="PERSONAL">Personal</option>
            <option value="AGENT">Agent</option>
            <option value="MERCHANT">Merchant</option>
            <option value="BANK_ACCOUNT">Bank account</option>
          </Select>
        </Field>
      </div>
      <div className="row">
        <Button
          size="s"
          variant="secondary"
          loading={save.isPending}
          disabled={!form.receiverAccount.trim()}
          onClick={() => save.mutate()}
        >
          <Icon name="plus" size={13} />
          Save method account
        </Button>
      </div>
    </div>
  );
}
