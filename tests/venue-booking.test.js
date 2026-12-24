import { describe, expect, it } from "vitest";
import { bookingDays, venueBookingNotes } from "@/lib/venue-booking";

const at = (day, hour) => new Date(2027, 0, day, hour).toISOString();
const bookedBy = { name: "Dr Karim", department: "CSE" };

describe("venue booking notes", () => {
  it("names the booker for any booking on the event date and marks a clash", () => {
    const notes = venueBookingNotes(
      [
        { id: "same", eventId: "e1", startAt: at(5, 10), endAt: at(5, 13), bookedBy },
        { id: "later", eventId: "e2", startAt: at(5, 14), endAt: at(5, 16), bookedBy: { name: "Admin", department: null } },
        { id: "own", eventId: "mine", startAt: at(5, 12), endAt: at(5, 14), bookedBy },
        { id: "next-day", eventId: "e3", startAt: at(6, 10), endAt: at(6, 13), bookedBy },
      ],
      at(5, 12),
      at(5, 14),
      "mine",
    );
    expect(notes.map((note) => [note.id, note.clash])).toEqual([
      ["same", true],
      ["later", false],
    ]);
    expect(notes[0].text).toMatch(/^Venue booked by Dr Karim - CSE \(/);
    expect(notes[1].text).toMatch(/^Venue booked by Admin - University \(/);
  });

  it("shows nothing until both dates are set", () => {
    expect(bookingDays("", at(5, 14))).toBeNull();
    expect(venueBookingNotes([{ id: "x" }], at(5, 12), "")).toEqual([]);
  });
});
