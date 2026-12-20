"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SearchInput, Segmented, Toolbar } from "@/components/ui/segmented";
import { PermissionGate } from "@/components/ui/permission-gate";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { listDepartments } from "@/lib/api/departments";
import { createVenue, deleteVenue, listVenues, updateVenue } from "@/lib/api/venues";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;
const EMPTY = {
  name: "",
  location: "",
  capacity: "",
  description: "",
  departmentId: "",
  status: "ACTIVE",
};

export default function VenuesPage() {
  return (
    <PermissionGate
      any={["venue:manage"]}
      title="Venue management is not available to you"
      description="Only a Super Admin can manage the venue catalogue."
    >
      <VenuesContent />
    </PermissionGate>
  );
}

function VenuesContent() {
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState("");
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState(null);
  const [removeTarget, setRemoveTarget] = useState(null);

  const filters = { page, limit: PAGE_SIZE, q: debouncedSearch, status };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.venues(filters),
    queryFn: () => listVenues(filters),
    placeholderData: keepPreviousData,
  });

  const departments = useAuthedQuery({
    queryKey: queryKeys.departments({ limit: 100 }),
    queryFn: () => listDepartments({ limit: 100 }),
    staleTime: 300_000,
  });

  const save = useMutation({
    mutationFn: () => {
      const location = form.location.trim();
      const description = form.description.trim();
      if (dialog.mode === "edit") {
        return updateVenue(dialog.venue.id, {
          name: form.name.trim(),
          location: location || null,
          capacity: form.capacity ? Number(form.capacity) : null,
          description: description || null,
          departmentId: form.departmentId || null,
          status: form.status,
        });
      }
      const body = {
        name: form.name.trim(),
        ...(location ? { location } : {}),
        ...(form.capacity ? { capacity: Number(form.capacity) } : {}),
        ...(description ? { description } : {}),
        ...(form.departmentId ? { departmentId: form.departmentId } : {}),
        status: form.status,
      };
      return createVenue(body);
    },
    onSuccess: () => {
      toast.ok(dialog.mode === "edit" ? "Venue updated" : "Venue created");
      setDialog(null);
      queryClient.invalidateQueries({ queryKey: ["venues"] });
    },
    onError: (mutationError) => setFormError(describeError(mutationError)),
  });

  const remove = useMutation({
    mutationFn: (id) => deleteVenue(id),
    onSuccess: () => {
      toast.ok("Venue removed");
      setRemoveTarget(null);
      queryClient.invalidateQueries({ queryKey: ["venues"] });
    },
    onError: (mutationError) => {
      setRemoveTarget(null);
      toast.error("Could not remove venue", describeError(mutationError));
    },
  });

  const columns = [
    {
      key: "name",
      label: "Venue",
      render: (row) => (
        <div>
          <Link className="t-sm strong" href={`/venues/${row.id}`}>
            {row.name}
          </Link>
          <div className="sub">{row.location ?? "—"}</div>
        </div>
      ),
    },
    {
      key: "capacity",
      label: "Capacity",
      className: "num",
      render: (row) => <span className="tnum">{row.capacity ?? "—"}</span>,
    },
    {
      key: "department",
      label: "Owner",
      render: (row) =>
        row.department ? <span className="tag">{row.department.code}</span> : <span className="t-cap muted">University</span>,
    },
    {
      key: "state",
      label: "State",
      render: (row) => (
        <div className="col g4">
          <StatusBadge status={row.status} />
          {row.booked ? <Badge tone="warn">Booked now</Badge> : null}
        </div>
      ),
    },
    {
      key: "nextBooking",
      label: "Next booking",
      render: (row) =>
        row.nextBooking ? (
          <div>
            <div className="t-cap">{row.nextBooking.eventTitle}</div>
            <div className="t-cap muted">{formatDate(row.nextBooking.startAt)}</div>
          </div>
        ) : (
          <span className="t-cap muted">Free</span>
        ),
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) => (
        <div className="rowact">
          <Link className="btn ghost s" href={`/venues/${row.id}`}>
            Schedule
          </Link>
          {can("venue:manage") ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setForm({
                  name: row.name,
                  location: row.location ?? "",
                  capacity: row.capacity ? String(row.capacity) : "",
                  description: row.description ?? "",
                  departmentId: row.department?.id ?? "",
                  status: row.status,
                });
                setFormError(null);
                setDialog({ mode: "edit", venue: row });
              }}
            >
              Edit
            </Button>
          ) : null}
          {can("venue:manage") && row.status === "ACTIVE" ? (
            <Button variant="ghost" size="sm" onClick={() => setRemoveTarget(row)}>
              Remove
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Venues"
        description="Managed rooms. A room selected on an approved event is booked automatically."
        actions={
          can("venue:manage") ? (
            <Button
              onClick={() => {
                setForm(EMPTY);
                setFormError(null);
                setDialog({ mode: "create" });
              }}
            >
              <Icon name="plus" size={15} />
              New venue
            </Button>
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
                placeholder="Search venues"
              />
              <Segmented
                value={status}
                onChange={(value) => {
                  setStatus(value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "All" },
                  { value: "ACTIVE", label: "Active" },
                  { value: "INACTIVE", label: "Inactive" },
                ]}
              />
              <IconButton label="Refresh" onClick={() => refetch()}>
                <Icon name="refresh" size={15} />
              </IconButton>
            </div>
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
                title="No venues found"
                description="Adjust the filters, or ask a Super Admin to add a venue."
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit venue" : "New venue"}
        description="Update the room catalogue. Events book the selected room automatically on approval."
        width={560}
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)} disabled={save.isPending}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} loading={save.isPending}>
              {dialog?.mode === "edit" ? "Save changes" : "Create venue"}
            </Button>
          </>
        }
      >
        {formError ? (
          <div className="banner bad" role="alert">
            <Icon name="alert" size={15} />
            <span>{formError}</span>
          </div>
        ) : null}
        <Field label="Name" htmlFor="venue-name" required>
          <Input
            id="venue-name"
            value={form.name}
            onChange={(changeEvent) => setForm((current) => ({ ...current, name: changeEvent.target.value }))}
            autoFocus
          />
        </Field>
        <div className="grid g-2">
          <Field label="Location" htmlFor="venue-location">
            <Input
              id="venue-location"
              value={form.location}
              onChange={(changeEvent) =>
                setForm((current) => ({ ...current, location: changeEvent.target.value }))
              }
            />
          </Field>
          <Field label="Capacity" htmlFor="venue-capacity">
            <Input
              id="venue-capacity"
              type="number"
              min={0}
              value={form.capacity}
              onChange={(changeEvent) =>
                setForm((current) => ({ ...current, capacity: changeEvent.target.value }))
              }
            />
          </Field>
        </div>
        <Field label="Description" htmlFor="venue-description">
          <Textarea
            id="venue-description"
            rows={3}
            value={form.description}
            onChange={(changeEvent) =>
              setForm((current) => ({ ...current, description: changeEvent.target.value }))
            }
          />
        </Field>
        <div className="grid g-2">
          <Field label="Owner department" htmlFor="venue-department">
            <Select
              id="venue-department"
              value={form.departmentId}
              onChange={(changeEvent) =>
                setForm((current) => ({ ...current, departmentId: changeEvent.target.value }))
              }
            >
              <option value="">University-wide</option>
              {(departments.data?.items ?? []).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.code} · {department.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Status" htmlFor="venue-status">
            <Select
              id="venue-status"
              value={form.status}
              onChange={(changeEvent) =>
                setForm((current) => ({ ...current, status: changeEvent.target.value }))
              }
            >
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </Select>
          </Field>
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        title="Remove this venue?"
        description="The room is deactivated and removed from event selection. Venues with upcoming booked events cannot be removed."
        confirmLabel="Remove"
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => remove.mutate(removeTarget.id)}
      >
        <div className="panel">
          <div className="t-sm strong">{removeTarget?.name}</div>
          <div className="t-cap muted">{removeTarget?.location ?? "No location set"}</div>
        </div>
      </ConfirmDialog>
    </>
  );
}
