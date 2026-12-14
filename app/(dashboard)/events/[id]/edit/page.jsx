"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { EventForm } from "@/components/events/event-form";
import { PageHeader } from "@/components/layout/page-header";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { AccessDenied, ErrorState } from "@/components/ui/state";
import { queryKeys } from "@/lib/query-keys";
import { getEvent } from "@/lib/api/events";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { usePermissions } from "@/lib/auth-context";

export default function EditEventPage() {
  const params = useParams();
  const eventId = params?.id;
  const { can } = usePermissions();

  const { data: event, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });

  if (isPending) {
    return (
      <div className="card">
        <SkeletonText lines={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="card">
        <ErrorState error={error} onRetry={() => refetch()} />
      </div>
    );
  }

  if (!can("event:update")) {
    return (
      <div className="card">
        <AccessDenied description="Editing events requires the event:update permission." />
      </div>
    );
  }

  return (
    <>
      <PageHeader
        title={`Edit · ${event.title}`}
        description="Dates and capacity lock once registrations exist; the server enforces it."
        actions={
          <Link className="btn secondary" href={`/events/${event.id}`}>
            <Icon name="back" size={15} />
            Back to event
          </Link>
        }
      />
      <EventForm mode="edit" event={event} />
    </>
  );
}
