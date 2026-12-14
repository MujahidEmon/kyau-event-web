"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { CapacityMeter } from "@/components/ui/capacity-meter";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { AnimatedNumber, motion } from "@/components/ui/motion";
import { getDashboard } from "@/lib/api/dashboard";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { formatDate, formatEnum, formatMoney, formatNumber, formatPercent } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const MotionLink = motion.create(Link);
const STAT_MOTION = {
  whileHover: { y: -2 },
  whileTap: { scale: 0.99 },
  transition: { type: "spring", stiffness: 320, damping: 26 },
};

function scopeBar(scope, departments) {
  if (scope === "INSTITUTION") {
    return (
      <div className="scope">
        <Icon name="shield" size={14} />
        <span>
          Institution-wide access <span className="dotsep" /> every department and
          event in scope
        </span>
      </div>
    );
  }
  if (scope === "DEPARTMENTS") {
    const names = departments.map((department) => department.name).join(" · ");
    return (
      <div className="scope">
        <Icon name="building" size={14} />
        <span>
          Scoped to <b>{names}</b> <span className="dotsep" /> assignments outside
          the department are hidden
        </span>
      </div>
    );
  }
  if (scope === "EVENTS") {
    return (
      <div className="scope">
        <Icon name="events" size={14} />
        <span>
          Scoped to <b>your assigned events</b> <span className="dotsep" /> other
          events are hidden
        </span>
      </div>
    );
  }
  return null;
}

export default function DashboardPage() {
  const { me, isAuthenticated } = useAuth();
  const { can } = usePermissions();
  const { data, error, isPending, refetch } = useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: getDashboard,
    enabled: isAuthenticated,
    // Counts are server-computed and not pushed; keep them near-live without
    // hammering the API.
    refetchInterval: 60_000,
  });

  const scope = data?.scope;
  const departments = data?.departments ?? [];
  const eventsByStatus = data?.events?.byStatus ?? {};
  const registrationsByStatus = data?.registrations?.byStatus ?? {};
  const paymentsByStatus = data?.payments?.byStatus ?? {};

  const live = Number(eventsByStatus.PUBLISHED ?? 0);
  const awaiting = Number(eventsByStatus.SUBMITTED ?? 0);
  const totalEvents = Number(data?.events?.total ?? 0);
  const totalRegistrations = Number(data?.registrations?.total ?? 0);
  const confirmed = Number(registrationsByStatus.CONFIRMED ?? 0);
  const pendingRegistrations = Number(registrationsByStatus.PENDING ?? 0);
  const toVerify =
    Number(paymentsByStatus.SUBMITTED ?? 0) + Number(paymentsByStatus.UNDER_REVIEW ?? 0);
  const verified = Number(paymentsByStatus.VERIFIED ?? 0);
  const attendance = Number(data?.attendance?.percentage ?? 0);
  const nextEvent = data?.upcomingEvents?.[0];
  const firstName = me?.fullName?.split(" ")[0] ?? "";

  const scopeDescription =
    scope === "INSTITUTION"
      ? "the institution"
      : scope === "DEPARTMENTS"
        ? departments.length === 1
          ? departments[0].name
          : "your departments"
        : scope === "EVENTS"
          ? "your assigned events"
          : "your account";

  const queues = [
    {
      key: "registrations",
      href: "/registrations",
      icon: "registrations",
      tone: "warn",
      count: pendingRegistrations,
      label: `${pendingRegistrations} registration${pendingRegistrations === 1 ? "" : "s"} need approval`,
      sub: pendingRegistrations ? "Manual-approval events, oldest first" : "Nothing waiting",
    },
    {
      key: "payments",
      href: "/payments",
      icon: "payments",
      tone: "act",
      count: toVerify,
      label: `${toVerify} payment submission${toVerify === 1 ? "" : "s"} to verify`,
      sub: toVerify ? `${formatMoney(data?.payments?.pendingAmount)} pending` : "Nothing waiting",
    },
    {
      key: "events",
      href: "/events",
      icon: "events",
      tone: "info",
      count: awaiting,
      label: `${awaiting} event${awaiting === 1 ? "" : "s"} awaiting approval`,
      sub: awaiting ? "Submitted and waiting for an approver" : "Nothing waiting",
    },
  ].filter((queue) => queue.count > 0);

  return (
    <>
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Overview"}
        description={`What is happening across ${scopeDescription}. Counts are scoped by the server.`}
        meta={scope && scope !== "NONE" ? <Badge tone="brand">{scope === "INSTITUTION" ? "Institution" : scope === "DEPARTMENTS" ? departments.length === 1 ? departments[0].code : "Departments" : "Assigned events"}</Badge> : null}
        actions={
          <>
            <button className="btn secondary" onClick={() => refetch()}>
              <Icon name="refresh" size={15} />
              Refresh
            </button>
            {can("event:create") ? (
              <Link className="btn primary" href="/events/new">
                <Icon name="plus" size={15} />
                Create event
              </Link>
            ) : null}
            {can("attendance:read_assigned") || can("event:read_dept") || can("event:read_assigned") ? (
              <Link className="btn secondary" href="/attendance">
                <Icon name="scan" size={15} />
                Attendance
              </Link>
            ) : null}
          </>
        }
      />

      {error ? (
        <Card>
          <ErrorState error={error} onRetry={() => refetch()} />
        </Card>
      ) : isPending ? (
        <div className="grid g-2">
          <Card>
            <SkeletonText lines={4} />
          </Card>
          <Card>
            <SkeletonText lines={4} />
          </Card>
        </div>
      ) : scope === "NONE" ? (
        <Card>
          <EmptyState
            icon="overview"
            title="No organizer scope yet"
            description="This account is authenticated but not attached to a department or event, so there is nothing to summarize. Browse the public calendar to find and register for events."
            action={
              <Link className="btn secondary sm" href="/discover">
                <Icon name="search" size={13} />
                Browse events
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          {scopeBar(scope, departments)}

          <div className="statstrip">
            <motion.button className="stat" onClick={() => refetch()} type="button" {...STAT_MOTION}>
              <span className="lab">
                <Icon name="events" size={13} />
                Live events
              </span>
              <span className="val">
                <AnimatedNumber value={live} format={formatNumber} />
              </span>
              <span className="delta">
                {formatNumber(awaiting)} awaiting approval
              </span>
            </motion.button>
            <MotionLink className="stat" href="/registrations" {...STAT_MOTION}>
              <span className="lab">
                <Icon name="registrations" size={13} />
                Registrations
              </span>
              <span className="val">
                <AnimatedNumber value={confirmed} format={formatNumber} />
              </span>
              <span className="delta up">
                <Icon name="check" size={11} />
                {formatNumber(totalRegistrations)} total submitted
              </span>
            </MotionLink>
            <MotionLink className="stat" href="/registrations" {...STAT_MOTION}>
              <span className="lab">
                <Icon name="clock" size={13} />
                Pending approval
              </span>
              <span className="val">
                <AnimatedNumber value={pendingRegistrations} format={formatNumber} />
              </span>
              <span className={`delta ${pendingRegistrations ? "warn" : ""}`.trim()}>
                {pendingRegistrations ? "Manual-approval queue" : "Queue empty"}
              </span>
            </MotionLink>
            <MotionLink className="stat" href="/payments" {...STAT_MOTION}>
              <span className="lab">
                <Icon name="wallet" size={13} />
                To verify
              </span>
              <span className="val">
                <AnimatedNumber value={toVerify} format={formatNumber} />
              </span>
              <span className={`delta ${toVerify ? "warn" : ""}`.trim()}>
                {formatNumber(toVerify)} submissions waiting
              </span>
            </MotionLink>
            <MotionLink className="stat" href="/reports" {...STAT_MOTION}>
              <span className="lab">
                <Icon name="payments" size={13} />
                Collected
              </span>
              <span className="val">{formatMoney(data?.payments?.verifiedAmount)}</span>
              <span className="delta up">
                <Icon name="check" size={11} />
                {formatNumber(verified)} verified
              </span>
            </MotionLink>
          </div>

          {nextEvent ? (
            <div
              className="card tight mt16"
              style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}
            >
              <span className="li-ic brand">
                <Icon name="calendar" size={17} />
              </span>
              <div className="grow" style={{ minWidth: 180 }}>
                <div className="t-sm strong">Next up · {nextEvent.title}</div>
                <div className="t-cap muted mt4">
                  {formatDate(nextEvent.startAt)}
                  {nextEvent.category?.name ? ` · ${nextEvent.category.name}` : ""}
                  {nextEvent.department?.code ? ` · ${nextEvent.department.code}` : ""}
                  {nextEvent.venue || nextEvent.venueRef?.name
                    ? ` · ${nextEvent.venue ?? nextEvent.venueRef.name}`
                    : ""}
                </div>
              </div>
              <div className="row g10 nextup-act">
                <CapacityMeter
                  registered={nextEvent.registeredCount}
                  capacity={nextEvent.capacity}
                />
                <Link className="btn s secondary" href={`/events/${nextEvent.id}`}>
                  Open
                </Link>
              </div>
            </div>
          ) : null}

          <div className="split mt16">
            <Card className="flush">
              <div className="card-h" style={{ padding: "16px 16px 0", marginBottom: 12 }}>
                <div>
                  <div className="t-card">Upcoming events</div>
                  <div className="sub">Published and starting soon</div>
                </div>
                <Link className="btn ghost s" href="/events">
                  All events <Icon name="arrowr" size={13} />
                </Link>
              </div>
              <div className="twrap">
                <table className="dt compact wide">
                  <thead>
                    <tr>
                      <th>Event</th>
                      <th>Dept</th>
                      <th>Starts</th>
                      <th className="num">Filled</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data?.upcomingEvents?.length ? (
                      data.upcomingEvents.map((event) => (
                        <tr key={event.id} className="click">
                          <td>
                            <Link href={`/events/${event.id}`}>
                              <div className="t-sm strong">{event.title}</div>
                              <div className="sub">
                                {event.category?.name ?? "Event"}
                                {event.derivedState?.registrationOpen ? " · registration open" : ""}
                              </div>
                            </Link>
                          </td>
                          <td data-l="Dept">
                            <span className="tag">{event.department?.code ?? "—"}</span>
                          </td>
                          <td className="nowrap" data-l="Starts">
                            {formatDate(event.startAt)}
                          </td>
                          <td className="num" data-l="Filled">
                            <CapacityMeter
                              registered={event.registeredCount}
                              capacity={event.capacity}
                            />
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4}>
                          <div className="empty" style={{ padding: "28px 16px" }}>
                            <div className="ei">
                              <Icon name="events" size={20} />
                            </div>
                            <h3>No upcoming events</h3>
                            <p>Published events in your scope will appear here.</p>
                          </div>
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Needs a decision</div>
                  <div className="sub">
                    {queues.length ? `${queues.length} queue${queues.length === 1 ? "" : "s"}` : "Everything is clear"}
                  </div>
                </div>
              </div>
              {queues.length ? (
                queues.map((queue) => (
                  <Link className="qrow" key={queue.key} href={queue.href}>
                    <span className={`li-ic ${queue.tone}`}>
                      <Icon name={queue.icon} size={15} />
                    </span>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="t-sm strong" style={{ display: "block" }}>
                        {queue.label}
                      </span>
                      <span className="t-cap muted ell" style={{ display: "block" }}>
                        {queue.sub}
                      </span>
                    </span>
                    <Icon name="chevr" size={14} />
                  </Link>
                ))
              ) : (
                <EmptyState
                  icon="check"
                  title="Queue is clear"
                  description="No registrations, payments or events are waiting on you today."
                />
              )}
            </Card>
          </div>

          <div className="grid g-2 mt16">
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Attendance</div>
                  <div className="sub">Checked in against confirmed registrations</div>
                </div>
              </div>
              <div className="row g16">
                <div className="donut" style={{ "--p": attendance }}>
                  <div>
                    <b className="num" style={{ fontSize: 18 }}>
                      {formatPercent(attendance)}
                    </b>
                  </div>
                </div>
                <div className="grow">
                  <div className="kv">
                    <span className="k">Attended</span>
                    <span className="v">{formatNumber(data?.attendance?.attended ?? 0)}</span>
                  </div>
                  <div className="kv">
                    <span className="k">Confirmed registrations</span>
                    <span className="v">
                      {formatNumber(data?.attendance?.confirmedRegistrations ?? 0)}
                    </span>
                  </div>
                  <div className="kv">
                    <span className="k">Scope</span>
                    <span className="v">{formatEnum(scope)}</span>
                  </div>
                </div>
              </div>
            </Card>

            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Registration status</div>
                  <div className="sub">Current pipeline across your scope</div>
                </div>
              </div>
              {Object.entries(registrationsByStatus).length ? (
                Object.entries(registrationsByStatus).map(([status, count]) => (
                  <div className="kv" key={status}>
                    <span className="k">
                      <StatusBadge status={status} />
                    </span>
                    <span className="v tnum">{formatNumber(count)}</span>
                  </div>
                ))
              ) : (
                <p className="t-cap muted">No registrations recorded yet.</p>
              )}
            </Card>
          </div>
        </>
      )}
    </>
  );
}
