"use client";

import Link from "next/link";
import { Icon } from "@/components/ui/icons";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listNotifications } from "@/lib/api/notifications";
import { queryKeys } from "@/lib/query-keys";

export function NotificationBell() {
  const { data } = useAuthedQuery({
    queryKey: queryKeys.notifications({ limit: 1, read: false }),
    queryFn: () => listNotifications({ limit: 1, read: false }),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  const unread = Number(data?.meta?.unread ?? 0);

  return (
    <Link className="ib plain bell" href="/notifications" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
      <Icon name="bell" size={18} />
      {unread > 0 ? (
        <span className="bell-badge" aria-hidden="true">
          {unread > 99 ? "99+" : unread}
        </span>
      ) : null}
    </Link>
  );
}
