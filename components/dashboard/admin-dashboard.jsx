"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { getDashboard } from "@/lib/api/dashboard";
import { listManagedEvents } from "@/lib/api/events";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { DashboardEventsTable } from "./events-table";

export function AdminDashboard() {
  const { me } = useAuth();
  const { can } = usePermissions();
  const dashboard = useAuthedQuery({
    queryKey: queryKeys.dashboard,
    queryFn: getDashboard,
    refetchInterval: 60_000,
  });
  const managed = useAuthedQuery({
    queryKey: queryKeys.events("admin-recent", { limit: 100, sort: "-createdAt" }),
    queryFn: () => listManagedEvents({ limit: 100, sort: "-createdAt" }),
    staleTime: 30_000,
  });

  const stats = dashboard.data;
  const byStatus = stats?.events?.byStatus ?? {};
  const events = managed.data?.items ?? [];
  const awaitingFinal = events.filter((event) => event.status === "PENDING_SUPER_ADMIN_APPROVAL");
  const awaitingHod = events.filter((event) => event.status === "PENDING_HOD_APPROVAL");
  const drafts = events.filter((event) => event.status === "DRAFT");
  const firstName = me?.fullName?.split(" ")[0] ?? "";

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome, ${firstName}` : "University Admin"}
        description="Create central university events and assign their event staff."
        meta={<Badge tone="brand">Admin</Badge>}
        actions={
          <>
            {can("event:create") ? (
              <Link className="btn primary" href="/events/new">
                <Icon name="plus" size={15} />
                Create event
              </Link>
            ) : null}
            <Link className="btn secondary" href="/events">
              <Icon name="events" size={15} />
              All events
            </Link>
          </>
        }
      />

      <div className="scope">
        <Icon name="shield" size={14} />
        <span>
          Central administration <span className="dotsep" /> university-wide events only;
          department events belong to their HOD
        </span>
      </div>

      <div className="statstrip">
        <Link className="stat" href="/events">
          <span className="lab">
            <Icon name="events" size={13} />
            Total events
          </span>
          <span className="val">{formatNumber(stats?.events?.total ?? events.length)}</span>
          <span className="delta">{formatNumber(byStatus.PUBLISHED ?? 0)} published</span>
        </Link>
        <Link className="stat" href="/events">
          <span className="lab">
            <Icon name="clock" size={13} />
            Awaiting Super Admin
          </span>
          <span className="val">{formatNumber(awaitingFinal.length)}</span>
          <span className={`delta ${awaitingFinal.length ? "warn" : ""}`.trim()}>
            Submitted for final approval
          </span>
        </Link>
        <Link className="stat" href="/events">
          <span className="lab">
            <Icon name="departments" size={13} />
            HOD review
          </span>
          <span className="val">{formatNumber(awaitingHod.length)}</span>
          <span className="delta">Faculty submissions in department review</span>
        </Link>
        <Link className="stat" href="/events">
          <span className="lab">
            <Icon name="edit" size={13} />
            Drafts
          </span>
          <span className="val">{formatNumber(drafts.length)}</span>
          <span className="delta">Waiting to be submitted</span>
        </Link>
        <Link className="stat" href="/events">
          <span className="lab">
            <Icon name="calendar" size={13} />
            Upcoming
          </span>
          <span className="val">{formatNumber(stats?.upcomingEvents?.length ?? 0)}</span>
          <span className="delta up">Published and starting soon</span>
        </Link>
      </div>

      {dashboard.error ? (
        <Card className="mt16">
          <ErrorState error={dashboard.error} onRetry={() => dashboard.refetch()} />
        </Card>
      ) : null}

      <div className="split mt16">
        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">My approval queue</div>
              <div className="sub">Events you submitted that are waiting for a decision</div>
            </div>
            <Link className="btn ghost s" href="/events">
              Manage events
            </Link>
          </div>
          {awaitingFinal.length || awaitingHod.length ? (
            <div className="col g2">
              {[...awaitingFinal, ...awaitingHod].slice(0, 6).map((event) => (
                <Link key={event.id} className="qrow" href={`/events/${event.id}`}>
                  <span className="li-ic warn">
                    <Icon name="clock" size={15} />
                  </span>
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="t-sm strong" style={{ display: "block" }}>
                      {event.title}
                    </span>
                    <span className="t-cap muted ell" style={{ display: "block" }}>
                      {event.status === "PENDING_HOD_APPROVAL"
                        ? "Awaiting HOD approval"
                        : "Awaiting Super Admin approval"}
                      {event.department?.code ? ` · ${event.department.code}` : ""}
                    </span>
                  </span>
                  <Icon name="chevr" size={14} />
                </Link>
              ))}
            </div>
          ) : (
            <EmptyState
              icon="approve"
              title="Nothing waiting"
              description="Submitted events appear here while they move through approval."
            />
          )}
        </Card>

        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Admin shortcuts</div>
              <div className="sub">Create events and inspect university operations</div>
            </div>
          </div>
          <div className="col g2">
            <Link className="qrow" href="/events/new">
              <span className="li-ic brand">
                <Icon name="plus" size={15} />
              </span>
              <span className="grow">
                <span className="t-sm strong" style={{ display: "block" }}>
                  Create a central university event
                </span>
                <span className="t-cap muted">
                  Choose an owning department and a University-wide audience
                </span>
              </span>
              <Icon name="chevr" size={14} />
            </Link>
            <Link className="qrow" href="/departments">
              <span className="li-ic info">
                <Icon name="departments" size={15} />
              </span>
              <span className="grow">
                <span className="t-sm strong" style={{ display: "block" }}>
                  Browse departments
                </span>
                <span className="t-cap muted">See event and user counts by department</span>
              </span>
              <Icon name="chevr" size={14} />
            </Link>
          </div>
        </Card>
      </div>

      <Card className="flush mt16">
        <div className="card-h" style={{ padding: "16px 16px 0", marginBottom: 12 }}>
          <div>
            <div className="t-card">Recent events across the university</div>
            <div className="sub">Every department, newest first</div>
          </div>
          <Link className="btn ghost s" href="/events">
            All events <Icon name="arrowr" size={13} />
          </Link>
        </div>
        {managed.isPending ? (
          <div style={{ padding: 16 }}>
            <SkeletonText lines={5} />
          </div>
        ) : managed.error ? (
          <ErrorState error={managed.error} onRetry={() => managed.refetch()} />
        ) : (
          <DashboardEventsTable
            events={events.slice(0, 10)}
            emptyTitle="No events yet"
            emptyDescription="Create the first university-wide event to get started."
          />
        )}
      </Card>
    </>
  );
}
