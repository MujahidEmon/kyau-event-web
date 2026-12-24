"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { EventForm } from "@/components/events/event-form";
import { PageHeader } from "@/components/layout/page-header";
import { Icon } from "@/components/ui/icons";
import { SkeletonDetail } from "@/components/ui/skeleton";
import { AccessDenied, ErrorState } from "@/components/ui/state";
import { queryKeys } from "@/lib/query-keys";
import { getEvent } from "@/lib/api/events";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { usePermissions } from "@/lib/auth-context";
import { isSuperAdminCapability } from "@/lib/roles";
import { EVENT_EDITABLE_STATUSES } from "@/lib/event-actions";

export default function EditEventPage() {
  const params = useParams();
  const eventId = params?.id;
  const { can, canForEvent } = usePermissions();

  const { data: event, isPending, error, refetch } = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });

  if (isPending) {
    return (
      <SkeletonDetail />
    );
  }

  if (error) {
    return (
      <div className="card">
        <ErrorState error={error} onRetry={() => refetch()} />
      </div>
    );
  }

  if (!canForEvent("event:update", event.id, event.departmentId)) {
    return (
      <div className="card">
        <AccessDenied
          description={
            isSuperAdminCapability(can)
              ? "A Super Admin can approve or reject this event. Only its own team can edit it."
              : "Editing events requires the event:update permission."
          }
        />
      </div>
    );
  }

  if (!EVENT_EDITABLE_STATUSES.includes(event.status)) {
    return (
      <div className="card">
        <AccessDenied
          title="This event can no longer be edited"
          description={`Events in ${event.status} status are read-only.`}
          action={
            <Link className="btn secondary s" href={`/events/${event.id}`}>
              Back to event
            </Link>
          }
        />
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
