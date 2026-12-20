"use client";

import { keepPreviousData, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { Segmented, Toolbar } from "@/components/ui/segmented";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { SkeletonText } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/api/notifications";
import { describeError } from "@/lib/errors";
import { formatRelativeTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { usePermissions } from "@/lib/auth-context";

export default function NotificationsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { canAny } = usePermissions();
  const canOpenManagedEvent = canAny(["event:read_dept", "event:read_any", "event:read_assigned"]);
  const [filter, setFilter] = useState("");

  const filters = { limit: 50, read: filter === "" ? undefined : filter };
  const { data, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.notifications(filters),
    queryFn: () => listNotifications(filters),
    placeholderData: keepPreviousData,
  });

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });

  const readOne = useMutation({
    mutationFn: (id) => markNotificationRead(id),
    onSuccess: invalidate,
    onError: (mutationError) => toast.error("Could not mark read", describeError(mutationError)),
  });

  const readAll = useMutation({
    mutationFn: () => markAllNotificationsRead(),
    onSuccess: () => {
      toast.ok("All notifications marked read");
      invalidate();
    },
    onError: (mutationError) => toast.error("Could not update", describeError(mutationError)),
  });

  const unread = data?.meta?.unread ?? 0;

  return (
    <>
      <PageHeader
        title="Notifications"
        description="In-app only. Email and push delivery are not configured."
        meta={unread ? <Badge tone="warn">{unread} unread</Badge> : null}
        actions={
          <Button
            variant="secondary"
            onClick={() => readAll.mutate()}
            loading={readAll.isPending}
            disabled={!unread}
          >
            <Icon name="check" size={15} />
            Mark all read
          </Button>
        }
      />

      <Card>
        <Toolbar>
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "", label: "All" },
              { value: "false", label: "Unread" },
              { value: "true", label: "Read" },
            ]}
          />
          <Button variant="ghost" size="s" onClick={() => refetch()}>
            <Icon name="refresh" size={13} />
            Refresh
          </Button>
        </Toolbar>

        {isPending ? (
          <SkeletonText lines={6} />
        ) : error ? (
          <ErrorState error={error} onRetry={() => refetch()} />
        ) : data?.items?.length ? (
          <div className="col">
            {data.items.map((notification) => {
              const unread = !notification.readAt;
              const eventId = notification.data?.eventId;
              return (
                <div className="li" key={notification.id}>
                  <span className={`li-ic ${unread ? "act" : ""}`.trim()}>
                    <Icon name="bell" size={15} />
                  </span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="row between g8 wrap">
                      <span className="t-sm strong">{notification.title}</span>
                      <span className="t-cap muted">
                        {formatRelativeTime(notification.createdAt)}
                      </span>
                    </div>
                    <p className="t-cap muted">{notification.message ?? notification.body ?? ""}</p>
                    <div className="row g6 wrap" style={{ marginTop: 4 }}>
                      {notification.type ? (
                        <span className="tag">{notification.type}</span>
                      ) : null}
                      {eventId ? (
                        <Link
                          className="t-cap strong"
                          href={
                            canOpenManagedEvent ? `/events/${eventId}` : "/my-roles"
                          }
                        >
                          {canOpenManagedEvent ? "Open event →" : "View my roles →"}
                        </Link>
                      ) : null}
                    </div>
                  </div>
                  {unread ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => readOne.mutate(notification.id)}
                    >
                      Mark read
                    </Button>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : (
          <EmptyState
            icon="bell"
            title="Nothing here"
            description="Notifications about registrations, payments, and events appear here."
          />
        )}
      </Card>
    </>
  );
}
