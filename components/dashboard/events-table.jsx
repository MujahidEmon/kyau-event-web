"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/ui/badge";
import { CapacityMeter } from "@/components/ui/capacity-meter";
import { Icon } from "@/components/ui/icons";
import { formatDate } from "@/lib/format";

export function DashboardEventsTable({
  events = [],
  emptyTitle = "No events yet",
  emptyDescription = "Events in your scope will appear here.",
  showDepartment = true,
}) {
  if (!events.length) {
    return (
      <div className="empty" style={{ padding: "28px 16px" }}>
        <div className="ei">
          <Icon name="events" size={20} />
        </div>
        <h3>{emptyTitle}</h3>
        <p>{emptyDescription}</p>
      </div>
    );
  }

  return (
    <div className="twrap">
      <table className="dt compact wide">
        <thead>
          <tr>
            <th>Event</th>
            {showDepartment ? <th>Dept</th> : null}
            <th>Status</th>
            <th>Starts</th>
            <th className="num">Filled</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => (
            <tr key={event.id} className="click">
              <td>
                <Link href={`/events/${event.id}`}>
                  <div className="t-sm strong">{event.title}</div>
                  <div className="sub">
                    {event.category?.name ?? "Event"}
                    {event.derivedState?.ongoing ? " · ongoing" : ""}
                    {event.derivedState?.registrationOpen ? " · registration open" : ""}
                  </div>
                </Link>
              </td>
              {showDepartment ? (
                <td data-l="Dept">
                  <span className="tag">{event.department?.code ?? "—"}</span>
                </td>
              ) : null}
              <td data-l="Status">
                <StatusBadge status={event.status} />
              </td>
              <td className="nowrap" data-l="Starts">
                {formatDate(event.startAt)}
              </td>
              <td className="num" data-l="Filled">
                <CapacityMeter registered={event.registeredCount} capacity={event.capacity} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
