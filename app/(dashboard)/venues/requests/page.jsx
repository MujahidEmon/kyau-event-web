"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Field, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { Segmented, Toolbar } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  approveAllocation,
  cancelAllocation,
  listAllocations,
  rejectAllocation,
} from "@/lib/api/venues";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDateTime, formatEnum } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;
const STATUSES = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
];

export default function VenueRequestsPage() {
  return (
    <PermissionGate
      any={["venue:approve", "venue:read_allocations"]}
      title="Room requests are not available to you"
      description="Approving rooms needs venue:approve; reviewing allocations needs venue:read_allocations."
    >
      <VenueRequestsContent />
    </PermissionGate>
  );
}

function VenueRequestsContent() {
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("PENDING");
  const [action, setAction] = useState(null);
  const [note, setNote] = useState("");

  const filters = { page, limit: PAGE_SIZE, status };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.allocations(filters),
    queryFn: () => listAllocations(filters),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["allocations"] });
    queryClient.invalidateQueries({ queryKey: ["events"] });
    queryClient.invalidateQueries({ queryKey: ["venues"] });
  };

  const submit = useMutation({
    mutationFn: () => {
      const trimmed = note.trim();
      if (action.type === "approve") return approveAllocation(action.allocation.id, trimmed || undefined);
      if (action.type === "reject") return rejectAllocation(action.allocation.id, trimmed);
      return cancelAllocation(action.allocation.id, trimmed || undefined);
    },
    onSuccess: () => {
      const labels = { approve: "Request approved", reject: "Request rejected", cancel: "Request cancelled" };
      toast.ok(labels[action.type]);
      setAction(null);
      setNote("");
      invalidate();
    },
    onError: (mutationError) => toast.error("Could not update request", describeError(mutationError)),
  });

  const columns = [
    {
      key: "venue",
      label: "Room",
      render: (row) => (
        <div>
          <div className="t-sm strong">{row.venue?.name ?? "Venue"}</div>
          <div className="sub">{row.venue?.location ?? "—"}</div>
        </div>
      ),
    },
    {
      key: "event",
      label: "Event",
      render: (row) => (
        <div>
          <div className="t-sm">{row.event?.title ?? "—"}</div>
          <div className="sub">{row.purpose ?? ""}</div>
        </div>
      ),
    },
    {
      key: "window",
      label: "Window",
      render: (row) => (
        <div className="t-cap">
          <div>{formatDateTime(row.startAt)}</div>
          <div className="muted">→ {formatDateTime(row.endAt)}</div>
        </div>
      ),
    },
    {
      key: "requestedBy",
      label: "Requested by",
      render: (row) => <span className="t-cap">{row.requestedBy?.fullName ?? "—"}</span>,
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) => (
        <div className="rowact">
          {can("venue:approve") && row.status === "PENDING" ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setAction({ type: "approve", allocation: row })}>
                Approve
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setAction({ type: "reject", allocation: row })}>
                Reject
              </Button>
            </>
          ) : null}
          {can("venue:cancel") && ["PENDING", "APPROVED"].includes(row.status) ? (
            <Button variant="ghost" size="sm" onClick={() => setAction({ type: "cancel", allocation: row })}>
              Cancel
            </Button>
          ) : null}
          {row.event?.id ? (
            <Link className="btn ghost s" href={`/events/${row.event.id}`}>
              Open
            </Link>
          ) : null}
        </div>
      ),
    },
  ];

  const needsNote = action?.type !== "approve";

  return (
    <>
      <PageHeader
        title="Room requests"
        description="Department heads request rooms; a Super Admin approves. Overlaps are rejected by the database."
        actions={
          <Link className="btn secondary" href="/venues">
            <Icon name="back" size={15} />
            Venue catalogue
          </Link>
        }
      />

      <Card className="flush">
        <div style={{ padding: "14px 16px 12px" }}>
          <Toolbar>
            <Segmented
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
              options={STATUSES}
            />
            <Button variant="ghost" size="s" onClick={() => refetch()}>
              <Icon name="refresh" size={13} />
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
                icon="building"
                title="No room requests"
                description="Requests appear here when a department head books a room for an event."
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={Boolean(action)}
        onClose={() => setAction(null)}
        title={
          action?.type === "approve"
            ? "Approve room request"
            : action?.type === "reject"
              ? "Reject room request"
              : "Cancel room request"
        }
        description="The requester is notified. A rejected request cannot be revived."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAction(null)} disabled={submit.isPending}>
              Close
            </Button>
            <Button
              variant={action?.type === "reject" ? "danger" : "primary"}
              loading={submit.isPending}
              disabled={needsNote && note.trim().length < 3}
              onClick={() => submit.mutate()}
            >
              Confirm
            </Button>
          </>
        }
      >
        <div className="panel">
          <div className="t-sm strong">{action?.allocation?.venue?.name}</div>
          <div className="t-cap muted">
            {action?.allocation?.event?.title} · {formatEnum(action?.allocation?.status)}
          </div>
        </div>
        <Field
          label={needsNote ? "Reason" : "Note (optional)"}
          htmlFor="allocation-note"
          required={needsNote}
          hint="3–500 characters."
        >
          <Textarea
            id="allocation-note"
            rows={4}
            value={note}
            onChange={(changeEvent) => setNote(changeEvent.target.value)}
            autoFocus
          />
        </Field>
      </Dialog>
    </>
  );
}
