"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/dialog";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { PermissionGate } from "@/components/ui/permission-gate";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { deleteVenue, getVenue, getVenueSchedule } from "@/lib/api/venues";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { formatDateTime, formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

export default function VenueDetailPage() {
  return (
    <PermissionGate
      any={["venue:manage"]}
      title="Venue management is not available to you"
      description="Only a Super Admin can manage the venue catalogue."
    >
      <VenueDetailContent />
    </PermissionGate>
  );
}

function VenueDetailContent() {
  const params = useParams();
  const venueId = params?.id;
  const router = useRouter();
  const toast = useToast();
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const venueQuery = useAuthedQuery({
    queryKey: queryKeys.venue(venueId),
    queryFn: () => getVenue(venueId),
    enabled: Boolean(venueId),
  });

  const scheduleQuery = useAuthedQuery({
    queryKey: queryKeys.venueSchedule(venueId),
    queryFn: () => getVenueSchedule(venueId),
    enabled: Boolean(venueId),
  });

  const remove = useMutation({
    mutationFn: () => deleteVenue(venueId),
    onSuccess: () => {
      toast.ok("Venue removed");
      queryClient.invalidateQueries({ queryKey: ["venues"] });
      router.push("/venues");
    },
    onError: (error) => {
      toast.error("Could not remove venue", describeError(error));
      setConfirmingDelete(false);
    },
  });

  if (venueQuery.isPending) {
    return (
      <div className="card">
        <SkeletonText lines={5} />
      </div>
    );
  }

  if (venueQuery.error) {
    return (
      <div className="card">
        <ErrorState error={venueQuery.error} onRetry={() => venueQuery.refetch()} />
      </div>
    );
  }

  const venue = venueQuery.data;
  const bookings = scheduleQuery.data?.bookings ?? [];

  return (
    <>
      <PageHeader
        title={venue?.name ?? "Venue"}
        description={[venue?.location, venue?.capacity ? `${formatNumber(venue.capacity)} seats` : null]
          .filter(Boolean)
          .join(" · ")}
        meta={
          <>
            <StatusBadge status={venue?.status} />
            {venue?.booked ? <Badge tone="warn">Booked now</Badge> : null}
          </>
        }
        actions={
          <>
            <Link className="btn secondary" href="/venues">
              <Icon name="back" size={15} />
              Venue catalogue
            </Link>
            {can("venue:manage") ? (
              <Button
                variant="danger"
                onClick={() => setConfirmingDelete(true)}
                disabled={venue?.status === "INACTIVE"}
              >
                <Icon name="trash" size={15} />
                Remove venue
              </Button>
            ) : null}
          </>
        }
      />

      {venue?.description ? (
        <Card>
          <p className="t-sm">{venue.description}</p>
        </Card>
      ) : null}

      <Card className="flush">
        <div className="card-h" style={{ padding: "16px 16px 0", marginBottom: 12 }}>
          <div>
            <div className="t-card">Upcoming bookings</div>
            <div className="sub">Rooms are booked automatically when an event is approved.</div>
          </div>
        </div>
        {scheduleQuery.isPending ? (
          <div style={{ padding: 16 }}>
            <SkeletonText lines={3} />
          </div>
        ) : scheduleQuery.error ? (
          <div style={{ padding: 16 }}>
            <ErrorState
              error={scheduleQuery.error}
              onRetry={() => scheduleQuery.refetch()}
            />
          </div>
        ) : bookings.length ? (
          <div className="twrap">
            <table className="dt wide">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Window</th>
                  <th>Purpose</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((booking) => (
                  <tr key={booking.id}>
                    <td>
                      <Link className="t-sm strong" href={`/events/${booking.eventId}`}>
                        {booking.event?.title ?? "Event"}
                      </Link>
                    </td>
                    <td className="nowrap" data-l="Window">
                      <span className="t-cap">{formatDateTime(booking.startAt)}</span>
                      <span className="t-cap muted"> → {formatDateTime(booking.endAt)}</span>
                    </td>
                    <td className="t-cap muted" data-l="Purpose">
                      {booking.purpose ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="calendar"
            title="No upcoming bookings"
            description="Approved events that select this room appear here automatically."
          />
        )}
      </Card>

      <ConfirmDialog
        open={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        title="Remove this venue?"
        description="The room is deactivated and removed from event selection. A venue with upcoming event bookings is refused with a 409."
        confirmLabel="Remove"
        tone="danger"
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
      >
        <div className="panel">
          <div className="t-sm strong">{venue?.name}</div>
          <div className="t-cap muted">{venue?.location ?? "No location set"}</div>
        </div>
      </ConfirmDialog>
    </>
  );
}
