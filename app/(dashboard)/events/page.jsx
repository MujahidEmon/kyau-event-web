"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { CapacityMeter } from "@/components/ui/capacity-meter";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SearchInput, Segmented, Toolbar } from "@/components/ui/segmented";
import { Select } from "@/components/ui/select";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { listManagedEvents, publishEvent } from "@/lib/api/events";
import { usePermissions } from "@/lib/auth-context";
import { describeError, toApiError } from "@/lib/errors";
import { formatDate, formatEnum } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;
const STATUSES = [
  { value: "", label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "SUBMITTED", label: "Submitted" },
  { value: "PENDING_HOD_APPROVAL", label: "HOD review" },
  { value: "PENDING_SUPER_ADMIN_APPROVAL", label: "Final review" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "PUBLISHED", label: "Published" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "COMPLETED", label: "Completed" },
  { value: "ARCHIVED", label: "Archived" },
];

export default function EventsPage() {
  return (
    <PermissionGate
      any={["event:read_dept", "event:read_any", "event:read_assigned", "event:create"]}
      title="Events are not available to you"
      description="Managing events requires event access for a department or assignment."
    >
      <EventsContent />
    </PermissionGate>
  );
}

function EventsContent() {
  const { can, canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("-createdAt");

  const filters = { page, limit: PAGE_SIZE, q: debouncedSearch, status, sort };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.events("manage", filters),
    queryFn: () => listManagedEvents(filters),
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });

  const publish = useMutation({
    mutationFn: (id) => publishEvent(id),
    onSuccess: () => {
      toast.ok("Event published");
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["venues"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (mutationError) => {
      const apiError = toApiError(mutationError);
      // The row can be stale (e.g. another admin/session already changed the
      // status). Refresh immediately instead of leaving a dead Publish button.
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["venues"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      if (apiError.code === "invalid_transition") {
        toast.warn("Event status changed", "The list was refreshed with the latest state.");
        return;
      }
      toast.error("Could not publish", describeError(mutationError));
    },
  });

  const columns = [
    {
      key: "title",
      label: "Event",
      render: (row) => (
        <div style={{ minWidth: 220 }}>
          <Link className="t-sm strong" href={`/events/${row.id}`}>
            {row.title}
          </Link>
          <div className="sub">
            {row.category?.name ?? "Event"}
            {row.requiresApproval ? " · approval required" : ""}
          </div>
        </div>
      ),
    },
    {
      key: "department",
      label: "Dept",
      render: (row) => <span className="tag">{row.department?.code ?? "—"}</span>,
    },
    {
      key: "status",
      label: "Status",
      render: (row) => (
        <div className="col g4">
          <StatusBadge status={row.status} />
          {row.visibility !== "PUBLIC" ? (
            <span className="t-cap" style={{ color: "var(--warn-ink)" }}>
              private — hidden from public
            </span>
          ) : null}
          {row.derivedState?.registrationOpen ? (
            <span className="t-cap" style={{ color: "var(--brand-strong)" }}>
              registration open
            </span>
          ) : null}
        </div>
      ),
    },
    {
      key: "startAt",
      label: "Starts",
      className: "nowrap",
      render: (row) => (
        <span className="t-cap">{formatDate(row.startAt)}</span>
      ),
    },
    {
      key: "capacity",
      label: "Filled",
      className: "num",
      render: (row) => (
        <CapacityMeter registered={row.registeredCount} capacity={row.capacity} />
      ),
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) => (
        <div className="rowact">
          {canForEvent("event:publish", row.id, row.departmentId) && row.status === "APPROVED" ? (
            <Button
              variant="secondary"
              size="sm"
              loading={publish.isPending && publish.variables === row.id}
              onClick={() => publish.mutate(row.id)}
            >
              Publish
            </Button>
          ) : null}
          <Link className="btn secondary s" href={`/events/${row.id}`}>
            Open
          </Link>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Events"
        description="Every event you can manage, scoped by department and assignment."
        actions={
          can("event:create") ? (
            <Link className="btn primary" href="/events/new">
              <Icon name="plus" size={15} />
              Create event
            </Link>
          ) : null
        }
      />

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
                placeholder="Search events"
              />
              <Segmented
                value={status}
                onChange={(value) => {
                  setStatus(value);
                  setPage(1);
                }}
                options={STATUSES}
              />
            </div>
            <div className="row g8">
              <Select
                aria-label="Sort events"
                style={{ width: 170 }}
                value={sort}
                onChange={(event) => {
                  setSort(event.target.value);
                  setPage(1);
                }}
              >
                <option value="-createdAt">Newest first</option>
                <option value="startAt">Starting soonest</option>
                <option value="-startAt">Starting latest</option>
                <option value="title">Title A–Z</option>
              </Select>
              <IconButton label="Refresh" onClick={() => refetch()}>
                <Icon name="refresh" size={15} />
              </IconButton>
            </div>
          </Toolbar>
        </div>

        {error ? (
          <ErrorState
            error={error}
            title="Events are not available"
            onRetry={() => refetch()}
          />
        ) : (
          <DataTable
            columns={columns}
            rows={data?.items}
            loading={isPending}
            meta={data?.meta}
            onPageChange={setPage}
            empty={
              <EmptyState
                icon="events"
                title="No events found"
                description={
                  debouncedSearch || status
                    ? `No event matches the current filters${status ? ` (${formatEnum(status)})` : ""}.`
                    : "Create the first event for your department."
                }
                action={
                  can("event:create") ? (
                    <Link className="btn primary s" href="/events/new">
                      <Icon name="plus" size={13} />
                      Create event
                    </Link>
                  ) : null
                }
              />
            }
          />
        )}
      </Card>
    </>
  );
}
