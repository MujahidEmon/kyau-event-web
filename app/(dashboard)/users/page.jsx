"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Field, Input, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SearchInput, Segmented, Toolbar } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { listDepartments } from "@/lib/api/departments";
import {
  assignUserRole,
  createUser,
  listRolesCatalog,
  listUsers,
  requestPasswordReset,
  revokeUserRole,
  setUserStatus,
  updateUser,
} from "@/lib/api/users";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { SITE_URL } from "@/lib/env";
import { describeError } from "@/lib/errors";
import { formatDate, formatTitle } from "@/lib/format";
import { SELECTABLE_ROLE_NAMES, roleLabel } from "@/lib/roles";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;
const EMPTY_CREATE = {
  fullName: "",
  email: "",
  studentId: "",
  phone: "",
  departmentId: "",
  roleId: "",
};

export default function UsersPage() {
  return (
    <PermissionGate
      any={["user:read_dept", "user:read_any", "user:create"]}
      title="People are not available to you"
      description="Listing accounts requires user:read_dept or user:read_any."
    >
      <UsersContent />
    </PermissionGate>
  );
}

function UsersContent() {
  const { can } = usePermissions();
  const { me } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_CREATE);
  const [createError, setCreateError] = useState(null);
  const [copyOnce, setCopyOnce] = useState(null);
  const [manage, setManage] = useState(null);
  const [grantRoleId, setGrantRoleId] = useState("");
  const [grantDepartmentId, setGrantDepartmentId] = useState("");
  const [confirmStatus, setConfirmStatus] = useState(null);
  const [resetResult, setResetResult] = useState(null);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({ fullName: "", phone: "" });

  const filters = { page, limit: PAGE_SIZE, q: debouncedSearch, status, role };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.users(filters),
    queryFn: () => listUsers(filters),
    placeholderData: keepPreviousData,
  });

  const departments = useAuthedQuery({
    queryKey: queryKeys.departments({ limit: 100 }),
    queryFn: () => listDepartments({ limit: 100 }),
    staleTime: 300_000,
  });

  const canAssignRoles = can("user:assign_role");
  const roleCatalog = useAuthedQuery({
    queryKey: queryKeys.roleCatalog,
    queryFn: listRolesCatalog,
    enabled: canAssignRoles,
    staleTime: 300_000,
  });
  const selectableRoles = (roleCatalog.data ?? []).filter((role) =>
    SELECTABLE_ROLE_NAMES.includes(role.name),
  );

  const create = useMutation({
    mutationFn: () =>
      createUser({
        fullName: createForm.fullName.trim(),
        ...(createForm.email.trim() ? { email: createForm.email.trim().toLowerCase() } : {}),
        ...(createForm.studentId.trim() ? { studentId: createForm.studentId.trim() } : {}),
        ...(createForm.phone.trim() ? { phone: createForm.phone.trim() } : {}),
        ...(createForm.departmentId ? { departmentId: createForm.departmentId } : {}),
        ...(createForm.roleId ? { roleIds: [createForm.roleId] } : {}),
      }),
    onSuccess: (result) => {
      setCreateOpen(false);
      setCreateForm(EMPTY_CREATE);
      setCopyOnce(result);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (mutationError) => setCreateError(describeError(mutationError)),
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus }) => setUserStatus(id, nextStatus),
    onSuccess: () => {
      toast.ok("User status updated");
      setConfirmStatus(null);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (mutationError) => {
      toast.error("Could not update status", describeError(mutationError));
      setConfirmStatus(null);
    },
  });

  const reset = useMutation({
    mutationFn: (id) => requestPasswordReset(id),
    onSuccess: (result) => setResetResult(result),
    onError: (mutationError) => toast.error("Could not issue reset", describeError(mutationError)),
  });

  const revoke = useMutation({
    mutationFn: ({ userId, roleId }) => revokeUserRole(userId, roleId),
    onSuccess: () => {
      toast.ok("Role revoked");
      setManage(null);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (mutationError) => toast.error("Could not revoke", describeError(mutationError)),
  });

  const grant = useMutation({
    mutationFn: ({ userId, roleId, departmentId }) =>
      assignUserRole(userId, {
        roleId,
        ...(departmentId ? { departmentId } : {}),
      }),
    onSuccess: (result) => {
      toast.ok("Role granted");
      setGrantRoleId("");
      setManage((current) =>
        current
          ? {
              ...current,
              roles: [
                ...(current.roles ?? []),
                { id: result.role.id, name: result.role.name, departmentId: result.departmentId },
              ],
            }
          : current,
      );
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (mutationError) => toast.error("Could not grant role", describeError(mutationError)),
  });

  const grantDepartment = grantDepartmentId || manage?.department?.id || "";
  const unassignedRoles = selectableRoles.filter((role) => {
    const targetDepartment = role.scopeType === "DEPARTMENT" ? grantDepartment : null;
    if (role.scopeType === "DEPARTMENT" && !targetDepartment) return false;
    return !(manage?.roles ?? []).some(
      (assigned) =>
        assigned.name === role.name &&
        (assigned.departmentId ?? null) === (targetDepartment ?? null),
    );
  });
  const selectedGrantRole = selectableRoles.find((role) => role.id === grantRoleId);
  const grantNeedsDepartment = selectedGrantRole?.scopeType === "DEPARTMENT";
  const departmentOptions = departments.data?.items ?? [];

  const update = useMutation({
    mutationFn: () => {
      const body = { fullName: editForm.fullName.trim() };
      if (editForm.phone.trim()) body.phone = editForm.phone.trim();
      return updateUser(manage.id, body);
    },
    onSuccess: () => {
      toast.ok("Profile updated");
      setEditOpen(false);
      queryClient.invalidateQueries({ queryKey: ["users"] });
      queryClient.invalidateQueries({ queryKey: ["user", manage.id] });
      setManage((current) =>
        current ? { ...current, fullName: editForm.fullName.trim() } : current,
      );
    },
    onError: (mutationError) => toast.error("Could not update profile", describeError(mutationError)),
  });

  const submitCreate = () => {
    if (createForm.fullName.trim().length < 2) {
      setCreateError("Full name must be at least 2 characters.");
      return;
    }
    if (!createForm.email.trim() && !createForm.studentId.trim()) {
      setCreateError("Provide an email address or a student ID.");
      return;
    }
    if (createForm.email.trim() && !/^\S+@\S+\.\S+$/.test(createForm.email.trim())) {
      setCreateError("That email address is not valid.");
      return;
    }
    const chosenRole = selectableRoles.find((item) => item.id === createForm.roleId);
    if (chosenRole?.scopeType === "DEPARTMENT" && !createForm.departmentId) {
      setCreateError("Choose a department for a department-scoped role (HOD or Faculty).");
      return;
    }
    setCreateError(null);
    create.mutate();
  };

  const copy = async (value) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.ok("Copied to clipboard");
    } catch {
      toast.warn("Copy failed", "Select the value and copy it manually.");
    }
  };

  const columns = [
    {
      key: "fullName",
      label: "Person",
      render: (row) => (
        <div>
          <div className="t-sm strong">{row.fullName}</div>
          <div className="sub">{row.email ?? row.studentId ?? "—"}</div>
        </div>
      ),
    },
    {
      key: "department",
      label: "Department",
      render: (row) =>
        row.department ? (
          <span className="tag">{row.department.code}</span>
        ) : (
          <span className="t-cap muted">—</span>
        ),
    },
    {
      key: "roles",
      label: "Roles",
      render: (row) =>
        row.roles?.length ? (
          <div className="row g4 wrap">
            {row.roles.map((userRole) => (
              <Badge key={userRole.id} tone={userRole.name === "SUPER_ADMIN" ? "brand" : "neutral"}>
                {roleLabel(userRole.name)}
              </Badge>
            ))}
          </div>
        ) : (
          <span className="t-cap muted">No role</span>
        ),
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
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditOpen(false);
              setGrantRoleId("");
              setGrantDepartmentId(row.department?.id ?? "");
              setManage(row);
            }}
          >
            Manage
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="People"
        description="Accounts are admin-created. A new account receives a one-time password shown exactly once."
        actions={
          can("user:create") ? (
            <Button
              onClick={() => {
                setCreateForm(EMPTY_CREATE);
                setCreateError(null);
                setCreateOpen(true);
              }}
            >
              <Icon name="plus" size={15} />
              New account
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
                placeholder="Search people"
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
              <Select
                aria-label="Filter by role"
                style={{ width: 190 }}
                value={role}
                onChange={(event) => {
                  setRole(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">All roles</option>
                {SELECTABLE_ROLE_NAMES.map((name) => (
                  <option key={name} value={name}>
                    {roleLabel(name)}
                  </option>
                ))}
              </Select>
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
                icon="users"
                title="No people found"
                description="Adjust the filters, or create the first account."
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="New account"
        description="The initial password is returned once and must be changed at first sign-in."
        width={560}
        footer={
          <>
            <Button variant="secondary" onClick={() => setCreateOpen(false)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button onClick={submitCreate} loading={create.isPending}>
              Create account
            </Button>
          </>
        }
      >
        {createError ? (
          <div className="banner bad" role="alert">
            <Icon name="alert" size={15} />
            <span>{createError}</span>
          </div>
        ) : null}
        <Field label="Full name" htmlFor="user-name" required>
          <Input
            id="user-name"
            value={createForm.fullName}
            onChange={(event) =>
              setCreateForm((current) => ({ ...current, fullName: event.target.value }))
            }
            autoFocus
          />
        </Field>
        <div className="grid g-2">
          <Field label="Email" htmlFor="user-email" hint="Provide an email or a student ID.">
            <Input
              id="user-email"
              type="email"
              value={createForm.email}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, email: event.target.value }))
              }
              placeholder="name@kyau.edu.bd"
            />
          </Field>
          <Field label="Student ID" htmlFor="user-student-id">
            <Input
              id="user-student-id"
              value={createForm.studentId}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, studentId: event.target.value }))
              }
              placeholder="2021001"
            />
          </Field>
        </div>
        <div className="grid g-2">
          <Field label="Contact no" htmlFor="user-phone">
            <Input
              id="user-phone"
              value={createForm.phone}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, phone: event.target.value }))
              }
              placeholder="017XXXXXXXX"
            />
          </Field>
          <Field label="Department" htmlFor="user-department">
            <Select
              id="user-department"
              value={createForm.departmentId}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, departmentId: event.target.value }))
              }
            >
              <option value="">No department</option>
              {(departments.data?.items ?? []).map((department) => (
                <option key={department.id} value={department.id}>
                  {department.code} · {department.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {canAssignRoles ? (
          <Field
            label="Role"
            htmlFor="user-role"
            hint="Department-scoped roles (HOD, Faculty) bind to the selected department."
            error={roleCatalog.error ? describeError(roleCatalog.error) : undefined}
          >
            <Select
              id="user-role"
              value={createForm.roleId}
              onChange={(event) =>
                setCreateForm((current) => ({ ...current, roleId: event.target.value }))
              }
            >
              <option value="">No role yet</option>
              {selectableRoles.map((roleItem) => (
                <option key={roleItem.id} value={roleItem.id}>
                  {roleLabel(roleItem.name)}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
      </Dialog>

      <Dialog
        open={Boolean(copyOnce)}
        onClose={() => setCopyOnce(null)}
        title="Account created"
        description="This password is shown once and cannot be retrieved later."
        footer={<Button onClick={() => setCopyOnce(null)}>I have stored it</Button>}
      >
        <div className="panel">
          <div className="t-cap muted">Account</div>
          <div className="t-sm strong">{copyOnce?.user?.fullName}</div>
          <div className="t-cap mono muted">
            {copyOnce?.user?.email ?? copyOnce?.user?.studentId}
          </div>
        </div>
        <Field label="Initial password" htmlFor="initial-password">
          <div className="row g8">
            <div className="input" style={{ flex: 1 }}>
              <input id="initial-password" readOnly value={copyOnce?.initialPassword ?? ""} className="mono" />
            </div>
            <Button variant="secondary" onClick={() => copy(copyOnce?.initialPassword ?? "")}>
              <Icon name="copy" size={14} />
              Copy
            </Button>
          </div>
        </Field>
      </Dialog>

      <Dialog
        open={Boolean(manage)}
        onClose={() => {
          setManage(null);
          setEditOpen(false);
        }}
        title={manage?.fullName ?? "Manage user"}
        description={manage?.email ?? manage?.studentId ?? ""}
        width={560}
        footer={
          <Button
            variant="secondary"
            onClick={() => {
              setManage(null);
              setEditOpen(false);
            }}
          >
            Close
          </Button>
        }
      >
        {editOpen ? (
          <div className="col g10">
            <Field label="Full name" htmlFor="manage-full-name" required>
              <Input
                id="manage-full-name"
                value={editForm.fullName}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, fullName: event.target.value }))
                }
                autoFocus
              />
            </Field>
            <Field label="Contact no" htmlFor="manage-phone" hint="Leave blank to keep the current number.">
              <Input
                id="manage-phone"
                value={editForm.phone}
                onChange={(event) =>
                  setEditForm((current) => ({ ...current, phone: event.target.value }))
                }
                placeholder="017XXXXXXXX"
              />
            </Field>
            <p className="t-cap muted">
              Email and student ID identify the account and cannot be changed here.
            </p>
            <div className="row g8">
              <Button
                size="s"
                loading={update.isPending}
                disabled={editForm.fullName.trim().length < 2}
                onClick={() => update.mutate()}
              >
                Save changes
              </Button>
              <Button size="s" variant="ghost" onClick={() => setEditOpen(false)}>
                Back
              </Button>
            </div>
          </div>
        ) : (
          <>
        <div className="grid g-2">
          <div className="panel">
            <div className="t-cap muted">Department</div>
            <div className="t-sm strong">
              {manage?.department ? `${manage.department.code} · ${manage.department.name}` : "Unassigned"}
            </div>
          </div>
          <div className="panel">
            <div className="t-cap muted">Status</div>
            <div className="t-sm strong">{formatTitle(manage?.status)}</div>
          </div>
        </div>

        <div>
          <div className="t-sm strong" style={{ marginBottom: 8 }}>
            Roles
          </div>
          {manage?.roles?.length ? (
            <div className="col g6">
              {manage.roles.map((userRole) => (
                <div className="row between panel" key={userRole.id}>
                  <span className="row g8">
                    <Badge
                      tone={
                        userRole.name === "SUPER_ADMIN" || userRole.name === "ADMIN"
                          ? "brand"
                          : "neutral"
                      }
                    >
                      {roleLabel(userRole.name)}
                    </Badge>
                    {userRole.departmentId ? (
                      <span className="t-cap muted">
                        {departmentOptions.find(
                          (department) => department.id === userRole.departmentId,
                        )?.code ?? "department-scoped"}
                      </span>
                    ) : null}
                  </span>
                  {can("user:assign_role") ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      loading={revoke.isPending}
                      onClick={() => revoke.mutate({ userId: manage.id, roleId: userRole.id })}
                    >
                      Revoke
                    </Button>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="t-cap muted">No role assigned.</p>
          )}
          {canAssignRoles ? (
            <div className="mt8">
              <Field
                label="Department for department-scoped roles"
                htmlFor="grant-department"
                hint="HOD and Faculty bind to this department. You can grant the same role for another department by selecting it here."
              >
                <Select
                  id="grant-department"
                  value={grantDepartment}
                  onChange={(event) => {
                    setGrantDepartmentId(event.target.value);
                    setGrantRoleId("");
                  }}
                >
                  <option value="">Select a department…</option>
                  {departmentOptions.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.code} · {department.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
          ) : null}
          {canAssignRoles && unassignedRoles.length ? (
            <div className="row g8 mt8 wrap">
              <Select
                aria-label="Role to grant"
                style={{ flex: 1, minWidth: 180 }}
                value={grantRoleId}
                onChange={(event) => setGrantRoleId(event.target.value)}
              >
                <option value="">Grant a role…</option>
                {unassignedRoles.map((roleItem) => (
                  <option key={roleItem.id} value={roleItem.id}>
                    {roleLabel(roleItem.name)}
                  </option>
                ))}
              </Select>
              <Button
                size="s"
                variant="secondary"
                disabled={!grantRoleId || (grantNeedsDepartment && !grantDepartment)}
                loading={grant.isPending}
                onClick={() =>
                  grant.mutate({
                    userId: manage.id,
                    roleId: grantRoleId,
                    ...(grantNeedsDepartment ? { departmentId: grantDepartment } : {}),
                  })
                }
              >
                <Icon name="plus" size={13} />
                Grant
              </Button>
            </div>
          ) : null}
          {canAssignRoles && roleCatalog.error ? (
            <p className="help" style={{ marginTop: 8, color: "var(--bad-ink)" }}>
              {describeError(roleCatalog.error)}
            </p>
          ) : null}
          {canAssignRoles && !manage?.department?.id && !grantDepartment ? (
            <p className="help" style={{ marginTop: 8 }}>
              Department-scoped roles (HOD, Faculty) need a department selected above. The primary
              department can remain unassigned.
            </p>
          ) : null}
        </div>

        <div className="row between wrap g10">
          <div className="row g8 wrap">
            <Button
              variant="secondary"
              size="s"
              disabled={!can("user:update")}
              onClick={() => {
                setEditForm({
                  fullName: manage?.fullName ?? "",
                  phone: manage?.phone ?? "",
                });
                setEditOpen(true);
              }}
            >
              <Icon name="edit" size={14} />
              Edit profile
            </Button>
            <Button
              variant="secondary"
              size="s"
              disabled={!can("user:update")}
              loading={reset.isPending}
              onClick={() => reset.mutate(manage.id)}
            >
              <Icon name="key" size={14} />
              Issue password reset
            </Button>
          </div>
          <Button
            variant={manage?.status === "ACTIVE" ? "danger" : "secondary"}
            size="s"
            disabled={!can("user:deactivate") || manage?.id === me?.id}
            onClick={() =>
              setConfirmStatus({
                user: manage,
                nextStatus: manage.status === "ACTIVE" ? "INACTIVE" : "ACTIVE",
              })
            }
          >
            {manage?.status === "ACTIVE" ? "Deactivate account" : "Activate account"}
          </Button>
        </div>
          </>
        )}
      </Dialog>

      <Dialog
        open={Boolean(resetResult)}
        onClose={() => setResetResult(null)}
        title="Password reset link"
        description="Send this link to the user out of band. It is single-use and expires in one hour."
        footer={<Button onClick={() => setResetResult(null)}>Done</Button>}
      >
        <Field label="Reset link" htmlFor="reset-link">
          <div className="row g8">
            <div className="input" style={{ flex: 1 }}>
              <input
                id="reset-link"
                readOnly
                value={
                  resetResult?.token
                    ? `${SITE_URL}/reset-password?token=${encodeURIComponent(resetResult.token)}`
                    : ""
                }
                className="mono"
              />
            </div>
            <Button
              variant="secondary"
              onClick={() =>
                copy(
                  `${SITE_URL}/reset-password?token=${encodeURIComponent(resetResult?.token ?? "")}`,
                )
              }
            >
              <Icon name="copy" size={14} />
              Copy
            </Button>
          </div>
        </Field>
        <p className="t-cap muted">
          Expires {formatDate(resetResult?.expiresAt)}. The user opens the link and chooses a new
          password; no email is sent.
        </p>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmStatus)}
        onClose={() => setConfirmStatus(null)}
        title={confirmStatus?.nextStatus === "ACTIVE" ? "Activate account?" : "Deactivate account?"}
        description={
          confirmStatus?.nextStatus === "ACTIVE"
            ? "The user can sign in again."
            : "Deactivation revokes live access tokens immediately."
        }
        confirmLabel={confirmStatus?.nextStatus === "ACTIVE" ? "Activate" : "Deactivate"}
        tone={confirmStatus?.nextStatus === "ACTIVE" ? "primary" : "danger"}
        loading={statusMutation.isPending}
        onConfirm={() =>
          statusMutation.mutate({ id: confirmStatus.user.id, nextStatus: confirmStatus.nextStatus })
        }
      >
        <div className="panel">
          <div className="t-sm strong">{confirmStatus?.user.fullName}</div>
          <div className="t-cap muted">{confirmStatus?.user.email ?? confirmStatus?.user.studentId}</div>
        </div>
      </ConfirmDialog>
    </>
  );
}
