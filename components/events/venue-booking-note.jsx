"use client";

import { Icon } from "@/components/ui/icons";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { getVenueSchedule } from "@/lib/api/venues";
import { queryKeys } from "@/lib/query-keys";
import { bookingDays, venueBookingNotes } from "@/lib/venue-booking";

/**
 * Short note under the venue field when the room is taken on the chosen date.
 * `eventId` is the event being edited; its own booking is not a clash.
 */
export function VenueBookingNote({ venueId, startAt, endAt, eventId = null }) {
  const days = bookingDays(startAt, endAt);
  const enabled = Boolean(venueId && venueId !== "__current_venue__" && days);
  const { data, error } = useAuthedQuery({
    queryKey: [...queryKeys.venueSchedule(venueId), days],
    queryFn: () => getVenueSchedule(venueId, days),
    enabled,
  });
  if (!enabled) return null;
  if (error) return <p className="t-cap muted">Could not check whether this venue is booked.</p>;

  const notes = venueBookingNotes(data?.bookings, startAt, endAt, eventId);
  if (!notes.length) return null;
  const clash = notes.some((note) => note.clash);
  return (
    <div className={`banner ${clash ? "bad" : "warn"}`} role="status">
      <Icon name="building" size={15} />
      <span>
        {notes.map((note) => (
          <span key={note.id} style={{ display: "block" }}>
            {note.text}
          </span>
        ))}
        {clash ? "This is the same time as your event. Choose another venue or time." : null}
      </span>
    </div>
  );
}
