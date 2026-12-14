"use client";

import Link from "next/link";
import { CapacityMeter } from "@/components/ui/capacity-meter";
import { Icon } from "@/components/ui/icons";
import { formatDate, formatTime } from "@/lib/format";

function stateOf(event) {
  if (event.derivedState?.ongoing) return { label: "Happening now", tone: "live" };
  const ended = event.endAt ? new Date(event.endAt).getTime() < Date.now() : false;
  if (ended) return { label: "Event ended", tone: "closed" };
  if (event.derivedState?.registrationOpen) return { label: "Registration open", tone: "open" };
  return { label: "Registration closed", tone: "closed" };
}

export function EventCard({ event }) {
  const state = stateOf(event);
  const timeZone = event.timezone || undefined;
  const date = new Date(event.startAt);
  const validDate = !Number.isNaN(date.getTime());

  return (
    <Link className="dcard" href={`/discover/${event.id}`} aria-label={`Open ${event.title}`}>
      <div className="dcard-top">
        <span className="dcard-tag">{event.category?.name ?? "Event"}</span>
        <span className={`dcard-state ${state.tone}`}>{state.label}</span>
      </div>

      <div className="dcard-date">
        <span className="dcard-day">{validDate ? date.getDate() : "—"}</span>
        <span className="dcard-when">
          <b>{validDate ? formatDate(event.startAt, { timeZone }) : "Date to be announced"}</b>
          <span>{validDate ? formatTime(event.startAt, { timeZone }) : ""}</span>
        </span>
      </div>

      <h2 className="dcard-title">{event.title}</h2>

      <p className="dcard-meta">
        {[event.department?.code, event.venue].filter(Boolean).join(" · ") || "KYAU"}
      </p>

      <div className="dcard-foot">
        <CapacityMeter registered={event.registeredCount} capacity={event.capacity} />
        <Icon name="chevr" size={15} />
      </div>
    </Link>
  );
}
