"use client";

import { keepPreviousData, useMutation } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { REPORT_PDFS, ReportPdfButton } from "@/components/events/report-pdf-button";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { DataTable } from "@/components/ui/data-table";
import { Icon } from "@/components/ui/icons";
import { Select } from "@/components/ui/select";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { exportParticipants, getEventReport, listParticipants } from "@/lib/api/reports";
import { getEvent } from "@/lib/api/events";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { saveBlob } from "@/lib/download";
import { describeError } from "@/lib/errors";
import { formatDate, formatEnum, formatMoney, formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

function ScalarList({ data }) {
  if (!data) return <p className="t-cap muted">No data.</p>;
  const entries = Object.entries(data);
  if (!entries.length) return <p className="t-cap muted">No data.</p>;
  return (
    <div className="col g1">
      {entries.map(([key, value]) => {
        if (value === null || ["string", "number", "boolean"].includes(typeof value)) {
          const isMoneyKey = /amount|total|revenue|fee|price/i.test(key);
          const numeric =
            typeof value === "number"
              ? value
              : typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value))
                ? Number(value)
                : null;
          const display =
            isMoneyKey && numeric !== null
              ? formatMoney(numeric)
              : numeric !== null
                ? formatNumber(numeric)
                : value === null
                  ? "—"
                  : String(value);
          return (
            <div className="kv" key={key}>
              <span className="k">{formatEnum(key)}</span>
              <span className="v">{display}</span>
            </div>
          );
        }
        if (Array.isArray(value)) {
          if (!value.length) {
            return (
              <div className="kv" key={key}>
                <span className="k">{formatEnum(key)}</span>
                <span className="v">None</span>
              </div>
            );
          }
          if (typeof value[0] !== "object" || value[0] === null) {
            return (
              <div className="kv" key={key}>
                <span className="k">{formatEnum(key)}</span>
                <span className="v">{value.join(", ")}</span>
              </div>
            );
          }
          return (
            <div className="col g2" key={key}>
              <div className="t-cap muted">{formatEnum(key)}</div>
              {value.map((item, index) => (
                <div className="panel" key={index}>
                  <ScalarList data={item} />
                </div>
              ))}
            </div>
          );
        }
        if (typeof value === "object") {
          return Object.entries(value).map(([nestedKey, nestedValue]) => (
            <div className="kv" key={`${key}.${nestedKey}`}>
              <span className="k">
                {formatEnum(key)} · {formatEnum(nestedKey)}
              </span>
              <span className="v">
                {typeof nestedValue === "number" ? formatNumber(nestedValue) : String(nestedValue)}
              </span>
            </div>
          ));
        }
        return null;
      })}
    </div>
  );
}

export default function EventReportsPage() {
  return (
    <PermissionGate
      any={["report:read_assigned", "report:read_dept", "report:read_any"]}
      title="Reports are not available to you"
      description="Event reports need report access for the event or its department."
    >
      <EventReportsContent />
    </PermissionGate>
  );
}

function EventReportsContent() {
  const params = useParams();
  const eventId = params?.id;
  const { me } = useAuth();
  const { canForEvent } = usePermissions();
  const toast = useToast();
  const [status, setStatus] = useState("");
  const [participantsPage, setParticipantsPage] = useState(1);

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });
  const departmentId = eventQuery.data?.departmentId ?? me?.department?.id;
  const canExport = canForEvent("report:export", eventId, departmentId);

  const summary = useAuthedQuery({
    queryKey: queryKeys.eventReport(eventId, "summary"),
    queryFn: () => getEventReport(eventId, "summary"),
    enabled: Boolean(eventId),
  });
  const payments = useAuthedQuery({
    queryKey: queryKeys.eventReport(eventId, "payments"),
    queryFn: () => getEventReport(eventId, "payments"),
    enabled: Boolean(eventId),
  });
  const attendance = useAuthedQuery({
    queryKey: queryKeys.eventReport(eventId, "attendance"),
    queryFn: () => getEventReport(eventId, "attendance"),
    enabled: Boolean(eventId),
  });
  const committees = useAuthedQuery({
    queryKey: queryKeys.eventReport(eventId, "committees"),
    queryFn: () => getEventReport(eventId, "committees"),
    enabled: Boolean(eventId),
  });

  const participants = useAuthedQuery({
    queryKey: queryKeys.participants(eventId, { status, page: participantsPage }),
    queryFn: () => listParticipants(eventId, { status, page: participantsPage, limit: 20 }),
    enabled: Boolean(eventId),
    placeholderData: keepPreviousData,
  });

  const exportCsv = useMutation({
    mutationFn: () => exportParticipants(eventId, { status }),
    onSuccess: ({ blob, truncated }) => {
      saveBlob(blob, `participants-${eventId.slice(0, 8)}.csv`);
      toast.ok("Export downloaded", truncated ? "Truncated at 10 000 rows." : "");
    },
    onError: (mutationError) => toast.error("Export failed", describeError(mutationError)),
  });

  const columns = [
    {
      key: "studentName",
      label: "Participant",
      render: (row) => (
        <div>
          <div className="t-sm strong">{row.studentName ?? row.fullName ?? "Participant"}</div>
          <div className="sub">{row.studentId ?? ""}</div>
        </div>
      ),
    },
    { key: "status", label: "Status", render: (row) => formatEnum(row.status) },
    {
      key: "paymentStatus",
      label: "Payment",
      render: (row) => formatEnum(row.paymentStatus),
    },
    {
      key: "registeredAt",
      label: "Registered",
      className: "nowrap",
      render: (row) => <span className="t-cap muted">{formatDate(row.registeredAt)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Reports"
        description="All numbers come from the server; nothing is aggregated in the browser."
        actions={
          <>
            {Object.keys(REPORT_PDFS).map((kind) => (
              <ReportPdfButton key={kind} kind={kind} eventId={eventId} departmentId={departmentId} />
            ))}
            {canExport ? (
              <Button
                variant="secondary"
                loading={exportCsv.isPending}
                onClick={() => exportCsv.mutate()}
              >
                <Icon name="download" size={15} />
                Export CSV
              </Button>
            ) : null}
          </>
        }
      />
      {eventId ? <EventTabs eventId={eventId} /> : null}

      <div className="grid g-2">
        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Registrations</div>
              <div className="sub">Counts by status.</div>
            </div>
          </div>
          {summary.isPending ? (
            <SkeletonText lines={3} />
          ) : summary.error ? (
            <ErrorState error={summary.error} onRetry={() => summary.refetch()} />
          ) : (
            <ScalarList data={summary.data} />
          )}
        </Card>

        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Payments</div>
              <div className="sub">A null verified amount means it is withheld for your role.</div>
            </div>
          </div>
          {payments.isPending ? (
            <SkeletonText lines={3} />
          ) : payments.error ? (
            <ErrorState error={payments.error} onRetry={() => payments.refetch()} />
          ) : (
            <ScalarList data={payments.data} />
          )}
        </Card>

        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Attendance</div>
              <div className="sub">Attended against confirmed registrations.</div>
            </div>
          </div>
          {attendance.isPending ? (
            <SkeletonText lines={3} />
          ) : attendance.error ? (
            <ErrorState error={attendance.error} onRetry={() => attendance.refetch()} />
          ) : (
            <ScalarList data={attendance.data} />
          )}
        </Card>

        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Committees</div>
              <div className="sub">Task counts per committee.</div>
            </div>
          </div>
          {committees.isPending ? (
            <SkeletonText lines={3} />
          ) : committees.error ? (
            <ErrorState error={committees.error} onRetry={() => committees.refetch()} />
          ) : (
            <ScalarList data={committees.data} />
          )}
        </Card>
      </div>

      <Card className="flush mt16">
        <div style={{ padding: "16px 16px 12px" }}>
          <div className="row between wrap g10">
            <div>
              <div className="t-card">Participants</div>
              <div className="sub">
                Approved fields only. CSV export requires report:export.
              </div>
            </div>
            <Select
              aria-label="Filter participants"
              style={{ width: 180 }}
              value={status}
              onChange={(changeEvent) => {
                setStatus(changeEvent.target.value);
                setParticipantsPage(1);
              }}
            >
              <option value="">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="APPROVED">Approved</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="REJECTED">Rejected</option>
              <option value="CANCELLED">Cancelled</option>
              <option value="WITHDRAWN">Withdrawn</option>
            </Select>
          </div>
        </div>
        {participants.error ? (
          <ErrorState error={participants.error} onRetry={() => participants.refetch()} />
        ) : (
          <DataTable
            columns={columns}
            rows={participants.data?.items}
            rowKey={(row, index) =>
              `${row.studentId ?? row.studentName ?? "participant"}-${row.registeredAt ?? index}`
            }
            loading={participants.isPending}
            meta={participants.data?.meta}
            onPageChange={setParticipantsPage}
            ariaLabel="Event participants"
            empty={
              <EmptyState
                icon="registrations"
                title="No participants"
                description={`No participant matches this event${status ? ` with status ${formatEnum(status)}` : ""}.`}
              />
            }
            footer={
              me ? (
                <p className="t-cap muted" style={{ padding: "10px 16px" }}>
                  Exports include only approved participant fields.
                </p>
              ) : null
            }
          />
        )}
      </Card>
    </>
  );
}
