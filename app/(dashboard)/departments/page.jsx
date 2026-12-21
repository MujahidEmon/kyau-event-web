"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SearchInput, Segmented, Toolbar } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  createDepartment,
  listDepartments,
  setDepartmentStatus,
  updateDepartment,
} from "@/lib/api/departments";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;

export default function DepartmentsPage() {
  return (
    <PermissionGate
      any={["department:read", "department:create", "department:update"]}
      title="Departments are not available to you"
      description="Viewing departments requires department:read."
    >
      <DepartmentsContent />
    </PermissionGate>
  );
}

function DepartmentsContent() {
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const debouncedSearch = useDebouncedValue(search);

  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({ name: "", code: "" });
  const [formError, setFormError] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const filters = { page, limit: PAGE_SIZE, q: debouncedSearch, status };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.departments(filters),
    queryFn: () => listDepartments(filters),
    placeholderData: keepPreviousData,
  });

  const save = useMutation({
    mutationFn: async () => {
      const body = { name: form.name.trim(), code: form.code.trim() };
      return dialog.mode === "edit"
        ? updateDepartment(dialog.department.id, body)
        : createDepartment(body);
    },
    onSuccess: () => {
      toast.ok(dialog.mode === "edit" ? "Department updated" : "Department created");
      setDialog(null);
      queryClient.invalidateQueries({ queryKey: ["departments"] });
    },
    onError: (mutationError) => setFormError(describeError(mutationError)),
  });

  const toggleStatus = useMutation({
    mutationFn: ({ id, nextStatus }) => setDepartmentStatus(id, nextStatus),
    onSuccess: () => {
      toast.ok("Department status updated");
      setConfirm(null);
      queryClient.invalidateQueries({ queryKey: ["departments"] });
    },
    onError: (mutationError) => {
      toast.error("Could not change status", describeError(mutationError));
      setConfirm(null);
    },
  });

  const openCreate = () => {
    setForm({ name: "", code: "" });
    setFormError(null);
    setDialog({ mode: "create" });
  };

  const openEdit = (department) => {
    setForm({ name: department.name, code: department.code });
    setFormError(null);
    setDialog({ mode: "edit", department });
  };

  const columns = [
    {
      key: "name",
      label: "Department",
      render: (row) => (
        <div>
          <div className="t-sm strong">{row.name}</div>
          <div className="sub mono">{row.code}</div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: "createdAt",
      label: "Created",
      className: "nowrap",
      render: (row) => <span className="t-cap muted">{formatDate(row.createdAt)}</span>,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) => (
        <div className="rowact">
          {can("department:update") ? (
            <Button variant="secondary" size="sm" onClick={() => openEdit(row)}>
              Edit
            </Button>
          ) : null}
          {can("department:deactivate") ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                setConfirm({
                  department: row,
                  nextStatus: row.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
                })
              }
            >
              {row.status === "ACTIVE" ? "Deactivate" : "Activate"}
            </Button>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Departments"
        description="Department records scope events, users, and reports across the console."
        actions={
          can("department:create") ? (
            <Button onClick={openCreate}>
              <Icon name="plus" size={15} />
              New department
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
                placeholder="Search departments"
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
                icon="departments"
                title="No departments found"
                description={
                  debouncedSearch || status
                    ? "No department matches these filters."
                    : "Create the first department before authoring events."
                }
                action={
                  can("department:create") ? (
                    <Button size="s" onClick={openCreate}>
                      <Icon name="plus" size={13} />
                      New department
                    </Button>
                  ) : null
                }
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        title={dialog?.mode === "edit" ? "Edit department" : "New department"}
        description="Codes are uppercased and must be unique."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)} disabled={save.isPending}>
              Cancel
            </Button>
            <Button onClick={() => save.mutate()} loading={save.isPending}>
              {dialog?.mode === "edit" ? "Save changes" : "Create department"}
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
        <Field label="Name" htmlFor="department-name" required>
          <Input
            id="department-name"
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            placeholder="Computer Science & Engineering"
            autoFocus
          />
        </Field>
        <Field label="Code" htmlFor="department-code" hint="Letters, digits, and hyphens only.">
          <Input
            id="department-code"
            value={form.code}
            onChange={(event) => setForm((current) => ({ ...current, code: event.target.value }))}
            placeholder="CSE"
            className="mono"
          />
        </Field>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm?.nextStatus === "ACTIVE" ? "Activate department?" : "Deactivate department?"}
        description={
          confirm?.nextStatus === "ACTIVE"
            ? "The department becomes selectable again for events and users."
            : "Deactivation is blocked while active users or events still reference it."
        }
        confirmLabel={confirm?.nextStatus === "ACTIVE" ? "Activate" : "Deactivate"}
        tone={confirm?.nextStatus === "ACTIVE" ? "primary" : "danger"}
        loading={toggleStatus.isPending}
        onConfirm={() =>
          toggleStatus.mutate({ id: confirm.department.id, nextStatus: confirm.nextStatus })
        }
      >
        <div className="panel">
          <div className="t-sm strong">{confirm?.department.name}</div>
          <div className="t-cap muted mono">{confirm?.department.code}</div>
        </div>
      </ConfirmDialog>
    </>
  );
}
