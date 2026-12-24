"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { SkeletonList, SkeletonTable } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listManagedEvents } from "@/lib/api/events";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { formatDate, formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { DashboardEventsTable } from "./events-table";

export function FacultyDashboard() {
  const { me } = useAuth();
  const { can } = usePermissions();
  const [now] = useState(() => Date.now());

  const managed = useAuthedQuery({
    queryKey: queryKeys.events("faculty-dashboard", { limit: 100, sort: "startAt" }),
    queryFn: () => listManagedEvents({ limit: 100, sort: "startAt" }),
    staleTime: 30_000,
  });
  const hodQueue = useAuthedQuery({
    queryKey: queryKeys.events("approvals-hod", { status: "PENDING_HOD_APPROVAL", limit: 20 }),
    queryFn: () =>
      listManagedEvents({ status: "PENDING_HOD_APPROVAL", limit: 20, sort: "startAt" }),
    enabled: can("event:hod_approve"),
    staleTime: 30_000,
  });

  const events = managed.data?.items ?? [];
  const ongoing = events.filter((event) => {
    if (event.derivedState?.ongoing) return true;
    const start = new Date(event.startAt).getTime();
    const end = new Date(event.endAt).getTime();
    return event.status === "PUBLISHED" && start <= now && end >= now;
  });
  const upcoming = events.filter(
    (event) =>
      new Date(event.startAt).getTime() > now &&
      !["CANCELLED", "ARCHIVED", "COMPLETED"].includes(event.status),
  );
  const pendingHod = events.filter((event) => event.status === "PENDING_HOD_APPROVAL");
  const pendingFinal = events.filter(
    (event) => event.status === "PENDING_SUPER_ADMIN_APPROVAL",
  );
  const approved = events.filter((event) => event.status === "APPROVED");
  const drafts = events.filter((event) => ["DRAFT", "REJECTED"].includes(event.status));
  const attentionEvents = [...drafts, ...pendingHod, ...pendingFinal, ...approved];
  const hodItems = hodQueue.data?.items ?? pendingHod;
  const firstName = me?.fullName?.split(" ")[0] ?? "";
  const departmentName = me?.department?.name ?? "your department";
  const isHod = can("event:hod_approve");

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome, ${firstName}` : "Faculty dashboard"}
        description={`Ongoing and upcoming events in ${departmentName}. You can manage every event in your department.`}
        meta={<Badge tone="brand">{isHod ? "HOD (Faculty)" : "Faculty"}</Badge>}
        actions={
          <>
            {can("event:create") ? (
              <Link className="btn primary" href="/events/new">
                <Icon name="plus" size={15} />
                Create event
              </Link>
            ) : null}
            {can("registration:create_self") ? (
              <Link className="btn secondary" href="/discover">
                <Icon name="events" size={15} />
                Browse & register
              </Link>
            ) : null}
            <Link className="btn secondary" href="/events">
              <Icon name="events" size={15} />
              Manage events
            </Link>
            {isHod || can("event:approve") ? (
              <Link className="btn secondary" href="/approvals">
                <Icon name="approve" size={15} />
                Approvals
              </Link>
            ) : null}
          </>
        }
      />

      <div className="scope">
        <Icon name="building" size={14} />
        <span>
          Department scope <span className="dotsep" /> <b>{departmentName}</b>
          {me?.department?.code ? ` (${me.department.code})` : ""} — sensitive changes on approved
          or published events require HOD approval
        </span>
      </div>

      <div className="statstrip">
        <div className="stat">
          <span className="lab">
            <Icon name="play" size={13} />
            Ongoing now
          </span>
          <span className="val">{formatNumber(ongoing.length)}</span>
          <span className="delta up">Happening today</span>
        </div>
        <div className="stat">
          <span className="lab">
            <Icon name="calendar" size={13} />
            Upcoming
          </span>
          <span className="val">{formatNumber(upcoming.length)}</span>
          <span className="delta">Scheduled in your department</span>
        </div>
        {isHod || can("event:approve") ? (
          <Link className="stat" href="/approvals">
            <span className="lab">
              <Icon name="clock" size={13} />
              {isHod ? "Needs HOD approval" : "Awaiting HOD"}
            </span>
            <span className="val">{formatNumber(hodItems.length)}</span>
            <span className={`delta ${hodItems.length ? "warn" : ""}`.trim()}>
              {hodItems.length ? "Faculty submissions" : "Nothing waiting"}
            </span>
          </Link>
        ) : (
          <div className="stat">
            <span className="lab">
              <Icon name="clock" size={13} />
              Awaiting HOD
            </span>
            <span className="val">{formatNumber(hodItems.length)}</span>
            <span className={`delta ${hodItems.length ? "warn" : ""}`.trim()}>
              {hodItems.length ? "Faculty submissions" : "Nothing waiting"}
            </span>
          </div>
        )}
        <div className="stat">
          <span className="lab">
            <Icon name="approve" size={13} />
            Awaiting final approval
          </span>
          <span className="val">{formatNumber(pendingFinal.length)}</span>
          <span className="delta">With the Super Admin</span>
        </div>
        <div className="stat">
          <span className="lab">
            <Icon name="edit" size={13} />
            Drafts & rejected
          </span>
          <span className="val">{formatNumber(drafts.length)}</span>
          <span className="delta">Ready to edit or submit</span>
        </div>
      </div>

      {managed.error ? (
        <Card className="mt16">
          <ErrorState error={managed.error} onRetry={() => managed.refetch()} />
        </Card>
      ) : null}

      <div className="split mt16">
        <Card className="flush">
          <div className="card-h" style={{ padding: "16px 16px 0", marginBottom: 12 }}>
            <div>
              <div className="t-card">Ongoing & upcoming events</div>
              <div className="sub">All events in {me?.department?.code ?? "your department"}</div>
            </div>
            <Link className="btn ghost s" href="/events">
              All events <Icon name="arrowr" size={13} />
            </Link>
          </div>
          {managed.isPending ? (
            <SkeletonTable rows={4} columns={4} />
          ) : (
            <DashboardEventsTable
              events={[...ongoing, ...upcoming]}
              showDepartment={false}
              emptyTitle="No ongoing or upcoming events"
              emptyDescription="Create an event for your department to get started."
            />
          )}
        </Card>

        <div className="col g16">
          {isHod ? (
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">HOD approval queue</div>
                  <div className="sub">Faculty submissions waiting on you</div>
                </div>
                <Link className="btn ghost s" href="/approvals">
                  Review
                </Link>
              </div>
              {hodQueue.isPending ? (
                <SkeletonList rows={3} />
              ) : hodItems.length ? (
                <div className="col g2">
                  {hodItems.slice(0, 6).map((event) => (
                    <Link key={event.id} className="qrow" href={`/events/${event.id}`}>
                      <span className="li-ic warn">
                        <Icon name="clock" size={15} />
                      </span>
                      <span className="grow" style={{ minWidth: 0 }}>
                        <span className="t-sm strong" style={{ display: "block" }}>
                          {event.title}
                        </span>
                        <span className="t-cap muted ell" style={{ display: "block" }}>
                          {event.category?.name ?? "Event"} · {formatDate(event.startAt)}
                        </span>
                      </span>
                      <Icon name="chevr" size={14} />
                    </Link>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon="approve"
                  title="No submissions waiting"
                  description="Faculty-created events in your department appear here for review."
                />
              )}
            </Card>
          ) : null}

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Needs attention</div>
                <div className="sub">Drafts, rejected and in-review events</div>
              </div>
            </div>
            {attentionEvents.length ? (
              <div className="col g2">
                {attentionEvents.slice(0, 8).map((event) => (
                  <Link key={event.id} className="qrow" href={`/events/${event.id}`}>
                    <span className="li-ic info">
                      <Icon name="events" size={15} />
                    </span>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="t-sm strong" style={{ display: "block" }}>
                        {event.title}
                      </span>
                      <span className="t-cap muted ell" style={{ display: "block" }}>
                        {event.status === "APPROVED"
                          ? "approved (legacy, not published)"
                          : event.status.replaceAll("_", " ").toLowerCase()}
                      </span>
                    </span>
                    <Icon name="chevr" size={14} />
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="check"
                title="Everything is clear"
                description="No drafts or pending approvals need your attention."
              />
            )}
          </Card>

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Faculty tools</div>
                <div className="sub">Event roles and venue requests</div>
              </div>
            </div>
            <div className="col g2">
              <Link className="qrow" href="/events">
                <span className="li-ic brand">
                  <Icon name="events" size={15} />
                </span>
                <span className="grow">
                  <span className="t-sm strong" style={{ display: "block" }}>
                    Manage department events
                  </span>
                  <span className="t-cap muted">Edit events and assign student event roles</span>
                </span>
                <Icon name="chevr" size={14} />
              </Link>
              <Link className="qrow" href="/my-roles">
                <span className="li-ic ok">
                  <Icon name="shield" size={15} />
                </span>
                <span className="grow">
                  <span className="t-sm strong" style={{ display: "block" }}>
                    My event roles
                  </span>
                  <span className="t-cap muted">Assignments outside your department role</span>
                </span>
                <Icon name="chevr" size={14} />
              </Link>
              {can("registration:create_self") ? (
                <Link className="qrow" href="/discover">
                  <span className="li-ic info">
                    <Icon name="calendar" size={15} />
                  </span>
                  <span className="grow">
                    <span className="t-sm strong" style={{ display: "block" }}>
                      Browse & register
                    </span>
                    <span className="t-cap muted">
                      Register for events that allow faculty participation
                    </span>
                  </span>
                  <Icon name="chevr" size={14} />
                </Link>
              ) : null}
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}
