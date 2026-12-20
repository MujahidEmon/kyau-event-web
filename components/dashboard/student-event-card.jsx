"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";
import { getMediaContent } from "@/lib/api/media";
import { formatDate, formatMoney, formatNumber, formatTime } from "@/lib/format";

const DESCRIPTION_CLAMP = {
  display: "-webkit-box",
  WebkitLineClamp: 2,
  WebkitBoxOrient: "vertical",
  overflow: "hidden",
};

export function StudentEventCard({
  event,
  registration,
  accent = 0,
  canRegisterSelf,
  onRegister,
  now,
}) {
  const [cover, setCover] = useState({ mediaId: null, url: "" });

  useEffect(() => {
    const mediaId = event.coverMediaId;
    if (!mediaId) return undefined;
    let cancelled = false;
    let objectUrl = "";
    getMediaContent(mediaId)
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setCover({ mediaId, url: objectUrl });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [event.coverMediaId]);

  const coverUrl = cover.mediaId === event.coverMediaId ? cover.url : "";

  const timeZone = event.timezone || undefined;
  const ended = event.endAt ? new Date(event.endAt).getTime() < now : false;
  const registrationOpen = Boolean(event.derivedState?.registrationOpen) && !ended;
  const opensLater =
    event.registrationOpenAt && new Date(event.registrationOpenAt).getTime() > now && !ended;

  const capacity = Number(event.capacity) || 0;
  const registered = Number(event.registeredCount) || 0;
  const remaining = Math.max(capacity - registered, 0);
  const full = capacity > 0 && remaining === 0;
  const low = capacity > 0 && remaining > 0 && remaining <= Math.max(5, Math.ceil(capacity * 0.1));
  const canRegisterNow = !registration && registrationOpen && !full;

  const venue = event.venueRef?.name ?? event.venue ?? "Venue to be announced";
  const isPaid = Boolean(event.paymentConfig?.isPaid);
  const fee = isPaid
    ? formatMoney(event.paymentConfig.feeAmount, {
        currency: event.paymentConfig.currency ?? "BDT",
      })
    : "Free";

  let state;
  if (event.derivedState?.ongoing) {
    state = { label: "Happening now", tone: "live" };
  } else if (ended) {
    state = { label: "Event ended", tone: "closed" };
  } else if (registrationOpen) {
    state = full
      ? { label: "Full", tone: "closed" }
      : { label: "Registration open", tone: "open" };
  } else {
    state = { label: "Registration closed", tone: "closed" };
  }

  let seatsLabel = "Open capacity";
  if (capacity > 0) {
    seatsLabel = full
      ? "Full"
      : `${formatNumber(remaining)} seat${remaining === 1 ? "" : "s"} left`;
  }

  return (
    <article className="dcard">
      <div className={`dcard-cover cv-${accent % 4} ${coverUrl ? "has-cover" : ""}`.trim()}>
        {coverUrl ? (
          <Image className="dcard-cover-img" src={coverUrl} alt="" fill unoptimized />
        ) : null}
        <span className={`dcard-state ${state.tone}`}>
          <i />
          {state.label}
        </span>
        <span className="dcard-tag">{event.category?.name ?? "Event"}</span>
        {!coverUrl ? (
          <span className="dcard-motif" aria-hidden="true">
            <Icon name="sparkle" size={112} />
          </span>
        ) : null}
      </div>

      <div className="dcard-body">
        <h3 className="dcard-title" style={{ margin: 0 }}>
          {event.title}
        </h3>
        {event.description ? (
          <p className="t-cap muted" style={{ margin: 0, ...DESCRIPTION_CLAMP }}>
            {event.description}
          </p>
        ) : null}

        <div className="dcard-meta">
          <Icon name="calendar" size={14} />
          <span>
            {formatDate(event.startAt, { timeZone })}
            {event.startAt ? ` · ${formatTime(event.startAt, { timeZone })}` : ""}
          </span>
        </div>

        <div className="dcard-meta">
          <Icon name="pin" size={14} />
          <span className="dcard-place">{venue}</span>
          {event.department?.code ? (
            <>
              <span className="dot" />
              <span>{event.department.code}</span>
            </>
          ) : null}
        </div>

        {registration ? (
          <div className="row g6 wrap">
            <StatusBadge status={registration.status} />
            {registration.paymentStatus && registration.paymentStatus !== "WAIVED" ? (
              <StatusBadge status={registration.paymentStatus} />
            ) : null}
          </div>
        ) : (
          <div className="row g6 wrap">
            <Badge tone={isPaid ? "warn" : "ok"} dot={false}>
              {fee}
            </Badge>
            {event.requiresApproval ? (
              <Badge tone="neutral" dot={false}>
                Approval required
              </Badge>
            ) : null}
            {opensLater ? (
              <Badge tone="info" dot={false}>
                Opens {formatDate(event.registrationOpenAt, { timeZone })}
              </Badge>
            ) : null}
          </div>
        )}

        <div className="dcard-foot">
          <span className={`dcard-seats ${low ? "low" : ""}`.trim()}>{seatsLabel}</span>
          {registration ? (
            <Link className="btn secondary s" href={`/registrations/${registration.id}`}>
              View registration
            </Link>
          ) : canRegisterSelf && canRegisterNow ? (
            <Button size="s" onClick={() => onRegister?.(event)}>
              Register
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}
