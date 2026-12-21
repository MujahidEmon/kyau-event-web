"use client";

import Link from "next/link";
import { useState } from "react";
import { EventPicker } from "@/components/events/event-picker";
import { PageHeader } from "@/components/layout/page-header";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SkeletonList } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/state";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { getDepartmentSummary, getInstitutionSummary } from "@/lib/api/reports";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { queryKeys } from "@/lib/query-keys";
import { flattenReport, reportRowLabel } from "@/lib/report-data";

function ScalarList({ data }) {
  if (!data) return <p className="t-cap muted">No data.</p>;

  return (
    <div className="col g1">
      {flattenReport(data).map((row) => (
        <div className="kv" key={row.path.join(".") || "root"}>
          <span className="k">{reportRowLabel(row.path)}</span>
          <span className="v">{row.value}</span>
        </div>
      ))}
    </div>
  );
}

export default function ReportsIndexPage() {
  return (
    <PermissionGate
      any={["report:read_assigned", "report:read_dept", "report:read_any"]}
      title="Reports are not available to you"
      description="Reports need report:read_assigned, report:read_dept or report:read_any."
    >
      <ReportsContent />
    </PermissionGate>
  );
}

function ReportsContent() {
  const { me } = useAuth();
  const { can } = usePermissions();
  const [eventId, setEventId] = useState("");

  const canInstitution = can("report:read_any");
  const departmentId = me?.department?.id;
  const canDepartment = Boolean(departmentId) && can("report:read_dept") && !canInstitution;
  const canSeeSummary = canInstitution || canDepartment;

  const institution = useAuthedQuery({
    queryKey: queryKeys.institutionSummary,
    queryFn: getInstitutionSummary,
    enabled: canInstitution,
  });

  const department = useAuthedQuery({
    queryKey: queryKeys.departmentSummary(departmentId),
    queryFn: () => getDepartmentSummary(departmentId),
    enabled: canDepartment,
  });

  // A disabled query stays `isPending` forever, so choose the source only when
  // one is actually allowed instead of falling through to a skeleton.
  const active = canInstitution ? institution : department;
  const scopeLabel = canInstitution
    ? "Institution"
    : me?.department?.name ?? "Department";

  return (
    <>
      <PageHeader
        title="Reports"
        description={
          canSeeSummary
            ? `Server-computed roll-ups for ${scopeLabel}. Nothing is aggregated in the browser.`
            : "Open a report for an event you are assigned to. Server-computed, never aggregated in the browser."
        }
      />

      <div className="split">
        {canSeeSummary ? (
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">{scopeLabel} summary</div>
                <div className="sub">
                  {canInstitution ? "Institution-wide" : "Your department only"}
                </div>
              </div>
            </div>
            {active.isPending ? (
              <SkeletonList rows={4} avatar={false} lines={1} />
            ) : active.error ? (
              <ErrorState error={active.error} onRetry={() => active.refetch()} />
            ) : (
              <ScalarList data={active.data} />
            )}
          </Card>
        ) : null}

        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Event reports</div>
              <div className="sub">Pick an event for its detailed report.</div>
            </div>
          </div>
          <EventPicker
            value={eventId}
            onChange={setEventId}
            label="Event"
            anyPermissions={[
              "report:read_assigned",
              "report:read_dept",
              "report:read_any",
            ]}
          />
          <div className="row mt16">
            <Link
              className={`btn primary ${eventId ? "" : "disabled"}`.trim()}
              href={eventId ? `/events/${eventId}/reports` : "#"}
              aria-disabled={!eventId}
            >
              <Icon name="reports" size={15} />
              Open event report
            </Link>
          </div>
        </Card>
      </div>
    </>
  );
}
