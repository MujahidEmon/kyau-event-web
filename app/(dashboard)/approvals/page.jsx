"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { SkeletonList } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  approveEvent,
  hodApproveEvent,
  hodRejectEvent,
  listManagedEvents,
  rejectEvent,
} from "@/lib/api/events";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError, toApiError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { isDepartmentHodAccount } from "@/lib/roles";

export default function ApprovalsPage() {
  return (
    <PermissionGate
      any={["event:approve", "event:hod_approve"]}
      title="Approvals are not available to you"
      description="Only department heads (HOD) and Super Admins can review event approvals."
    >
      <ApprovalsContent />
    </PermissionGate>
  );
}

function ApprovalsContent() {
  const { me } = useAuth();
  const { can, canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();
  const canFinal = can("event:approve");
  // The HOD stage is department-scoped. Super Admin wildcard access must not
  // bypass it; a Super Admin may act only when also holding DEPT_ADMIN.
  const canHod = can("event:hod_approve") && isDepartmentHodAccount(me);

  const [action, setAction] = useState(null);
  const [note, setNote] = useState("");

  const finalQueue = useAuthedQuery({
    queryKey: queryKeys.events("approvals-final", { status: "PENDING_SUPER_ADMIN_APPROVAL" }),
    queryFn: () =>
      listManagedEvents({ status: "PENDING_SUPER_ADMIN_APPROVAL", limit: 50, sort: "startAt" }),
    enabled: canFinal,
    staleTime: 15_000,
  });
  const legacyQueue = useAuthedQuery({
    queryKey: queryKeys.events("approvals-final", { status: "SUBMITTED" }),
    queryFn: () => listManagedEvents({ status: "SUBMITTED", limit: 50, sort: "startAt" }),
    enabled: canFinal,
    staleTime: 15_000,
  });
  const hodQueue = useAuthedQuery({
    queryKey: queryKeys.events("approvals-hod", { status: "PENDING_HOD_APPROVAL" }),
    queryFn: () =>
      listManagedEvents({ status: "PENDING_HOD_APPROVAL", limit: 50, sort: "startAt" }),
    enabled: canHod,
    staleTime: 15_000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["events"] });
    queryClient.invalidateQueries({ queryKey: ["venues"] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const eventMutation = useMutation({
    mutationFn: ({ type, item, text }) => {
      if (type === "hod_approve") return hodApproveEvent(item.id, text || undefined);
      if (type === "hod_reject") return hodRejectEvent(item.id, text);
      if (type === "approve") return approveEvent(item.id, text || undefined);
      return rejectEvent(item.id, text);
    },
    onSuccess: (_result, variables) => {
      const labels = {
        approve: "Event approved and published",
        reject: "Event rejected",
        hod_approve: "HOD approval recorded",
        hod_reject: "HOD rejection recorded",
      };
      toast.ok(labels[variables.type]);
      setAction(null);
      setNote("");
      invalidate();
    },
    onError: (mutationError) => {
      const apiError = toApiError(mutationError);
      if (apiError.code === "invalid_transition") {
        invalidate();
        toast.warn("Event status changed", "The queue was refreshed with the latest state.");
        return;
      }
      toast.error("Could not update event", describeError(mutationError));
    },
  });

  const finalEvents = [
    ...(finalQueue.data?.items ?? []),
    ...(legacyQueue.data?.items ?? []),
  ].filter((event) => canForEvent("event:approve", event.id, event.departmentId));
  const hodEvents = (hodQueue.data?.items ?? []).filter((event) =>
    canForEvent("event:hod_approve", event.id, event.departmentId),
  );

  const isReject = ["reject", "hod_reject"].includes(action?.type ?? "");
  const minNote = isReject ? 5 : 0;

  const submit = () => {
    if (!action) return;
    eventMutation.mutate({ type: action.type, item: action.item, text: note.trim() });
  };

  return (
    <>
      <PageHeader
        title="Approvals"
        description="Events waiting on HOD or Super Admin review. Super Admin approval publishes the event immediately and books any managed venue automatically."
      />

      {canHod ? (
        <ApprovalSection
          title="Awaiting HOD approval"
          subtitle="Faculty submissions in your department"
          icon="clock"
          pending={hodQueue.isPending}
          error={hodQueue.error}
          onRetry={() => hodQueue.refetch()}
          events={hodEvents}
          onApprove={(item) => {
            setNote("");
            setAction({ type: "hod_approve", item });
          }}
          onReject={(item) => {
            setNote("");
            setAction({ type: "hod_reject", item });
          }}
        />
      ) : null}

      {canFinal ? (
        <ApprovalSection
          title="Awaiting final approval & publish"
          subtitle="Approving publishes immediately"
          icon="approve"
          approveLabel="Approve & publish"
          pending={finalQueue.isPending || legacyQueue.isPending}
          error={finalQueue.error || legacyQueue.error}
          onRetry={() => {
            finalQueue.refetch();
            legacyQueue.refetch();
          }}
          events={finalEvents}
          onApprove={(item) => {
            setNote("");
            setAction({ type: "approve", item });
          }}
          onReject={(item) => {
            setNote("");
            setAction({ type: "reject", item });
          }}
        />
      ) : null}

      <Dialog
        open={Boolean(action)}
        onClose={() => setAction(null)}
        title={
          action?.type === "hod_approve"
            ? "HOD approve"
            : action?.type === "hod_reject"
              ? "HOD reject"
              : action?.type === "approve"
                ? "Approve & publish event"
                : "Reject event"
        }
        description={
          isReject
            ? "A reason is required and recorded in history."
            : action?.type === "approve"
              ? "Approving publishes the event immediately and makes it visible to participants. Any managed venue is booked automatically."
              : "Confirm your decision."
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setAction(null)} disabled={eventMutation.isPending}>
              Cancel
            </Button>
            <Button
              variant={isReject ? "danger" : "primary"}
              loading={eventMutation.isPending}
              disabled={isReject && note.trim().length < minNote}
              onClick={submit}
            >
              Confirm
            </Button>
          </>
        }
      >
        <div className="panel" style={{ marginBottom: 12 }}>
          <div className="t-sm strong">{action?.item?.title}</div>
          {action?.item ? (
            <div className="t-cap muted">
              {action.item.department?.code ? `${action.item.department.code} · ` : ""}
              {formatDate(action.item.startAt)}
            </div>
          ) : null}
        </div>
        <Field
          label={isReject ? "Reason" : "Note (optional)"}
          htmlFor="approval-note"
          required={isReject}
          hint={isReject ? `${minNote}–500 characters.` : undefined}
        >
          <Textarea
            id="approval-note"
            rows={4}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            autoFocus
          />
        </Field>
      </Dialog>
    </>
  );
}

function ApprovalSection({
  title,
  subtitle,
  icon,
  pending,
  error,
  onRetry,
  events,
  onApprove,
  onReject,
  approveLabel = "Approve",
}) {
  return (
    <Card className="mt16">
      <div className="card-h">
        <div>
          <div className="t-card">
            <span className="row g8">
              <Icon name={icon} size={15} />
              {title}
            </span>
          </div>
          <div className="sub">{subtitle}</div>
        </div>
        <Badge tone={events.length ? "warn" : "neutral"}>{events.length} waiting</Badge>
      </div>
      {pending ? (
        <SkeletonList rows={4} />
      ) : error ? (
        <ErrorState error={error} onRetry={onRetry} />
      ) : events.length ? (
        <div className="col g6">
          {events.map((event) => (
            <div className="row between panel wrap g8" key={event.id}>
              <div style={{ minWidth: 220 }}>
                <Link className="t-sm strong" href={`/events/${event.id}`}>
                  {event.title}
                </Link>
                <div className="t-cap muted">
                  {event.department?.code ? `${event.department.code} · ` : ""}
                  {event.category?.name ?? "Event"} · {formatDate(event.startAt)}
                </div>
                <div className="row g6 mt4">
                  <StatusBadge status={event.status} />
                </div>
              </div>
              <div className="row g8 wrap">
                <Link className="btn ghost s" href={`/events/${event.id}`}>
                  Open
                </Link>
                <Button size="sm" variant="secondary" onClick={() => onApprove(event)}>
                  <Icon name="approve" size={13} />
                  {approveLabel}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onReject(event)}>
                  <Icon name="reject" size={13} />
                  Reject
                </Button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <EmptyState
          icon="check"
          title="Nothing waiting"
          description="Approval requests at this stage appear here."
        />
      )}
    </Card>
  );
}
