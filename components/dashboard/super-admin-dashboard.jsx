"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listDepartments } from "@/lib/api/departments";
import { listManagedEvents } from "@/lib/api/events";
import { listVenues } from "@/lib/api/venues";
import { useAuth } from "@/lib/auth-context";
import { formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { DashboardEventsTable } from "./events-table";

export function SuperAdminDashboard() {
  const { me } = useAuth();
  const zone = 15_000;

  const finalQueue = useAuthedQuery({
    queryKey: queryKeys.events("approvals-final", { status: "PENDING_SUPER_ADMIN_APPROVAL" }),
    queryFn: () =>
      listManagedEvents({ status: "PENDING_SUPER_ADMIN_APPROVAL", limit: 50, sort: "startAt" }),
    staleTime: zone,
  });
  const legacyQueue = useAuthedQuery({
    queryKey: queryKeys.events("approvals-final", { status: "SUBMITTED" }),
    queryFn: () => listManagedEvents({ status: "SUBMITTED", limit: 50, sort: "startAt" }),
    staleTime: zone,
  });
  const hodQueue = useAuthedQuery({
    queryKey: queryKeys.events("approvals-hod", { status: "PENDING_HOD_APPROVAL" }),
    queryFn: () =>
      listManagedEvents({ status: "PENDING_HOD_APPROVAL", limit: 50, sort: "startAt" }),
    staleTime: zone,
  });
  const venuesQuery = useAuthedQuery({
    queryKey: queryKeys.venues({ limit: 100 }),
    queryFn: () => listVenues({ limit: 100 }),
    staleTime: 30_000,
  });
  const departmentsQuery = useAuthedQuery({
    queryKey: queryKeys.departments({ limit: 100 }),
    queryFn: () => listDepartments({ limit: 100 }),
    staleTime: 30_000,
  });

  const finalEvents = [
    ...(finalQueue.data?.items ?? []),
    ...(legacyQueue.data?.items ?? []),
  ];
  const hodEvents = hodQueue.data?.items ?? [];
  const finalPending = finalQueue.isPending || legacyQueue.isPending;
  const finalError = finalQueue.error || legacyQueue.error;

  const venues = venuesQuery.data?.items ?? [];
  const venueTotal = Number(venuesQuery.data?.meta?.total ?? venues.length);
  const activeVenues = venues.filter((venue) => venue.status === "ACTIVE").length;
  const bookedVenues = venues.filter((venue) => venue.booked).length;

  const departments = departmentsQuery.data?.items ?? [];
  const departmentTotal = Number(departmentsQuery.data?.meta?.total ?? departments.length);
  const activeDepartments = departments.filter(
    (department) => department.status === "ACTIVE",
  ).length;

  const firstName = me?.fullName?.split(" ")[0] ?? "";

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome, ${firstName}` : "Super Admin"}
        description="Review approvals, manage venues and maintain departments."
        meta={<Badge tone="brand">Super Admin</Badge>}
        actions={
          <>
            <Link className="btn primary" href="/approvals">
              <Icon name="approve" size={15} />
              Approvals
            </Link>
            <Link className="btn secondary" href="/venues">
              <Icon name="building" size={15} />
              Venues
            </Link>
            <Link className="btn secondary" href="/departments">
              <Icon name="departments" size={15} />
              Departments
            </Link>
          </>
        }
      />

      <div className="scope">
        <Icon name="shield" size={14} />
        <span>
          Institution-wide access <span className="dotsep" /> event approvals, venue management
          and department administration
        </span>
      </div>

      <div className="statstrip">
        <Link className="stat" href="/approvals">
          <span className="lab">
            <Icon name="approve" size={13} />
            Final approval queue
          </span>
          <span className="val">{formatNumber(finalEvents.length)}</span>
          <span className={`delta ${finalEvents.length ? "warn" : ""}`.trim()}>
            {finalEvents.length ? "Awaiting your decision" : "Queue clear"}
          </span>
        </Link>
        <Link className="stat" href="/approvals">
          <span className="lab">
            <Icon name="clock" size={13} />
            HOD review queue
          </span>
          <span className="val">{formatNumber(hodEvents.length)}</span>
          <span className={`delta ${hodEvents.length ? "warn" : ""}`.trim()}>
            {hodEvents.length ? "Waiting on department heads" : "Nothing waiting"}
          </span>
        </Link>
        <Link className="stat" href="/venues">
          <span className="lab">
            <Icon name="building" size={13} />
            Venues
          </span>
          <span className="val">{formatNumber(venueTotal)}</span>
          <span className="delta">
            {formatNumber(activeVenues)} active venue{activeVenues === 1 ? "" : "s"}
          </span>
        </Link>
        <Link className="stat" href="/venues">
          <span className="lab">
            <Icon name="calendar" size={13} />
            Booked venues
          </span>
          <span className="val">{formatNumber(bookedVenues)}</span>
          <span className="delta">Venues booked right now</span>
        </Link>
        <Link className="stat" href="/departments">
          <span className="lab">
            <Icon name="departments" size={13} />
            Departments
          </span>
          <span className="val">{formatNumber(departmentTotal)}</span>
          <span className="delta">
            {formatNumber(activeDepartments)} active department
            {activeDepartments === 1 ? "" : "s"}
          </span>
        </Link>
      </div>

      <div className="split mt16">
        <div className="col g16">
          <Card className="flush">
            <div className="card-h" style={{ padding: "16px 16px 0", marginBottom: 12 }}>
              <div>
                <div className="t-card">Events awaiting final approval</div>
                <div className="sub">HOD-approved and admin/HOD submissions</div>
              </div>
              <Link className="btn ghost s" href="/approvals">
                Open approvals <Icon name="arrowr" size={13} />
              </Link>
            </div>
            {finalPending ? (
              <div style={{ padding: 16 }}>
                <SkeletonText lines={4} />
              </div>
            ) : finalError ? (
              <ErrorState
                error={finalError}
                onRetry={() => {
                  finalQueue.refetch();
                  legacyQueue.refetch();
                }}
              />
            ) : (
              <DashboardEventsTable
                events={finalEvents.slice(0, 6)}
                emptyTitle="No events waiting for final approval"
                emptyDescription="New submissions will appear here with an Approve / Reject queue."
              />
            )}
          </Card>

          <Card className="flush">
            <div className="card-h" style={{ padding: "16px 16px 0", marginBottom: 12 }}>
              <div>
                <div className="t-card">Awaiting HOD review</div>
                <div className="sub">Faculty submissions in department review</div>
              </div>
              <Link className="btn ghost s" href="/approvals">
                Open approvals <Icon name="arrowr" size={13} />
              </Link>
            </div>
            {hodQueue.isPending ? (
              <div style={{ padding: 16 }}>
                <SkeletonText lines={4} />
              </div>
            ) : hodQueue.error ? (
              <ErrorState error={hodQueue.error} onRetry={() => hodQueue.refetch()} />
            ) : (
              <DashboardEventsTable
                events={hodEvents.slice(0, 6)}
                emptyTitle="No submissions waiting on HODs"
                emptyDescription="Faculty submissions appear here while they wait for HOD review."
              />
            )}
          </Card>
        </div>

        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Administration shortcuts</div>
                <div className="sub">Approvals, venues and departments</div>
              </div>
            </div>
            <div className="col g2">
              <Link className="qrow" href="/approvals">
                <span className="li-ic brand">
                  <Icon name="approve" size={15} />
                </span>
                <span className="grow">
                  <span className="t-sm strong" style={{ display: "block" }}>
                    Review approvals
                  </span>
                  <span className="t-cap muted">
                    {finalEvents.length} final · {hodEvents.length} HOD stage
                  </span>
                </span>
                <Icon name="chevr" size={14} />
              </Link>
              <Link className="qrow" href="/venues">
                <span className="li-ic info">
                  <Icon name="building" size={15} />
                </span>
                <span className="grow">
                  <span className="t-sm strong" style={{ display: "block" }}>
                    Manage venues
                  </span>
                  <span className="t-cap muted">
                    {venueTotal} room{venueTotal === 1 ? "" : "s"} · {activeVenues} active
                  </span>
                </span>
                <Icon name="chevr" size={14} />
              </Link>
              <Link className="qrow" href="/departments">
                <span className="li-ic ok">
                  <Icon name="departments" size={15} />
                </span>
                <span className="grow">
                  <span className="t-sm strong" style={{ display: "block" }}>
                    Manage departments
                  </span>
                  <span className="t-cap muted">
                    {departmentTotal} department{departmentTotal === 1 ? "" : "s"} ·{" "}
                    {activeDepartments} active
                  </span>
                </span>
                <Icon name="chevr" size={14} />
              </Link>
            </div>
          </Card>

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Venue management</div>
                <div className="sub">Catalogue and current bookings</div>
              </div>
              <Link className="btn ghost s" href="/venues">
                All venues
              </Link>
            </div>
            {venuesQuery.isPending ? (
              <SkeletonText lines={4} />
            ) : venuesQuery.error ? (
              <ErrorState error={venuesQuery.error} onRetry={() => venuesQuery.refetch()} />
            ) : venues.length === 0 ? (
              <EmptyState
                icon="building"
                title="No venues yet"
                description="Add the first managed room in the venue catalogue."
                action={
                  <Link className="btn primary s" href="/venues">
                    <Icon name="plus" size={13} />
                    Manage venues
                  </Link>
                }
              />
            ) : (
              <div className="col g2">
                {venues.slice(0, 5).map((venue) => (
                  <Link key={venue.id} className="qrow" href={`/venues/${venue.id}`}>
                    <span className="li-ic info">
                      <Icon name="building" size={15} />
                    </span>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="t-sm strong ell" style={{ display: "block" }}>
                        {venue.name}
                      </span>
                      <span className="t-cap muted ell" style={{ display: "block" }}>
                        {venue.capacity
                          ? `${formatNumber(venue.capacity)} seats`
                          : "No capacity set"}
                        {venue.location ? ` · ${venue.location}` : ""}
                      </span>
                    </span>
                    <span className="row g6 wrap">
                      <StatusBadge status={venue.status} />
                      {venue.booked ? <Badge tone="warn">Booked</Badge> : null}
                    </span>
                    <Icon name="chevr" size={14} />
                  </Link>
                ))}
              </div>
            )}
            {venues.length > 0 ? (
              <Link className="btn secondary s mt12" href="/venues">
                <Icon name="building" size={13} />
                Open venue catalogue
              </Link>
            ) : null}
          </Card>

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Department management</div>
                <div className="sub">Departments and their status</div>
              </div>
              <Link className="btn ghost s" href="/departments">
                All departments
              </Link>
            </div>
            {departmentsQuery.isPending ? (
              <SkeletonText lines={4} />
            ) : departmentsQuery.error ? (
              <ErrorState
                error={departmentsQuery.error}
                onRetry={() => departmentsQuery.refetch()}
              />
            ) : departments.length === 0 ? (
              <EmptyState
                icon="departments"
                title="No departments yet"
                description="Create the first department to start organizing events."
                action={
                  <Link className="btn primary s" href="/departments">
                    <Icon name="plus" size={13} />
                    Manage departments
                  </Link>
                }
              />
            ) : (
              <div className="col g2">
                {departments.slice(0, 5).map((department) => (
                  <Link key={department.id} className="qrow" href="/departments">
                    <span className="li-ic ok">
                      <Icon name="departments" size={15} />
                    </span>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="t-sm strong ell" style={{ display: "block" }}>
                        {department.name}
                      </span>
                      <span className="t-cap muted mono" style={{ display: "block" }}>
                        {department.code}
                      </span>
                    </span>
                    <StatusBadge status={department.status} />
                    <Icon name="chevr" size={14} />
                  </Link>
                ))}
              </div>
            )}
            {departments.length > 0 ? (
              <Link className="btn secondary s mt12" href="/departments">
                <Icon name="departments" size={13} />
                Open departments
              </Link>
            ) : null}
          </Card>
        </div>
      </div>
    </>
  );
}
