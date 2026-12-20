"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { listDepartments } from "@/lib/api/departments";
import { listAssignableUsers } from "@/lib/api/events";
import { usePermissions } from "@/lib/auth-context";
import { formatNumber, initials } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { roleLabel } from "@/lib/roles";

const PAGE_SIZE = 25;
const MAX_LIMIT = 100;

function roleTone(roleName) {
  if (roleName === "STUDENT") return "brand";
  if (["FACULTY", "ORGANIZER", "DEPT_ADMIN"].includes(roleName)) return "info";
  return "neutral";
}

export function StaffAssignmentPicker({ eventId, value, onChange }) {
  const { can } = usePermissions();
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [role, setRole] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);

  const filters = {
    limit,
    ...(debouncedSearch.trim() ? { q: debouncedSearch.trim() } : {}),
    ...(role ? { role } : {}),
    ...(departmentId ? { departmentId } : {}),
  };

  const usersQuery = useAuthedQuery({
    queryKey: queryKeys.assignableUsers(eventId, filters),
    queryFn: () => listAssignableUsers(eventId, filters),
    enabled: Boolean(eventId),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });

  const departmentsQuery = useAuthedQuery({
    queryKey: queryKeys.departments({ limit: 100 }),
    queryFn: () => listDepartments({ limit: 100 }),
    enabled: can("department:read"),
    staleTime: 300_000,
  });

  const users = usersQuery.data?.items ?? [];
  const total = Number(usersQuery.data?.meta?.total ?? users.length);
  const departments = departmentsQuery.data?.items ?? [];
  const hasFilters = Boolean(search.trim() || role || departmentId);

  const clearFilters = () => {
    setSearch("");
    setRole("");
    setDepartmentId("");
    setLimit(PAGE_SIZE);
  };

  return (
    <div className="col g10">
      <Field label="Search people" htmlFor="assignee-search">
        <Input
          id="assignee-search"
          type="search"
          icon="search"
          value={search}
          onChange={(changeEvent) => {
            setSearch(changeEvent.target.value);
            setLimit(PAGE_SIZE);
          }}
          placeholder="Name, student ID, employee ID, email or contact no"
          autoComplete="off"
        />
      </Field>

      <div className="grid g-2">
        <Field label="Role" htmlFor="assignee-role">
          <Select
            id="assignee-role"
            value={role}
            onChange={(changeEvent) => {
              setRole(changeEvent.target.value);
              setLimit(PAGE_SIZE);
            }}
          >
            <option value="">All roles</option>
            <option value="FACULTY">Faculty</option>
            <option value="STUDENT">Students</option>
            <option value="FACULTY_STAFF">Faculty staff</option>
          </Select>
        </Field>
        <Field label="Department" htmlFor="assignee-department">
          <Select
            id="assignee-department"
            value={departmentId}
            disabled={departments.length === 0}
            onChange={(changeEvent) => {
              setDepartmentId(changeEvent.target.value);
              setLimit(PAGE_SIZE);
            }}
          >
            <option value="">All departments</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.code} · {department.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <div className="row between wrap g8">
        <span className="t-cap muted" aria-live="polite">
          {usersQuery.isPending || usersQuery.isFetching
            ? "Searching people…"
            : `${formatNumber(users.length)} of ${formatNumber(total)} people`}
        </span>
        {hasFilters ? (
          <Button variant="ghost" size="s" onClick={clearFilters}>
            <Icon name="x" size={13} />
            Clear filters
          </Button>
        ) : null}
      </div>

      {usersQuery.error ? (
        <ErrorState
          error={usersQuery.error}
          title="Could not load people"
          onRetry={() => usersQuery.refetch()}
        />
      ) : usersQuery.isPending ? (
        <SkeletonText lines={5} />
      ) : users.length === 0 ? (
        <EmptyState
          icon="search"
          title="No people found"
          description="Try a different name, student ID, employee ID, email, contact number, role or department."
          action={
            hasFilters ? (
              <Button variant="secondary" size="s" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : null
          }
        />
      ) : (
        <div
          className="grid g-2"
          role="listbox"
          aria-label="People matching the current filters"
          style={{ maxHeight: 340, overflowY: "auto", paddingRight: 4 }}
        >
          {users.map((user) => {
            const selected = value?.id === user.id;
            const meta = [
              user.studentId ? `ID ${user.studentId}` : null,
              user.employeeId ? `Employee ${user.employeeId}` : null,
              user.email,
              user.phone,
            ]
              .filter(Boolean)
              .join(" · ");

            return (
              <button
                key={user.id}
                type="button"
                role="option"
                aria-selected={selected}
                className="qrow"
                onClick={() => onChange?.(user)}
                style={
                  selected
                    ? {
                        background: "var(--brand-wash)",
                        boxShadow: "inset 0 0 0 1.5px var(--brand)",
                      }
                    : undefined
                }
              >
                <span className="av">{initials(user.fullName)}</span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="row g6 wrap">
                    <span className="t-sm strong ell">{user.fullName}</span>
                    {(user.roles ?? []).slice(0, 2).map((roleName) => (
                      <Badge key={roleName} tone={roleTone(roleName)} dot={false}>
                        {roleLabel(roleName)}
                      </Badge>
                    ))}
                  </span>
                  <span className="t-cap muted ell" style={{ display: "block" }}>
                    {user.department
                      ? `${user.department.code} · ${user.department.name}`
                      : "No department"}
                  </span>
                  <span className="t-cap muted ell" style={{ display: "block" }}>
                    {meta || "No contact details"}
                  </span>
                </span>
                {selected ? (
                  <span className="li-ic brand">
                    <Icon name="check" size={14} />
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      )}

      {users.length < total ? (
        <div className="row g8 wrap">
          <Button
            variant="secondary"
            size="s"
            loading={usersQuery.isFetching}
            onClick={() => setLimit((current) => Math.min(MAX_LIMIT, current + PAGE_SIZE))}
          >
            Load more people
          </Button>
          <span className="t-cap muted">
            Showing {formatNumber(users.length)} of {formatNumber(total)}
          </span>
        </div>
      ) : null}
    </div>
  );
}
