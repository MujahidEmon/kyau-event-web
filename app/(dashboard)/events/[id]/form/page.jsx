"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SkeletonText } from "@/components/ui/skeleton";
import { AccessDenied, EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { getEvent } from "@/lib/api/events";
import {
  createFormField,
  deleteFormField,
  listFormFields,
  updateFormField,
} from "@/lib/api/registrations";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError, toApiError } from "@/lib/errors";
import { formatTitle } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const FIELD_TYPES = ["TEXT", "TEXTAREA", "NUMBER", "DATE", "SELECT", "MULTISELECT", "CHECKBOX", "FILE"];
const OPTION_TYPES = ["SELECT", "MULTISELECT"];

const EMPTY_DRAFT = {
  label: "",
  fieldType: "TEXT",
  isRequired: false,
  optionsText: "",
  orderIndex: 0,
};

function toDraft(field) {
  return {
    label: field.label ?? "",
    fieldType: field.fieldType ?? "TEXT",
    isRequired: Boolean(field.isRequired),
    optionsText: Array.isArray(field.options) ? field.options.join(", ") : "",
    orderIndex: Number.isFinite(field.orderIndex) ? field.orderIndex : 0,
  };
}

export default function EventFormBuilderPage() {
  const params = useParams();
  const eventId = params?.id;
  const { me } = useAuth();
  const { canForEvent } = usePermissions();
  const queryClient = useQueryClient();
  const toast = useToast();

  const [editing, setEditing] = useState(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [formError, setFormError] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);

  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.formFields(eventId),
    queryFn: () => listFormFields(eventId),
    enabled: Boolean(eventId),
  });

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });
  const departmentId = eventQuery.data?.departmentId ?? me?.department?.id;
  const canEdit = canForEvent("event:update", eventId, departmentId);

  const fields = Array.isArray(data) ? data : data?.items ?? [];
  const sorted = [...fields].sort(
    (left, right) => (left.orderIndex ?? 0) - (right.orderIndex ?? 0),
  );

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.formFields(eventId) });

  const save = useMutation({
    mutationFn: (body) =>
      editing ? updateFormField(eventId, editing.id, body) : createFormField(eventId, body),
    onSuccess: () => {
      invalidate();
      closeDialog();
      toast.ok(editing ? "Question updated" : "Question added");
    },
    onError: (mutationError) => {
      const apiError = toApiError(mutationError);
      setFormError(describeError(apiError));
    },
  });

  const remove = useMutation({
    mutationFn: (fieldId) => deleteFormField(eventId, fieldId),
    onSuccess: () => {
      invalidate();
      setPendingDelete(null);
      toast.ok("Question removed");
    },
    onError: (mutationError) => {
      const apiError = toApiError(mutationError);
      setPendingDelete(null);
      toast.error(
        apiError.code === "field_has_answers" ? "Cannot remove this question" : "Remove failed",
        apiError.code === "field_has_answers"
          ? "Participants have already answered it, so the server keeps it. Hide it by relabelling instead."
          : describeError(apiError),
      );
    },
  });

  const closeDialog = () => {
    setDialogOpen(false);
    setEditing(null);
    setDraft(EMPTY_DRAFT);
    setFormError(null);
  };

  const openCreate = () => {
    setEditing(null);
    setDraft({ ...EMPTY_DRAFT, orderIndex: fields.length });
    setFormError(null);
    setDialogOpen(true);
  };

  const openEdit = (field) => {
    setEditing(field);
    setDraft(toDraft(field));
    setFormError(null);
    setDialogOpen(true);
  };

  const needsOptions = OPTION_TYPES.includes(draft.fieldType);

  const submit = () => {
    setFormError(null);
    const label = draft.label.trim();
    if (!label) {
      setFormError("Enter a label.");
      return;
    }

    const body = {
      label,
      fieldType: draft.fieldType,
      isRequired: Boolean(draft.isRequired),
      orderIndex: Number(draft.orderIndex) || 0,
    };

    if (needsOptions) {
      const options = draft.optionsText
        .split(",")
        .map((option) => option.trim())
        .filter(Boolean);
      if (options.length < 2) {
        setFormError("Add at least two options, separated by commas.");
        return;
      }
      body.options = options;
    } else if (editing) {
      body.options = null;
    }

    save.mutate(body);
  };

  const columns = [
    { key: "label", label: "Question", render: (row) => <b>{row.label}</b> },
    { key: "fieldType", label: "Type", render: (row) => formatTitle(row.fieldType) },
    {
      key: "isRequired",
      label: "Required",
      render: (row) => (row.isRequired ? "Yes" : "No"),
    },
    { key: "orderIndex", label: "Order" },
    {
      key: "actions",
      label: "",
      className: "actions",
      render: (row) => (
        <div className="row g4" style={{ justifyContent: "flex-end" }}>
          <IconButton label={`Edit ${row.label}`} small onClick={() => openEdit(row)}>
            <Icon name="edit" size={13} />
          </IconButton>
          <IconButton label={`Remove ${row.label}`} small onClick={() => setPendingDelete(row)}>
            <Icon name="trash" size={13} />
          </IconButton>
        </div>
      ),
    },
  ];

  if (!canEdit) {
    return (
      <div className="card">
        <AccessDenied
          title="The registration form is not available to you"
          description="Editing the registration form requires event:update on this event."
        />
      </div>
    );
  }

  return (
    <PermissionGate
      any={["event:update"]}
      description="Editing the registration form requires the event:update permission."
    >
      <PageHeader
        title="Registration form"
        description="Extra questions shown when someone registers. The standard fields are always collected."
        actions={
          <Button onClick={openCreate}>
            <Icon name="plus" size={15} />
            Add question
          </Button>
        }
      />
      <EventTabs eventId={eventId} />

      <Card className="flush">
        {isPending ? (
          <div style={{ padding: 16 }}>
            <SkeletonText lines={5} />
          </div>
        ) : error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={sorted}
            ariaLabel="Registration form questions"
            empty={
              <EmptyState
                icon="file"
                title="No extra questions"
                description="Add the first question participants should answer while registering."
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={dialogOpen}
        onClose={closeDialog}
        title={editing ? "Edit question" : "Add question"}
        description="Only label, type, required flag and order are sent to the server."
        footer={
          <>
            <Button variant="secondary" onClick={closeDialog}>
              Cancel
            </Button>
            <Button onClick={submit} loading={save.isPending}>
              {editing ? "Save question" : "Add question"}
            </Button>
          </>
        }
      >
        {formError ? (
          <div className="banner bad" role="alert">
            {formError}
          </div>
        ) : null}

        <Field label="Label" htmlFor="field-label">
          <Input
            id="field-label"
            value={draft.label}
            onChange={(event) => setDraft((current) => ({ ...current, label: event.target.value }))}
            placeholder="T-shirt size"
          />
        </Field>

        <div className="grid g-2">
          <Field label="Type" htmlFor="field-type">
            <Select
              id="field-type"
              value={draft.fieldType}
              onChange={(event) =>
                setDraft((current) => ({ ...current, fieldType: event.target.value }))
              }
            >
              {FIELD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {formatTitle(type)}
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Order" htmlFor="field-order" hint="Lower numbers appear first.">
            <Input
              id="field-order"
              type="number"
              min="0"
              value={draft.orderIndex}
              onChange={(event) =>
                setDraft((current) => ({ ...current, orderIndex: event.target.value }))
              }
            />
          </Field>
        </div>

        {needsOptions ? (
          <Field
            label="Options"
            htmlFor="field-options"
            hint="Comma separated. At least two."
          >
            <Textarea
              id="field-options"
              rows={3}
              value={draft.optionsText}
              onChange={(event) =>
                setDraft((current) => ({ ...current, optionsText: event.target.value }))
              }
              placeholder="CSE, EEE, BBA"
            />
          </Field>
        ) : null}

        <Switch
          id="field-required"
          label="Answer is required"
          description="Participants cannot submit without answering."
          checked={draft.isRequired}
          onChange={(event) =>
            setDraft((current) => ({ ...current, isRequired: event.target.checked }))
          }
        />
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        onConfirm={() => remove.mutate(pendingDelete.id)}
        title="Remove question?"
        description="Questions that already have answers cannot be removed."
        confirmLabel="Remove"
        tone="danger"
        loading={remove.isPending}
      >
        <div className="panel">
          <div className="t-sm strong">{pendingDelete?.label}</div>
          <div className="t-cap muted">{formatTitle(pendingDelete?.fieldType ?? "")}</div>
        </div>
      </ConfirmDialog>
    </PermissionGate>
  );
}
