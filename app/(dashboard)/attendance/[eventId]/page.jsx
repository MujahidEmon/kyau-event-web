"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/ui/badge";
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
import { correctAttendance, listAttendance, manualCheckIn } from "@/lib/api/attendance";
import { getEvent } from "@/lib/api/events";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDateTime, formatEnum } from "@/lib/format";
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
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [method, setMethod] = useState("");
  const [correcting, setCorrecting] = useState(null);
  const [correction, setCorrection] = useState({ correctionType: "UNDO", reason: "" });
  const [manual, setManual] = useState({ registrationId: "", reason: "" });
  const [manualOpen, setManualOpen] = useState(false);

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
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
      }),
    onSuccess: () => {
      toast.ok("Attendance corrected");
      setCorrecting(null);
      setCorrection({ correctionType: "UNDO", reason: "" });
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
      invalidate();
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
            {row.registration?.user?.fullName ?? row.registrationId?.slice(0, 8)}
          </div>
          <div className="sub mono">{row.registrationId}</div>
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
      render: (row) => <StatusBadge status={row.isValid === false ? "REVOKED" : "VERIFIED"} />,
    },
    {
      key: "actions",
      label: "",
      className: "act",
      render: (row) =>
        can("attendance:correct") ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setCorrecting(row);
              setCorrection({ correctionType: "UNDO", reason: "" });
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
          can("attendance:manual_checkin") ? (
            <Button onClick={() => setManualOpen(true)}>
              <Icon name="check" size={15} />
              Manual check-in
            </Button>
          ) : null
        }
      />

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
              disabled={correction.reason.trim().length < 3}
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
              setCorrection((current) => ({ ...current, correctionType: changeEvent.target.value }))
            }
          >
            <option value="UNDO">Undo check-in</option>
            <option value="REINSTATE">Reinstate check-in</option>
            <option value="EDIT">Edit record</option>
          </Select>
        </Field>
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
        onClose={() => setManualOpen(false)}
        title="Manual check-in"
        description="For SCANNER or ORGANIZER assignments only. The reason is audited."
        footer={
          <>
            <Button variant="secondary" onClick={() => setManualOpen(false)} disabled={runManual.isPending}>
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
          label="Registration ID"
          htmlFor="manual-registration"
          hint="Copy the registration id from the registrations tab."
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
            autoFocus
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
