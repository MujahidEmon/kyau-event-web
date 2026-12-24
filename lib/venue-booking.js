import { formatDate, formatTime } from "./format";

/** ISO bounds of the whole days an event touches, or null while a date is missing. */
export function bookingDays(startAt, endAt) {
  const start = new Date(startAt || NaN);
  const end = new Date(endAt || NaN);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  const to = new Date(end > start ? end : start);
  start.setHours(0, 0, 0, 0);
  to.setHours(23, 59, 59, 999);
  return { from: start.toISOString(), to: to.toISOString() };
}

/** "Venue booked by Dr Karim - CSE (5 Jan 2027, 10:00 am to 1:00 pm)" per booking. */
export function venueBookingNotes(bookings, startAt, endAt, ownEventId = null) {
  const days = bookingDays(startAt, endAt);
  if (!days) return [];
  return (bookings ?? [])
    .filter((booking) => !ownEventId || booking.eventId !== ownEventId)
    .map((booking) => ({ booking, start: new Date(booking.startAt), end: new Date(booking.endAt) }))
    .filter(({ start, end }) => start <= new Date(days.to) && end > new Date(days.from))
    .map(({ booking, start, end }) => {
      const who = booking.bookedBy
        ? ` by ${booking.bookedBy.name} - ${booking.bookedBy.department ?? "University"}`
        : "";
      const until =
        formatDate(start) === formatDate(end)
          ? formatTime(end)
          : `${formatDate(end)}, ${formatTime(end)}`;
      return {
        id: booking.id,
        text: `Venue booked${who} (${formatDate(start)}, ${formatTime(start)} to ${until})`,
        clash: start < new Date(endAt) && end > new Date(startAt),
      };
    });
}
