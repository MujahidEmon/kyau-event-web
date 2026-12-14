"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Card } from "@/components/ui/card";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { listPublicEvents } from "@/lib/api/events";
import { shouldRetryQuery } from "@/lib/errors";
import { formatDateTime } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

export function PublicEventsTeaser() {
  const { data, isPending, error, refetch } = useQuery({
    queryKey: queryKeys.publicEvents({ landing: true }),
    queryFn: () => listPublicEvents({ limit: 5, sort: "startAt" }),
    staleTime: 60_000,
    retry: shouldRetryQuery,
  });

  const events = data?.items ?? [];

  return (
    <Card>
      {isPending ? (
        <SkeletonText lines={4} />
      ) : error ? (
        <ErrorState
          error={error}
          title="Could not load the public calendar"
          onRetry={() => refetch()}
        />
      ) : events.length === 0 ? (
        <EmptyState
          icon="calendar"
          title="No published events right now"
          description="Approved and published events appear here automatically."
        />
      ) : (
        <div className="col g1">
          {events.map((event) => (
            <Link className="landing-event" href={`/discover/${event.id}`} key={event.id}>
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="t-sm strong">{event.title}</div>
                <div className="sub">
                  {[event.category?.name, event.venue].filter(Boolean).join(" · ") || "KYAU"}
                </div>
              </div>
              <div className="t-cap muted" style={{ whiteSpace: "nowrap" }}>
                {formatDateTime(event.startAt, { timeZone: event.timezone || undefined })}
              </div>
            </Link>
          ))}
        </div>
      )}
    </Card>
  );
}
