"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect } from "react";
import { RegistrationPanel } from "@/components/public/registration-panel";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { usePublicQuery } from "@/hooks/use-public-query";
import { getEvent } from "@/lib/api/events";
import { isNotFound, shouldRetryQuery } from "@/lib/errors";
import { formatDateTime, formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

export default function PublicEventPage() {
  const params = useParams();
  const eventId = params?.id;

  const { data: event, isPending, error, refetch } = usePublicQuery({
    queryKey: queryKeys.publicEvent(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
    retry: false,
  });

  useEffect(() => {
    if (!event?.title) return undefined;
    const previous = document.title;
    document.title = `${event.title} · KYAU Events`;
    return () => {
      document.title = previous;
    };
  }, [event?.title]);

  if (isPending) {
    return (
      <div className="public-page">
        <div className="card">
          <SkeletonText lines={6} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="public-page">
        <div className="card">
          {isNotFound(error) ? (
            <EmptyState
              icon="search"
              title="This event is not available"
              description="It may be private, unpublished, or no longer listed. Browse the public calendar for other events."
              action={
                <Link className="btn secondary sm" href="/discover">
                  <Icon name="back" size={13} />
                  Back to discover
                </Link>
              }
            />
          ) : (
            <ErrorState error={error} onRetry={() => refetch()} />
          )}
        </div>
      </div>
    );
  }

  const timeZone = event.timezone || undefined;
  const start = new Date(event.startAt);
  const end = new Date(event.endAt);
  const sameDay = start.toDateString() === end.toDateString();

  return (
    <div className="public-page event-view">
      <Link className="event-back" href="/discover">
        <Icon name="back" size={14} />
        All events
      </Link>

      <header className="event-hero">
        <div className="row g8 wrap">
          <span className="tag">{event.category?.name ?? "Event"}</span>
          {event.department ? <Badge tone="neutral">{event.department.code}</Badge> : null}
          {event.derivedState?.ongoing ? <Badge tone="info">Happening now</Badge> : null}
          {event.derivedState?.registrationOpen ? (
            <Badge tone="ok">Registration open</Badge>
          ) : null}
        </div>

        <h1>{event.title}</h1>
        {event.description ? <p className="lede">{event.description}</p> : null}

        <div className="event-facts">
          <div className="fact">
            <span className="fact-i">
              <Icon name="calendar" size={16} />
            </span>
            <span>
              <b>{formatDateTime(event.startAt, { timeZone })}</b>
              <span>
                {sameDay
                  ? `Ends ${formatDateTime(event.endAt, { timeZone })}`
                  : `Until ${formatDateTime(event.endAt, { timeZone })}`}
              </span>
            </span>
          </div>
          <div className="fact">
            <span className="fact-i">
              <Icon name="pin" size={16} />
            </span>
            <span>
              <b>{event.venueRef?.name ?? event.venue ?? "Venue to be announced"}</b>
              <span>{event.venueRef?.location ?? event.category?.name ?? "KYAU"}</span>
            </span>
          </div>
          <div className="fact">
            <span className="fact-i">
              <Icon name="users" size={16} />
            </span>
            <span>
              <b>{event.capacity ? `${formatNumber(event.capacity)} seats` : "Open capacity"}</b>
              <span>{formatNumber(event.registeredCount)} registered</span>
            </span>
          </div>
        </div>
      </header>

      <div className="event-grid">
        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Registration window</div>
                <div className="sub">Times shown in {event.timezone}.</div>
              </div>
            </div>
            <div className="grid g-2">
              <div className="kv">
                <span className="k">Opens</span>
                <span className="v">
                  {formatDateTime(event.registrationOpenAt, { timeZone })}
                </span>
              </div>
              <div className="kv">
                <span className="k">Closes</span>
                <span className="v">
                  {formatDateTime(event.registrationCloseAt, { timeZone })}
                </span>
              </div>
              <div className="kv">
                <span className="k">Approval</span>
                <span className="v">
                  {event.requiresApproval ? "Staff reviews each registration" : "Automatic"}
                </span>
              </div>
              <div className="kv">
                <span className="k">Waitlist</span>
                <span className="v">{event.allowWaitlist ? "Available when full" : "Not offered"}</span>
              </div>
            </div>
          </Card>

          {event.contactEmail || event.contactPhone ? (
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Contact</div>
                  <div className="sub">Questions about this event?</div>
                </div>
              </div>
              <div className="col g2">
                {event.contactEmail ? (
                  <a className="kv" href={`mailto:${event.contactEmail}`}>
                    <span className="k">Email</span>
                    <span className="v">{event.contactEmail}</span>
                  </a>
                ) : null}
                {event.contactPhone ? (
                  <a className="kv" href={`tel:${event.contactPhone}`}>
                    <span className="k">Phone</span>
                    <span className="v">{event.contactPhone}</span>
                  </a>
                ) : null}
              </div>
            </Card>
          ) : null}

          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Good to know</div>
                <div className="sub">How registration works.</div>
              </div>
            </div>
            <div className="what">
              <div className="ln">
                <Icon name="shield" size={14} />
                <span>The backend validates windows, audience, capacity and duplicates.</span>
              </div>
              <div className="ln">
                <Icon name="clock" size={14} />
                <span>Approval and payment status are tracked separately.</span>
              </div>
              <div className="ln">
                <Icon name="qr" size={14} />
                <span>Your QR ticket appears once the registration is confirmed.</span>
              </div>
            </div>
          </Card>
        </div>

        <aside className="event-aside">
          <RegistrationPanel event={event} />
        </aside>
      </div>
    </div>
  );
}
