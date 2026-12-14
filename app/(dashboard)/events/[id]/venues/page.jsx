"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  cancelAllocation,
  checkAvailability,
  listEventAllocations,
  listVenues,
  requestAllocation,
} from "@/lib/api/venues";
import { usePermissions } from "@/lib/auth-context";
import { describeError, fieldErrors, toApiError } from "@/lib/errors";
import { formatDateTime, fromDateTimeInput } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const EMPTY = { venueId: "", startAt: "", endAt: "", purpose: "" };

export default function EventVenuesPage() {
  const params = useParams();
  const eventId = params?.id;
  const queryClient = useQueryClient();
  const toast = useToast();
  const { can } = usePermissions();

  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY);
  const [formError, setFormError] = useState(null);
  const [availability, setAvailability] = useState(null);

  const allocations = useAuthedQuery({
    queryKey: queryKeys.eventAllocations(eventId),
    queryFn: () => listEventAllocations(eventId),
    enabled: Boolean(eventId),
  });

  const venues = useAuthedQuery({
    queryKey: queryKeys.venues({ limit: 100 }),
    queryFn: () => listVenues({ limit: 100, status: "ACTIVE" }),
    staleTime: 300_000,
    enabled: Boolean(eventId),
  });

  const rows = Array.isArray(allocations.data)
    ? allocations.data
    : allocations.data?.items ?? [];

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.eventAllocations(eventId) });

  const request = useMutation({
    mutationFn: (body) => requestAllocation(eventId, body),
    onSuccess: () => {
      invalidate();
      setDialogOpen(false);
      setDraft(EMPTY);
      setAvailability(null);
      toast.ok("Room requested", "A department administrator will approve or reject it.");
    },
    onError: (error) => {
      const apiError = toApiError(error);
      if (apiError.code === "venue_unavailable") {
        setFormError("That room is already approved for an overlapping time. Pick another window.");
        return;
      }
      const mapped = fieldErrors(apiError);
      setFormError(mapped.venueId || mapped.startAt || mapped.endAt || describeError(apiError));
    },
  });

  const cancel = useMutation({
    mutationFn: (id) => cancelAllocation(id),
    onSuccess: () => {
      invalidate();
      toast.ok("Request cancelled");
    },
    onError: (error) => toast.error("Cancel failed", describeError(error)),
  });

  const check = useMutation({
    mutationFn: () =>
      checkAvailability({
        venueId: draft.venueId,
        from: fromDateTimeInput(draft.startAt),
        to: fromDateTimeInput(draft.endAt),
      }),
    onSuccess: (result) => {
      setAvailability(result ?? {});
      setFormError(null);
    },
    onError: (error) => setFormError(describeError(error)),
  });

  const submit = () => {
    setFormError(null);
    const startAt = fromDateTimeInput(draft.startAt);
    const endAt = fromDateTimeInput(draft.endAt);

    if (!draft.venueId) return setFormError("Choose a room.");
    if (!startAt || !endAt) return setFormError("Set the start and end time.");
    if (Date.parse(endAt) <= Date.parse(startAt)) {
      return setFormError("End must be after start.");
    }

    request.mutate({
      venueId: draft.venueId,
      startAt,
      endAt,
      ...(draft.purpose.trim() ? { purpose: draft.purpose.trim() } : {}),
    });
  };

  const columns = [
    {
      key: "venue",
      label: "Room",
      render: (row) => (
        <div>
          <div className="t-sm strong">{row.venue?.name ?? "Room"}</div>
          <div className="sub">{row.venue?.location ?? "—"}</div>
        </div>
      ),
    },
    {
      key: "window",
      label: "Window",
      render: (row) => (
        <div>
          <div className="t-cap">{formatDateTime(row.startAt)}</div>
          <div className="t-cap muted">to {formatDateTime(row.endAt)}</div>
        </div>
      ),
    },
    {
      key: "purpose",
      label: "Purpose",
      render: (row) => <span className="t-sm">{row.purpose ?? "—"}</span>,
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "actions",
      label: "",
      className: "actions",
      render: (row) =>
        (can("venue:cancel") || can("venue:approve")) &&
        ["PENDING", "APPROVED"].includes(row.status) ? (
          <Button
            variant="ghost"
            size="s"
            loading={cancel.isPending && cancel.variables === row.id}
            onClick={() => cancel.mutate(row.id)}
          >
            Cancel
          </Button>
        ) : null,
    },
  ];

  const venueOptions = venues.data?.items ?? [];
  const available = availability?.available === true;

  return (
    <PermissionGate
      any={["venue:request", "venue:read_allocations", "venue:approve"]}
      description="Room requests for this event require venue:request or venue:read_allocations."
    >
      <PageHeader
        title="Venues"
        description="Room requests for this event. Approvals check the room's schedule for overlaps."
        actions={
          can("venue:request") ? (
            <Button
              onClick={() => {
                setDraft(EMPTY);
                setAvailability(null);
                setFormError(null);
                setDialogOpen(true);
              }}
            >
              <Icon name="plus" size={15} />
              Request a room
            </Button>
          ) : null
        }
      />
      <EventTabs eventId={eventId} />

      <Card className="flush">
        {allocations.isPending ? (
          <div style={{ padding: 16 }}>
            <SkeletonText lines={4} />
          </div>
        ) : allocations.error ? (
          <ErrorState error={allocations.error} onRetry={() => allocations.refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={rows}
            ariaLabel="Room requests for this event"
            empty={
              <EmptyState
                icon="building"
                title="No room requests"
                description={
                  can("venue:request")
                    ? "Request a room so the university can reserve it for this event."
                    : "This event has not requested a managed room."
                }
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={() => {
          setDialogOpen(false);
          setAvailability(null);
        }}
        title="Request a room"
        description="Overlapping requests against an approved booking are rejected with a 409."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => check.mutate()}
              loading={check.isPending}
              disabled={!draft.venueId || !draft.startAt || !draft.endAt}
            >
              Check availability
            </Button>
            <Button onClick={submit} loading={request.isPending}>
              Send request
            </Button>
          </>
        }
      >
        {formError ? (
          <div className="banner bad" role="alert">
            {formError}
          </div>
        ) : null}

        {availability ? (
          <div className={`banner ${available ? "ok" : "warn"}`} role="status">
            <Icon name={available ? "check" : "alert"} size={15} />
            <span>
              {available
                ? "This room is free for the selected window."
                : availability.conflict
                  ? `Conflicts with a booking: ${availability.conflict.eventTitle ?? "another reservation"}.`
                  : "This room is not available for the selected window."}
            </span>
          </div>
        ) : null}

        <Field label="Room" htmlFor="alloc-venue">
          <Select
            id="alloc-venue"
            value={draft.venueId}
            onChange={(event) => {
              setAvailability(null);
              setDraft((current) => ({ ...current, venueId: event.target.value }));
            }}
          >
            <option value="">Select a room…</option>
            {venueOptions.map((venue) => (
              <option key={venue.id} value={venue.id}>
                {venue.name}
                {venue.location ? ` · ${venue.location}` : ""}
              </option>
            ))}
          </Select>
        </Field>

        <div className="grid g-2">
          <Field label="From" htmlFor="alloc-from">
            <Input
              id="alloc-from"
              type="datetime-local"
              value={draft.startAt}
              onChange={(event) => {
                setAvailability(null);
                setDraft((current) => ({ ...current, startAt: event.target.value }));
              }}
            />
          </Field>
          <Field label="To" htmlFor="alloc-to">
            <Input
              id="alloc-to"
              type="datetime-local"
              value={draft.endAt}
              onChange={(event) => {
                setAvailability(null);
                setDraft((current) => ({ ...current, endAt: event.target.value }));
              }}
            />
          </Field>
        </div>

        <Field label="Purpose" htmlFor="alloc-purpose" hint="Optional. Shown to the approver.">
          <Textarea
            id="alloc-purpose"
            rows={3}
            value={draft.purpose}
            onChange={(event) =>
              setDraft((current) => ({ ...current, purpose: event.target.value }))
            }
          />
        </Field>
      </Dialog>
    </PermissionGate>
  );
}
