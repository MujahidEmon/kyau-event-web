"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { ReportPdfButton } from "@/components/events/report-pdf-button";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { DataTable } from "@/components/ui/data-table";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SearchInput, Toolbar } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import {
  correctAttendance,
  listAttendance,
  lookupAttendanceParticipants,
  manualCheckIn,
} from "@/lib/api/attendance";
import { getEvent } from "@/lib/api/events";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDateTime, formatEnum, fromDateTimeInput } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const PAGE_SIZE = 20;

export default function EventAttendancePage() {
  return (
    <PermissionGate
      any={["attendance:read_assigned"]}
      title="Attendance is not available to you"
      description="Reading an event's attendance roster needs attendance:read_assigned on that event."
    >
      <EventAttendanceContent />
    </PermissionGate>
  );
}

function EventAttendanceContent() {
  const params = useParams();
  const eventId = params?.eventId;
  const { canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [method, setMethod] = useState("");
  const [correcting, setCorrecting] = useState(null);
  const [correction, setCorrection] = useState({
    correctionType: "UNDO",
    reason: "",
    method: "",
    checkedInAt: "",
  });
  const [manual, setManual] = useState({ registrationId: "", reason: "" });
  const [manualQuery, setManualQuery] = useState("");
  const debouncedManualQuery = useDebouncedValue(manualQuery, 250);
  const [manualOpen, setManualOpen] = useState(false);

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });
  const departmentId = eventQuery.data?.departmentId;
  const canManual = canForEvent("attendance:manual_checkin", eventId, departmentId);
  const canCorrect = canForEvent("attendance:correct", eventId, departmentId);

  const manualLookup = useAuthedQuery({
    queryKey: ["attendance-lookup", eventId, debouncedManualQuery],
    queryFn: () =>
      lookupAttendanceParticipants(eventId, {
        ...(debouncedManualQuery.trim() ? { q: debouncedManualQuery.trim() } : {}),
        limit: 20,
      }),
    enabled: manualOpen && Boolean(eventId),
    retry: false,
  });

  const filters = { page, limit: PAGE_SIZE, q: debouncedSearch, method };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.attendance(eventId, filters),
    queryFn: () => listAttendance(eventId, filters),
    enabled: Boolean(eventId),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["attendance", eventId] });
    queryClient.invalidateQueries({ queryKey: ["dashboard"] });
  };

  const applyCorrection = useMutation({
    mutationFn: () =>
      correctAttendance(correcting.id, {
        correctionType: correction.correctionType,
        reason: correction.reason.trim(),
        ...(correction.correctionType === "EDIT"
          ? {
              ...(correction.method ? { method: correction.method } : {}),
              ...(correction.checkedInAt
                ? { checkedInAt: fromDateTimeInput(correction.checkedInAt) }
                : {}),
            }
          : {}),
      }),
    onSuccess: () => {
      toast.ok("Attendance corrected");
      setCorrecting(null);
      setCorrection({ correctionType: "UNDO", reason: "", method: "", checkedInAt: "" });
      invalidate();
    },
    onError: (mutationError) => toast.error("Could not correct", describeError(mutationError)),
  });

  const runManual = useMutation({
    mutationFn: () =>
      manualCheckIn(eventId, {
        registrationId: manual.registrationId.trim(),
        reason: manual.reason.trim(),
      }),
    onSuccess: () => {
      toast.ok("Participant checked in");
      setManualOpen(false);
      setManual({ registrationId: "", reason: "" });
      setManualQuery("");
      invalidate();
      queryClient.invalidateQueries({ queryKey: ["attendance-lookup", eventId] });
    },
    onError: (mutationError) => toast.error("Check-in failed", describeError(mutationError)),
  });

  const columns = [
    {
      key: "participant",
      label: "Participant",
      render: (row) => (
        <div>
          <div className="t-sm strong">
            {row.registration?.user?.fullName ??
              (row.registration?.id || row.registrationId ? "Names hidden" : "Participant")}
          </div>
          <div className="sub mono">{row.registration?.id ?? row.registrationId ?? "—"}</div>
        </div>
      ),
    },
    { key: "method", label: "Method", render: (row) => formatEnum(row.method) },
    {
      key: "checkedInAt",
      label: "Checked in",
      className: "nowrap",
      render: (row) => <span className="t-cap">{formatDateTime(row.checkedInAt)}</span>,
    },
    {
      key: "status",
      label: "State",
      render: () => <Badge tone="ok">Checked in</Badge>,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) =>
        canCorrect ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCorrecting(row);
              setCorrection({ correctionType: "UNDO", reason: "", method: "", checkedInAt: "" });
            }}
          >
            Correct
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title={eventQuery.data ? `Attendance · ${eventQuery.data.title}` : "Attendance"}
        description="Check-in is atomic and event-scoped. Corrections are appended, never overwritten."
        actions={
          <>
            <ReportPdfButton kind="attendance" eventId={eventId} departmentId={departmentId} />
            {canManual ? (
              <Button onClick={() => setManualOpen(true)}>
                <Icon name="check" size={15} />
                Manual check-in
              </Button>
            ) : null}
          </>
        }
      />

      {data?.meta?.namesIncluded === false ? (
        <div className="banner info" style={{ marginBottom: 12 }}>
          <Icon name="info" size={15} />
          <span>
            Participant names are hidden for your role; registration ids are shown instead.
          </span>
        </div>
      ) : null}

      {eventQuery.error ? (
        <div className="banner bad" role="alert" style={{ marginBottom: 12 }}>
          <Icon name="alert" size={15} />
          <span>{describeError(eventQuery.error)}</span>
        </div>
      ) : null}

      {eventId ? <EventTabs eventId={eventId} /> : null}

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
                placeholder="Search attendance"
              />
              <Select
                aria-label="Filter by method"
                style={{ width: 160 }}
                value={method}
                onChange={(changeEvent) => {
                  setMethod(changeEvent.target.value);
                  setPage(1);
                }}
              >
                <option value="">Any method</option>
                <option value="QR">QR</option>
                <option value="MANUAL">Manual</option>
              </Select>
            </div>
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
                icon="qr"
                title="No check-ins yet"
                description="Scanned tickets appear here as participants arrive."
              />
            }
          />
        )}
      </Card>

      <Dialog
        open={Boolean(correcting)}
        onClose={() => setCorrecting(null)}
        title="Correct attendance"
        description="Corrections are append-only and audited."
        footer={
          <>
            <Button variant="secondary" onClick={() => setCorrecting(null)} disabled={applyCorrection.isPending}>
              Cancel
            </Button>
            <Button
              loading={applyCorrection.isPending}
              disabled={
                correction.reason.trim().length < 5 ||
                (correction.correctionType === "EDIT" &&
                  !correction.method &&
                  !correction.checkedInAt)
              }
              onClick={() => applyCorrection.mutate()}
            >
              Apply correction
            </Button>
          </>
        }
      >
        <Field label="Correction" htmlFor="correction-type">
          <Select
            id="correction-type"
            value={correction.correctionType}
            onChange={(changeEvent) =>
              setCorrection((current) => ({
                ...current,
                correctionType: changeEvent.target.value,
                method: "",
                checkedInAt: "",
              }))
            }
          >
            <option value="UNDO">Undo check-in</option>
            <option value="EDIT">Edit record</option>
          </Select>
        </Field>
        {correction.correctionType === "EDIT" ? (
          <div className="grid g-2">
            <Field
              label="New method"
              htmlFor="correction-method"
              hint="Leave blank to keep the current method."
            >
              <Select
                id="correction-method"
                value={correction.method}
                onChange={(changeEvent) =>
                  setCorrection((current) => ({ ...current, method: changeEvent.target.value }))
                }
              >
                <option value="">Keep current</option>
                <option value="QR">QR</option>
                <option value="MANUAL">Manual</option>
              </Select>
            </Field>
            <Field
              label="New check-in time"
              htmlFor="correction-checked-in-at"
              hint="Leave blank to keep the current time."
            >
              <Input
                id="correction-checked-in-at"
                type="datetime-local"
                value={correction.checkedInAt}
                onChange={(changeEvent) =>
                  setCorrection((current) => ({
                    ...current,
                    checkedInAt: changeEvent.target.value,
                  }))
                }
              />
            </Field>
          </div>
        ) : null}
        <Field label="Reason" htmlFor="correction-reason" required hint="5–300 characters.">
          <Textarea
            id="correction-reason"
            rows={4}
            value={correction.reason}
            onChange={(changeEvent) =>
              setCorrection((current) => ({ ...current, reason: changeEvent.target.value }))
            }
            autoFocus
          />
        </Field>
      </Dialog>

      <Dialog
        open={manualOpen}
        onClose={() => {
          setManualOpen(false);
          setManualQuery("");
        }}
        title="Manual check-in"
        description="Search for the participant by name or student ID, or paste a registration id. The reason is audited."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => {
                setManualOpen(false);
                setManualQuery("");
              }}
              disabled={runManual.isPending}
            >
              Cancel
            </Button>
            <Button
              loading={runManual.isPending}
              disabled={!manual.registrationId.trim() || manual.reason.trim().length < 5}
              onClick={() => runManual.mutate()}
            >
              Check in
            </Button>
          </>
        }
      >
        <Field
          label="Find participant"
          htmlFor="manual-search"
          hint="Search by name or student ID."
        >
          <Input
            id="manual-search"
            value={manualQuery}
            onChange={(changeEvent) => setManualQuery(changeEvent.target.value)}
            placeholder="Start typing a name or student ID"
            autoComplete="off"
          />
        </Field>
        {manualLookup.error ? (
          <div className="banner bad" role="alert" style={{ marginBottom: 10 }}>
            <Icon name="alert" size={15} />
            <span>{describeError(manualLookup.error)}</span>
          </div>
        ) : manualLookup.isPending ? (
          <p className="t-cap muted">Searching…</p>
        ) : (manualLookup.data ?? []).length ? (
          <div className="col g2" style={{ maxHeight: 180, overflowY: "auto", marginBottom: 12 }}>
            {(manualLookup.data ?? []).map((participant) => (
              <button
                key={participant.registrationId}
                type="button"
                className={`qrow ${manual.registrationId === participant.registrationId ? "pick" : ""}`.trim()}
                onClick={() =>
                  setManual((current) => ({
                    ...current,
                    registrationId: participant.registrationId,
                  }))
                }
              >
                <span className="grow" style={{ minWidth: 0, textAlign: "left" }}>
                  <span className="t-sm strong" style={{ display: "block" }}>
                    {participant.participantName ?? "Participant"}
                  </span>
                  <span className="t-cap muted">
                    {participant.studentId ?? participant.registrationId}
                    {participant.checkedIn ? " · already checked in" : ""}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="t-cap muted" style={{ marginBottom: 12 }}>
            No matching live registrations.
          </p>
        )}
        <Field
          label="Registration ID"
          htmlFor="manual-registration"
          hint="Select a search result above or paste a registration id."
          required
        >
          <Input
            id="manual-registration"
            value={manual.registrationId}
            onChange={(changeEvent) =>
              setManual((current) => ({ ...current, registrationId: changeEvent.target.value }))
            }
            className="mono"
            placeholder="00000000-0000-0000-0000-000000000000"
          />
        </Field>
        <Field label="Reason" htmlFor="manual-reason" required hint="5–300 characters.">
          <Textarea
            id="manual-reason"
            rows={3}
            value={manual.reason}
            onChange={(changeEvent) =>
              setManual((current) => ({ ...current, reason: changeEvent.target.value }))
            }
          />
        </Field>
      </Dialog>
    </>
  );
}
