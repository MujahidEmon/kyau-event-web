"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Field, Input } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SearchInput, Toolbar } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { createCategory, listCategories, updateCategory } from "@/lib/api/categories";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;
const APPROVED = [
  "Seminar",
  "Workshop",
  "Conference",
  "Training Session",
  "Department Tour",
  "Cultural Program",
];

export default function CategoriesPage() {
  return (
    <PermissionGate
      any={["category:create", "category:update"]}
      title="Categories are not available to you"
      description="Managing event categories requires category:create or category:update."
    >
      <CategoriesContent />
    </PermissionGate>
  );
}

function CategoriesContent() {
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [dialog, setDialog] = useState(null);
  const [form, setForm] = useState({ name: "" });
  const [formError, setFormError] = useState(null);

  const filters = { page, limit: PAGE_SIZE, q: debouncedSearch };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.categories(filters),
    queryFn: () => listCategories(filters),
    placeholderData: keepPreviousData,
  });

  const create = useMutation({
    mutationFn: () => createCategory({ name: form.name.trim() }),
    onSuccess: () => {
      toast.ok("Category created");
      setDialog(null);
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (mutationError) => setFormError(describeError(mutationError)),
  });

  const toggle = useMutation({
    mutationFn: ({ id, isActive }) => updateCategory(id, { isActive }),
    onSuccess: () => {
      toast.ok("Category updated");
      queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: (mutationError) => toast.error("Could not update", describeError(mutationError)),
  });

  const columns = [
    {
      key: "name",
      label: "Category",
      render: (row) => (
        <div>
          <div className="t-sm strong">{row.name}</div>
          <div className="sub mono">{row.slug}</div>
        </div>
      ),
    },
    {
      key: "status",
      label: "Status",
      render: (row) => <StatusBadge status={row.isActive ? "ACTIVE" : "INACTIVE"} />,
    },
    {
      key: "displayOrder",
      label: "Order",
      className: "num",
      render: (row) => <span className="tnum">{row.displayOrder ?? 0}</span>,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) =>
        can("category:update") ? (
          <div className="rowact">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => toggle.mutate({ id: row.id, isActive: !row.isActive })}
            >
              {row.isActive ? "Disable" : "Enable"}
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title="Categories"
        description="The six university-approved event categories. No other category can be created."
        actions={
          can("category:create") ? (
            <Button
              onClick={() => {
                setForm({ name: "" });
                setFormError(null);
                setDialog(true);
              }}
            >
              <Icon name="plus" size={15} />
              New category
            </Button>
          ) : null
        }
      />

      <Card className="flush">
        <div style={{ padding: "14px 16px 12px" }}>
          <Toolbar>
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                setPage(1);
              }}
              placeholder="Search categories"
            />
            <IconButton label="Refresh" onClick={() => refetch()}>
              <Icon name="refresh" size={15} />
            </IconButton>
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
                icon="categories"
                title="No categories"
                description="The six approved categories are created by the backend seed."
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={Boolean(dialog)}
        onClose={() => setDialog(null)}
        title="New category"
        description="Only the six approved category names are accepted."
        footer={
          <>
            <Button variant="secondary" onClick={() => setDialog(null)} disabled={create.isPending}>
              Cancel
            </Button>
            <Button onClick={() => create.mutate()} loading={create.isPending}>
              Create category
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
        <Field label="Name" htmlFor="category-name" required>
          <Input
            id="category-name"
            list="approved-categories"
            value={form.name}
            onChange={(event) => setForm({ name: event.target.value })}
            placeholder="Workshop"
            autoFocus
          />
        </Field>
        <datalist id="approved-categories">
          {APPROVED.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </Dialog>
    </>
  );
}
