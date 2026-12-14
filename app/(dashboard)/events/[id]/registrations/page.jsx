"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Field, Textarea } from "@/components/ui/field";
import { Select } from "@/components/ui/select";
import { Icon } from "@/components/ui/icons";
import { SearchInput, Segmented, Toolbar } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { getEvent } from "@/lib/api/events";
import {
  approveRegistration,
  downloadParticipantsCsv,
  listEventRegistrations,
  rejectRegistration,
  waitlistRegistration,
} from "@/lib/api/registrations";
import { usePermissions } from "@/lib/auth-context";
import { saveBlob } from "@/lib/download";
import { describeError } from "@/lib/errors";
import { formatDate, formatEnum } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;
const STATUSES = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "WAITLISTED", label: "Waitlisted" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "WITHDRAWN", label: "Withdrawn" },
];
const PAYMENT_STATUSES = [
  "UNPAID",
  "SUBMITTED",
  "UNDER_REVIEW",
  "VERIFIED",
  "REJECTED",
  "RESUBMISSION_REQUIRED",
  "WAIVED",
  "REFUNDED",
];

export default function EventRegistrationsPage() {
  const params = useParams();
  const eventId = params?.id;
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("");
  const [rejecting, setRejecting] = useState(null);
  const [reason, setReason] = useState("");

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });

  const filters = { page, limit: PAGE_SIZE, q: debouncedSearch, status, paymentStatus };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.registrations(eventId, filters),
    queryFn: () => listEventRegistrations(eventId, filters),
    enabled: Boolean(eventId),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["registrations", eventId] });
    queryClient.invalidateQueries({ queryKey: ["event", eventId] });
    queryClient.invalidateQueries({ queryKey: ["events"] });
  };

  const approve = useMutation({
    mutationFn: (id) => approveRegistration(id),
    onSuccess: () => {
      toast.ok("Registration approved", "Confirmation only follows a verified payment.");
      invalidate();
    },
    onError: (mutationError) => toast.error("Could not approve", describeError(mutationError)),
  });

  const waitlist = useMutation({
    mutationFn: (id) => waitlistRegistration(id),
    onSuccess: () => {
      toast.ok("Moved to the waiting list");
      invalidate();
    },
    onError: (mutationError) => toast.error("Could not waitlist", describeError(mutationError)),
  });

  const reject = useMutation({
    mutationFn: () => rejectRegistration(rejecting.id, reason.trim()),
    onSuccess: () => {
      toast.ok("Registration rejected", "The slot is released.");
      setRejecting(null);
      setReason("");
      invalidate();
    },
    onError: (mutationError) => toast.error("Could not reject", describeError(mutationError)),
  });

  const exportCsv = useMutation({
    mutationFn: () => downloadParticipantsCsv(eventId, { status }),
    onSuccess: ({ blob, truncated }) => {
      saveBlob(blob, `participants-${eventId.slice(0, 8)}.csv`);
      toast.ok("Export downloaded", truncated ? "The export was truncated at 10 000 rows." : "");
    },
    onError: (mutationError) => toast.error("Export failed", describeError(mutationError)),
  });

  const columns = [
    {
      key: "participant",
      label: "Participant",
      render: (row) => (
        <div>
          <div className="t-sm strong">{row.user?.fullName ?? "Participant"}</div>
          <div className="sub">{row.user?.email ?? row.user?.studentId ?? row.userId}</div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "paymentStatus",
      label: "Payment",
      render: (row) => <StatusBadge status={row.paymentStatus} />,
    },
    {
      key: "registeredAt",
      label: "Registered",
      className: "nowrap",
      render: (row) => <span className="t-cap muted">{formatDate(row.registeredAt)}</span>,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) => (
        <div className="rowact">
          <Link className="btn ghost s" href={`/registrations/${row.id}`}>
            Open
          </Link>
          {can("registration:approve") && ["PENDING", "WAITLISTED"].includes(row.status) ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => approve.mutate(row.id)}
              loading={approve.isPending}
            >
              {row.status === "WAITLISTED" ? "Promote & approve" : "Approve"}
            </Button>
          ) : null}
          {can("registration:waitlist") && ["PENDING", "APPROVED"].includes(row.status) ? (
            <Button variant="ghost" size="sm" onClick={() => waitlist.mutate(row.id)}>
              Waitlist
            </Button>
          ) : null}
          {can("registration:reject") &&
          ["PENDING", "APPROVED", "WAITLISTED", "CONFIRMED"].includes(row.status) ? (
            <Button variant="ghost" size="sm" onClick={() => setRejecting(row)}>
              Reject
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={eventQuery.data ? `Registrations · ${eventQuery.data.title}` : "Registrations"}
        description="Approving a paid registration does not confirm it until the payment is verified."
        actions={
          can("report:export") ? (
            <Button
              variant="secondary"
              onClick={() => exportCsv.mutate()}
              loading={exportCsv.isPending}
            >
              <Icon name="download" size={15} />
              Export CSV
            </Button>
          ) : null
        }
      />

      {eventId ? <EventTabs eventId={eventId} /> : null}

      <Card className="flush">
        <div style={{ padding: "14px 16px 12px" }}>
          <Toolbar>
            <div className="row g10 wrap">
              <SearchInput
                value={search}
                onChange={(value) => {
                  setSearch(value);
                  setPage(1);
                }}
                placeholder="Search participants"
              />
              <Segmented
                value={status}
                onChange={(value) => {
                  setStatus(value);
                  setPage(1);
                }}
                options={STATUSES}
              />
              <Select
                aria-label="Filter by payment status"
                style={{ width: 180 }}
                value={paymentStatus}
                onChange={(changeEvent) => {
                  setPaymentStatus(changeEvent.target.value);
                  setPage(1);
                }}
              >
                <option value="">Any payment status</option>
                {PAYMENT_STATUSES.map((value) => (
                  <option key={value} value={value}>
                    {formatEnum(value)}
                  </option>
                ))}
              </Select>
            </div>
            <Button variant="ghost" size="s" onClick={() => refetch()}>
              Refresh
            </Button>
          </Toolbar>
        </div>

        {error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={data?.items}
            loading={isPending}
            meta={data?.meta}
            onPageChange={setPage}
            empty={
              <EmptyState
                icon="registrations"
                title="No registrations"
                description={
                  debouncedSearch || status || paymentStatus
                    ? "No registration matches the current filters."
                    : "Registrations will appear here once the event is published and open."
                }
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={Boolean(rejecting)}
        onClose={() => setRejecting(null)}
        title="Reject registration"
        description="Rejecting frees the capacity slot. The reason is shown to the participant."
        footer={
          <>
            <Button variant="secondary" onClick={() => setRejecting(null)} disabled={reject.isPending}>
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
        <div className="panel">
          <div className="t-sm strong">{rejecting?.user?.fullName}</div>
          <div className="t-cap muted">
            {rejecting?.user?.email ?? rejecting?.user?.studentId} ·{" "}
            {formatEnum(rejecting?.status)}
          </div>
        </div>
        <Field label="Reason" htmlFor="reject-reason" required hint="3–500 characters.">
          <Textarea
            id="reject-reason"
            rows={4}
            value={reason}
            onChange={(changeEvent) => setReason(changeEvent.target.value)}
            autoFocus
          />
        </Field>
      </Dialog>
    </>
  );
}
