"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EventRegistrationDialog } from "@/components/registrations/event-registration-dialog";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icons";
import { SearchInput, Toolbar } from "@/components/ui/segmented";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { listCategories } from "@/lib/api/categories";
import { listManagedEvents, listPublicEvents } from "@/lib/api/events";
import { listMyRegistrations } from "@/lib/api/registrations";
import { listMyAssignments } from "@/lib/api/users";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { formatDate, formatNumber } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import {
  clearRegistrationDraft,
  getRegistrationDrafts,
  REGISTRATION_DRAFTS_EVENT,
} from "@/lib/registration-drafts";
import {
  assignmentLinks,
  assignmentTypeLabel,
  isFacultyParticipantAccount,
} from "@/lib/roles";
import { StudentEventCard } from "./student-event-card";

const ACTIVE_REGISTRATION_STATUSES = ["PENDING", "APPROVED", "CONFIRMED", "WAITLISTED"];
const CLOSING_SOON_MS = 3 * 24 * 60 * 60 * 1000;

function isFull(event) {
  const capacity = Number(event?.capacity) || 0;
  const registered = Number(event?.registeredCount) || 0;
  return capacity > 0 && registered >= capacity;
}

export function StudentDashboard() {
  const { me } = useAuth();
  const { can } = usePermissions();
  const canRegisterSelf = can("registration:create_self");
  const facultyParticipant = isFacultyParticipantAccount(me);
  const firstName = me?.fullName?.split(" ")[0] ?? "";

  const [rangeAnchor] = useState(() => new Date().toISOString());
  const [now] = useState(() => Date.now());
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [drafts, setDrafts] = useState([]);

  useEffect(() => {
    const refresh = () => setDrafts(getRegistrationDrafts(me?.id));
    refresh();
    window.addEventListener(REGISTRATION_DRAFTS_EVENT, refresh);
    return () => window.removeEventListener(REGISTRATION_DRAFTS_EVENT, refresh);
  }, [me?.id]);

  const eventsQuery = useAuthedQuery({
    queryKey: queryKeys.publicEvents({
      limit: 100,
      sort: "startAt",
      endsAfter: rangeAnchor,
    }),
    queryFn: () =>
      listPublicEvents({ limit: 100, sort: "startAt", endsAfter: rangeAnchor }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const registrationsQuery = useAuthedQuery({
    queryKey: queryKeys.myRegistrations({ limit: 100 }),
    queryFn: () => listMyRegistrations({ limit: 100 }),
    staleTime: 30_000,
    refetchInterval: 60_000,
  });
  const categoriesQuery = useAuthedQuery({
    queryKey: queryKeys.categories({ isActive: true, limit: 100 }),
    queryFn: () => listCategories({ isActive: true, limit: 100 }),
    staleTime: 300_000,
  });
  const assignmentsQuery = useAuthedQuery({
    queryKey: queryKeys.myAssignments,
    queryFn: listMyAssignments,
    refetchInterval: 60_000,
  });
  const canListManaged =
    can("event:read_dept") || can("event:read_any") || can("event:create");
  const managedEventsQuery = useAuthedQuery({
    queryKey: queryKeys.events("participant-managed", { limit: 100 }),
    queryFn: () => listManagedEvents({ limit: 100, sort: "-createdAt" }),
    enabled: canListManaged,
    staleTime: 60_000,
  });

  const events = eventsQuery.data?.items ?? [];
  const categories = categoriesQuery.data?.items ?? [];
  const registrations = registrationsQuery.data?.items ?? [];
  const roles = assignmentsQuery.data ?? [];
  const organizerEventIds = new Set(
    roles
      .filter(
        (assignment) =>
          ["ORGANIZER", "EVENT_ORGANIZER"].includes(assignment.assignmentType) ||
          (assignment.effectivePermissions ?? []).includes("event:update"),
      )
      .map((assignment) => assignment.eventId ?? assignment.event?.id)
      .filter(Boolean),
  );
  const ownedEventIds = new Set(
    (managedEventsQuery.data?.items ?? [])
      .filter((event) => me?.id && event.createdById === me.id)
      .map((event) => event.id),
  );
  const canRegisterForEvent = (event) =>
    canRegisterSelf &&
    !organizerEventIds.has(event.id) &&
    !ownedEventIds.has(event.id) &&
    (!facultyParticipant || event.facultyRegistrationEnabled !== false);

  const activeRegistrations = registrations.filter((registration) =>
    ACTIVE_REGISTRATION_STATUSES.includes(registration.status),
  );
  const registrationByEvent = new Map();
  for (const registration of activeRegistrations) {
    if (!registrationByEvent.has(registration.eventId)) {
      registrationByEvent.set(registration.eventId, registration);
    }
  }

  const draftItems = drafts
    .map((draft) => ({ draft, event: events.find((item) => item.id === draft.eventId) }))
    .filter(
      ({ draft, event }) =>
        event &&
        !registrationByEvent.has(event.id) &&
        canRegisterForEvent(event),
    );

  const query = search.trim().toLowerCase();
  const visibleEvents = events.filter((event) => {
    if (organizerEventIds.has(event.id) || ownedEventIds.has(event.id)) return false;
    if (categoryId && event.categoryId !== categoryId) return false;
    if (!query) return true;
    const haystack = [
      event.title,
      event.description,
      event.venue,
      event.venueRef?.name,
      event.department?.name,
      event.department?.code,
      event.category?.name,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });

  const openForRegistration = visibleEvents.filter(
    (event) =>
      event.derivedState?.registrationOpen &&
      !isFull(event) &&
      canRegisterForEvent(event),
  ).length;
  const ongoingCount = events.filter((event) => event.derivedState?.ongoing).length;
  const closingSoonCount = events.filter((event) => {
    if (!event.derivedState?.registrationOpen || !event.registrationCloseAt) return false;
    const closeAt = new Date(event.registrationCloseAt).getTime();
    return closeAt >= now && closeAt - now <= CLOSING_SOON_MS;
  }).length;
  const hasFilters = Boolean(search || categoryId);

  const refreshAll = () => {
    eventsQuery.refetch();
    registrationsQuery.refetch();
    assignmentsQuery.refetch();
    if (managedEventsQuery.isEnabled) managedEventsQuery.refetch();
  };

  return (
    <>
      <PageHeader
        title={firstName ? `Hi, ${firstName}` : "Events"}
        description="Discover published events and register with your university account."
        meta={<Badge tone="brand">Events</Badge>}
        actions={
          <Button variant="secondary" onClick={refreshAll}>
            <Icon name="refresh" size={15} />
            Refresh
          </Button>
        }
      />

      <div className="statstrip">
        <div className="stat">
          <span className="lab">
            <Icon name="events" size={13} />
            Events available
          </span>
          <span className="val">{formatNumber(events.length)}</span>
          <span className="delta up">Upcoming and ongoing events</span>
        </div>
        <div className="stat">
          <span className="lab">
            <Icon name="calendar" size={13} />
            Registration open
          </span>
          <span className="val">{formatNumber(openForRegistration)}</span>
          <span className={`delta ${openForRegistration ? "up" : ""}`.trim()}>
            {openForRegistration ? "Accepting registrations now" : "Nothing open right now"}
          </span>
        </div>
        <div className="stat">
          <span className="lab">
            <Icon name="registrations" size={13} />
            My registrations
          </span>
          <span className="val">{formatNumber(activeRegistrations.length)}</span>
          <span className="delta">Active registrations for events</span>
        </div>
        <div className="stat">
          <span className="lab">
            <Icon name="play" size={13} />
            Happening now
          </span>
          <span className="val">{formatNumber(ongoingCount)}</span>
          <span className="delta">Events in progress</span>
        </div>
        <div className="stat">
          <span className="lab">
            <Icon name="clock" size={13} />
            Closing soon
          </span>
          <span className="val">{formatNumber(closingSoonCount)}</span>
          <span className={`delta ${closingSoonCount ? "warn" : ""}`.trim()}>
            {closingSoonCount ? "Registration closes within 3 days" : "No near deadlines"}
          </span>
        </div>
      </div>

      {draftItems.length ? (
        <div className="col g8 mt16">
          {draftItems.map(({ draft, event }) => (
            <div className="banner warn reg-draft-bar" key={draft.eventId} role="status">
              <Icon name="note" size={15} />
              <span className="grow">
                Complete the registration for <strong>{event.title}</strong>
              </span>
              <Button size="s" onClick={() => setSelectedEvent(event)}>
                Resume
              </Button>
              <button
                type="button"
                className="ib plain sm"
                aria-label={`Discard draft for ${event.title}`}
                onClick={() => clearRegistrationDraft(me?.id, draft.eventId)}
              >
                <Icon name="x" size={13} />
              </button>
            </div>
          ))}
        </div>
      ) : null}

      {registrationsQuery.error ? (
        <div className="mt16">
          <Card>
            <ErrorState
              error={registrationsQuery.error}
              title="Could not load your registrations"
              onRetry={() => registrationsQuery.refetch()}
            />
          </Card>
        </div>
      ) : null}

      {activeRegistrations.length ? (
        <div className="mt16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">My registrations</div>
                <div className="sub">Events you are registered for and their current status.</div>
              </div>
            </div>
            <div className="col g2">
              {activeRegistrations.slice(0, 6).map((registration) => (
                <Link
                  key={registration.id}
                  className="qrow"
                  href={`/registrations/${registration.id}`}
                >
                  <span className="li-ic brand">
                    <Icon name="registrations" size={15} />
                  </span>
                  <span className="grow" style={{ minWidth: 0 }}>
                    <span className="t-sm strong ell" style={{ display: "block" }}>
                      {registration.event?.title ?? "Event"}
                    </span>
                    <span className="t-cap muted ell" style={{ display: "block" }}>
                      {registration.event?.startAt
                        ? formatDate(registration.event.startAt, {
                            timeZone: registration.event.timezone,
                          })
                        : "Event"}
                      {registration.registeredAt
                        ? ` · registered ${formatDate(registration.registeredAt)}`
                        : ""}
                    </span>
                  </span>
                  <span className="row g6 wrap">
                    <StatusBadge status={registration.status} />
                    {registration.paymentStatus && registration.paymentStatus !== "WAIVED" ? (
                      <StatusBadge status={registration.paymentStatus} />
                    ) : null}
                  </span>
                  <Icon name="chevr" size={14} />
                </Link>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      <div className="mt16">
        <Card>
          <div className="card-h">
            <div>
              <div className="t-card">Events to register for</div>
              <div className="sub">Published events available to your account</div>
            </div>
            <span className="t-cap muted" aria-live="polite">
              {eventsQuery.isPending
                ? "Loading…"
                : `${formatNumber(visibleEvents.length)} event${visibleEvents.length === 1 ? "" : "s"}`}
            </span>
          </div>

          <Toolbar>
            <div className="toolbar-search" style={{ width: 280, maxWidth: "100%" }}>
              <SearchInput value={search} onChange={setSearch} placeholder="Search events" />
            </div>
            {hasFilters ? (
              <Button
                variant="ghost"
                size="s"
                onClick={() => {
                  setSearch("");
                  setCategoryId("");
                }}
              >
                <Icon name="x" size={13} />
                Clear filters
              </Button>
            ) : null}
          </Toolbar>

          {categories.length ? (
            <div className="row g8 wrap" role="group" aria-label="Filter events by category">
              <button
                type="button"
                className={`dchip ${categoryId === "" ? "on" : ""}`.trim()}
                aria-pressed={categoryId === ""}
                onClick={() => setCategoryId("")}
              >
                All
              </button>
              {categories.map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className={`dchip ${categoryId === category.id ? "on" : ""}`.trim()}
                  aria-pressed={categoryId === category.id}
                  onClick={() => setCategoryId(category.id)}
                >
                  {category.name}
                </button>
              ))}
            </div>
          ) : null}
        </Card>
      </div>

      {eventsQuery.error ? (
        <div className="mt16">
          <Card>
            <ErrorState
              error={eventsQuery.error}
              title="Events are not available"
              onRetry={() => eventsQuery.refetch()}
            />
          </Card>
        </div>
      ) : eventsQuery.isPending ? (
        <div className="discover-grid mt16">
          {Array.from({ length: 6 }).map((_, index) => (
            <div className="dcard dcard-skeleton" key={index}>
              <div className="dcard-cover skel" />
              <div className="dcard-body">
                <Skeleton style={{ height: 18, width: "80%" }} />
                <Skeleton style={{ height: 12, width: "55%" }} />
                <Skeleton style={{ height: 12, width: "70%" }} />
              </div>
            </div>
          ))}
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="mt16">
          <Card>
            <EmptyState
              icon="events"
              title={hasFilters ? "No events match your filters" : "No events available right now"}
              description={
                hasFilters
                  ? "Try a different search or category."
                  : "Published events open to your account will appear here."
              }
              action={
                hasFilters ? (
                  <Button
                    variant="secondary"
                    size="s"
                    onClick={() => {
                      setSearch("");
                      setCategoryId("");
                    }}
                  >
                    <Icon name="refresh" size={13} />
                    Reset filters
                  </Button>
                ) : null
              }
            />
          </Card>
        </div>
      ) : (
        <div className="discover-grid mt16">
          {visibleEvents.map((event, index) => (
            <StudentEventCard
              key={event.id}
              event={event}
              accent={index}
              registration={registrationByEvent.get(event.id)}
              canRegisterSelf={canRegisterForEvent(event)}
              onRegister={setSelectedEvent}
              now={now}
            />
          ))}
        </div>
      )}

      {roles.length ? (
        <div className="mt16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Your event roles</div>
                <div className="sub">Event duties assigned to your account.</div>
              </div>
              <Link className="btn ghost s" href="/my-roles">
                All roles <Icon name="arrowr" size={13} />
              </Link>
            </div>
            <div className="grid g-2">
              {roles.slice(0, 4).map((assignment) => {
                const links = assignmentLinks(assignment);
                return (
                  <div className="panel" key={assignment.id}>
                    <div className="row between g8 wrap">
                      <div>
                        <div className="t-sm strong">
                          {assignment.event?.title ?? "Event"}
                        </div>
                        <div className="t-cap muted">
                          {assignmentTypeLabel(
                            assignment.assignmentType,
                            assignment.customRole,
                          )}
                          {assignment.event?.startAt
                            ? ` · ${formatDate(assignment.event.startAt)}`
                            : ""}
                        </div>
                      </div>
                      {assignment.event?.status ? (
                        <StatusBadge status={assignment.event.status} />
                      ) : null}
                    </div>
                    <div className="row g6 wrap mt8">
                      {links.slice(0, 3).map((link) => (
                        <Link
                          key={`${assignment.id}-${link.href}-${link.label}`}
                          className="btn secondary s"
                          href={link.href}
                        >
                          <Icon name={link.icon} size={13} />
                          {link.label}
                        </Link>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      ) : null}

      <EventRegistrationDialog
        event={selectedEvent}
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
      />
    </>
  );
}
