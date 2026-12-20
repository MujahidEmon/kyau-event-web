"use client";

import Link from "next/link";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listMyCommittees } from "@/lib/api/committees";
import { listMyAssignments } from "@/lib/api/users";
import { useAuth } from "@/lib/auth-context";
import { formatDate, formatEnum, formatTitle } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { assignmentLinks, assignmentTypeLabel } from "@/lib/roles";

export default function MyRolesPage() {
  const { me } = useAuth();
  const assignments = useAuthedQuery({
    queryKey: queryKeys.myAssignments,
    queryFn: listMyAssignments,
    refetchInterval: 60_000,
  });
  const committees = useAuthedQuery({
    queryKey: queryKeys.myCommittees,
    queryFn: listMyCommittees,
    refetchInterval: 60_000,
  });

  const assignmentItems = assignments.data ?? [];
  const committeeItems = Array.isArray(committees.data) ? committees.data : [];
  const notificationsLink = (
    <Link className="btn secondary" href="/notifications">
      <Icon name="bell" size={15} />
      Notifications
    </Link>
  );

  return (
    <>
      <PageHeader
        title="My roles"
        description="Event roles and committee duties assigned to you. Each role unlocks the matching event pages."
        meta={<Badge tone="neutral">{me?.fullName ?? "Account"}</Badge>}
        actions={notificationsLink}
      />

      <Card>
        <div className="card-h">
          <div>
            <div className="t-card">Event roles</div>
            <div className="sub">
              Assigned by an event organizer or department head. You receive an in-app notification
              when a role is assigned or changed.
            </div>
          </div>
          <Badge tone={assignmentItems.length ? "brand" : "neutral"}>
            {assignmentItems.length} role{assignmentItems.length === 1 ? "" : "s"}
          </Badge>
        </div>

        {assignments.isPending ? (
          <SkeletonText lines={4} />
        ) : assignments.error ? (
          <ErrorState error={assignments.error} onRetry={() => assignments.refetch()} />
        ) : assignmentItems.length ? (
          <div className="col g10">
            {assignmentItems.map((assignment) => {
              const links = assignmentLinks(assignment);
              return (
                <div className="panel" key={assignment.id}>
                  <div className="row between g8 wrap">
                    <div style={{ minWidth: 200 }}>
                      <div className="t-card" style={{ fontSize: 14 }}>
                        {assignment.event?.title ?? "Event"}
                      </div>
                      <div className="t-cap muted">
                        {assignment.event?.category?.name ?? "Event"}
                        {assignment.event?.department?.code
                          ? ` · ${assignment.event.department.code}`
                          : ""}
                        {assignment.event?.startAt
                          ? ` · ${formatDate(assignment.event.startAt)}`
                          : ""}
                        {assignment.event?.venue ? ` · ${assignment.event.venue}` : ""}
                      </div>
                    </div>
                    <div className="row g6 wrap">
                      <Badge tone="brand">
                        {assignmentTypeLabel(assignment.assignmentType, assignment.customRole)}
                      </Badge>
                      {assignment.event?.status ? (
                        <StatusBadge status={assignment.event.status} />
                      ) : null}
                    </div>
                  </div>

                  {assignment.effectivePermissions?.length ? (
                    <div className="row g4 wrap mt8">
                      {assignment.effectivePermissions.slice(0, 6).map((key) => (
                        <span className="tag" key={key}>
                          {formatEnum(key.replace(":", " "))}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="row g6 wrap mt10">
                    {links.map((link) => (
                      <Link
                        key={`${assignment.id}-${link.href}-${link.label}`}
                        className="btn secondary s"
                        href={link.href}
                      >
                        <Icon name={link.icon} size={13} />
                        {link.label}
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon="shield"
            title="No event roles assigned yet"
            description="When an organizer assigns you to an event role (for example scanner, registration desk, committee member or volunteer), it appears here with the pages you need."
          />
        )}
      </Card>

      <Card className="mt16">
        <div className="card-h">
          <div>
            <div className="t-card">Committee memberships</div>
            <div className="sub">Your committees and their assigned tasks</div>
          </div>
          <Link className="btn ghost s" href="/committees">
            Open committees <Icon name="arrowr" size={13} />
          </Link>
        </div>
        {committees.isPending ? (
          <SkeletonText lines={3} />
        ) : committees.error ? (
          <ErrorState error={committees.error} onRetry={() => committees.refetch()} />
        ) : committeeItems.length ? (
          <div className="col g2">
            {committeeItems.map((committee) => (
              <Link className="qrow" key={committee.id} href="/committees">
                <span className="li-ic brand">
                  <Icon name="committee" size={15} />
                </span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="t-sm strong" style={{ display: "block" }}>
                    {committee.name ?? formatTitle(committee.type)}
                  </span>
                  <span className="t-cap muted ell" style={{ display: "block" }}>
                    {committee.event?.title ?? "Event"} ·{" "}
                    {formatTitle(committee.myRole ?? committee.roleInCommittee ?? "MEMBER")} ·{" "}
                    {committee.taskCount ?? 0} task{committee.taskCount === 1 ? "" : "s"}
                  </span>
                </span>
                <Icon name="chevr" size={14} />
              </Link>
            ))}
          </div>
        ) : (
          <EmptyState
            icon="committee"
            title="No committee memberships"
            description="Committee assignments will appear here when an organizer adds you."
          />
        )}
      </Card>
    </>
  );
}
