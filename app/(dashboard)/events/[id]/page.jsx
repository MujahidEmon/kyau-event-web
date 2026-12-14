"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { SessionsCard } from "@/components/events/session-card";
import { SpeakersCard } from "@/components/events/speaker-card";
import { AnnouncementsCard } from "@/components/events/announcements-card";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CapacityMeter } from "@/components/ui/capacity-meter";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import {
  approveEvent,
  archiveEvent,
  cancelEvent,
  completeEvent,
  createAssignment,
  createSession,
  createSpeaker,
  deleteAssignment,
  deleteSession,
  deleteSpeaker,
  getEvent,
  getStatusHistory,
  listAssignments,
  listSessions,
  listSpeakers,
  publishEvent,
  rejectEvent,
  submitEvent,
  updateSession,
  updateSpeaker,
  updateRegistrationWindow,
} from "@/lib/api/events";
import { listUsers } from "@/lib/api/users";
import { usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { eventActions } from "@/lib/event-actions";
import {
  formatDate,
  formatDateTime,
  formatEnum,
  formatNumber,
  formatTitle,
  fromDateTimeInput,
  toDateTimeInput,
} from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

const ASSIGNMENT_TYPES = [
  "ORGANIZER",
  "PAYMENT_VERIFIER",
  "SCANNER",
  "COMMITTEE_LEAD",
  "COMMITTEE_MEMBER",
  "VOLUNTEER",
];

function actionLabel(type) {
  return {
    submit: "Submitted for approval",
    approve: "Event approved",
    reject: "Event rejected",
    publish: "Event published",
    cancel: "Event cancelled",
    complete: "Event completed",
    archive: "Event archived",
  }[type];
}

export default function EventDetailPage() {
  const params = useParams();
  const eventId = params?.id;
  const { can } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [action, setAction] = useState(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  const [sessionDraft, setSessionDraft] = useState({ title: "", startAt: "", endAt: "", venue: "" });
  const [sessionEditing, setSessionEditing] = useState(null);
  const [speakerDraft, setSpeakerDraft] = useState({ name: "", designation: "", organization: "" });
  const [speakerEditing, setSpeakerEditing] = useState(null);
  const [assignmentDraft, setAssignmentDraft] = useState({ userId: "", assignmentType: "EVENT_ORGANIZER" });
  const [windowOpen, setWindowOpen] = useState(false);
  const [windowDraft, setWindowDraft] = useState({ open: "", close: "" });
  const [windowError, setWindowError] = useState(null);

  const saveWindow = useMutation({
    mutationFn: () =>
      updateRegistrationWindow(eventId, {
        registrationCloseAt: fromDateTimeInput(windowDraft.close),
        ...(windowDraft.open
          ? { registrationOpenAt: fromDateTimeInput(windowDraft.open) }
          : {}),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.event(eventId) });
      setWindowOpen(false);
      setWindowError(null);
      toast.ok("Registration window updated");
    },
    onError: (error) => setWindowError(describeError(error)),
  });

  const eventQuery = useAuthedQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => getEvent(eventId),
    enabled: Boolean(eventId),
  });
  const event = eventQuery.data;

  const historyQuery = useAuthedQuery({
    queryKey: queryKeys.eventHistory(eventId, 1),
    queryFn: () => getStatusHistory(eventId, { page: 1, limit: 50 }),
    enabled: Boolean(eventId) && Boolean(event),
  });

  const sessionsQuery = useAuthedQuery({
    queryKey: queryKeys.sessions(eventId),
    queryFn: () => listSessions(eventId),
    enabled: Boolean(eventId) && Boolean(event),
  });

  const speakersQuery = useAuthedQuery({
    queryKey: queryKeys.speakers(eventId),
    queryFn: () => listSpeakers(eventId),
    enabled: Boolean(eventId) && Boolean(event),
  });

  const assignmentsQuery = useAuthedQuery({
    queryKey: queryKeys.assignments(eventId),
    queryFn: () => listAssignments(eventId),
    enabled: Boolean(eventId) && Boolean(event) && can("event:assign_staff"),
  });

  // `GET /users` is guarded by `user:read_dept`. An assignment-only actor can
  // hold `event:assign_staff` without it, so the picker is only rendered when
  // the listing will actually answer.
  const canReadUsers = can("user:read_dept");

  const usersQuery = useAuthedQuery({
    queryKey: queryKeys.users({ limit: 100, forAssignment: true }),
    queryFn: () => listUsers({ limit: 100 }),
    enabled: can("event:assign_staff") && canReadUsers,
    staleTime: 300_000,
  });

  const lifecycle = useMutation({
    mutationFn: ({ type }) => {
      switch (type) {
        case "submit":
          return submitEvent(eventId);
        case "approve":
          return approveEvent(eventId, note.trim() || undefined);
        case "reject":
          return rejectEvent(eventId, reason.trim());
        case "publish":
          return publishEvent(eventId);
        case "cancel":
          return cancelEvent(eventId, reason.trim());
        case "complete":
          return completeEvent(eventId);
        case "archive":
          return archiveEvent(eventId);
        default:
          throw new Error(`Unknown action ${type}`);
      }
    },
    onSuccess: (_result, variables) => {
      toast.ok(actionLabel(variables.type));
      setAction(null);
      setReason("");
      setNote("");
      queryClient.invalidateQueries({ queryKey: ["event", eventId] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (mutationError) => toast.error("Action failed", describeError(mutationError)),
  });

  const addSession = useMutation({
    mutationFn: () => {
      const body = {
        title: sessionDraft.title.trim(),
        startAt: fromDateTimeInput(sessionDraft.startAt),
        endAt: fromDateTimeInput(sessionDraft.endAt),
        ...(sessionDraft.venue.trim() ? { venue: sessionDraft.venue.trim() } : {}),
      };
      return sessionEditing
        ? updateSession(eventId, sessionEditing, body)
        : createSession(eventId, body);
    },
    onSuccess: () => {
      toast.ok(sessionEditing ? "Session updated" : "Session added");
      setSessionEditing(null);
      setSessionDraft({ title: "", startAt: "", endAt: "", venue: "" });
      queryClient.invalidateQueries({ queryKey: queryKeys.sessions(eventId) });
    },
    onError: (mutationError) => toast.error("Could not save session", describeError(mutationError)),
  });

  const addSpeaker = useMutation({
    mutationFn: () => {
      const body = {
        name: speakerDraft.name.trim(),
        ...(speakerDraft.designation.trim() ? { designation: speakerDraft.designation.trim() } : {}),
        ...(speakerDraft.organization.trim()
          ? { organization: speakerDraft.organization.trim() }
          : {}),
      };
      return speakerEditing
        ? updateSpeaker(eventId, speakerEditing, body)
        : createSpeaker(eventId, body);
    },
    onSuccess: () => {
      toast.ok(speakerEditing ? "Speaker updated" : "Speaker added");
      setSpeakerEditing(null);
      setSpeakerDraft({ name: "", designation: "", organization: "" });
      queryClient.invalidateQueries({ queryKey: queryKeys.speakers(eventId) });
    },
    onError: (mutationError) => toast.error("Could not save speaker", describeError(mutationError)),
  });

  const addAssignment = useMutation({
    mutationFn: () =>
      createAssignment(eventId, {
        userId: assignmentDraft.userId,
        assignmentType: assignmentDraft.assignmentType,
      }),
    onSuccess: () => {
      toast.ok("Staff assigned");
      setAssignmentDraft({ userId: "", assignmentType: "EVENT_ORGANIZER" });
      queryClient.invalidateQueries({ queryKey: queryKeys.assignments(eventId) });
    },
    onError: (mutationError) =>
      toast.error("Could not assign staff", describeError(mutationError)),
  });

  if (eventQuery.isPending) {
    return (
      <div className="card">
        <SkeletonText lines={6} />
      </div>
    );
  }

  if (eventQuery.error) {
    return (
      <div className="card">
        <ErrorState error={eventQuery.error} onRetry={() => eventQuery.refetch()} />
      </div>
    );
  }

  const actions = eventActions(event, can);
  const isTourEvent =
    event.category?.slug === "department-tour" || event.category?.name === "Department Tour";

  const needsInput = ["reject", "cancel", "approve"].includes(action?.type ?? "");

  return (
    <>
      <PageHeader
        title={event.title}
        description={event.description}
        meta={
          <>
            <StatusBadge status={event.status} />
            <Badge tone="neutral">{formatTitle(event.visibility)}</Badge>
            {event.derivedState?.registrationOpen ? (
              <Badge tone="brand">Registration open</Badge>
            ) : null}
            {event.derivedState?.ongoing ? <Badge tone="info">Ongoing</Badge> : null}
          </>
        }
        actions={
          <>
            {actions.edit ? (
              <Link className="btn secondary" href={`/events/${event.id}/edit`}>
                <Icon name="edit" size={15} />
                Edit
              </Link>
            ) : null}
            {actions.registrationWindow ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setWindowDraft({
                    open: toDateTimeInput(event.registrationOpenAt),
                    close: toDateTimeInput(event.registrationCloseAt),
                  });
                  setWindowError(null);
                  setWindowOpen(true);
                }}
              >
                <Icon name="calendar" size={15} />
                Registration window
              </Button>
            ) : null}
            {actions.submit ? (
              <Button onClick={() => setAction({ type: "submit" })}>
                <Icon name="send" size={15} />
                Submit
              </Button>
            ) : null}
            {actions.approve ? (
              <Button onClick={() => setAction({ type: "approve" })}>
                <Icon name="approve" size={15} />
                Approve
              </Button>
            ) : null}
            {actions.reject ? (
              <Button variant="danger" onClick={() => setAction({ type: "reject" })}>
                <Icon name="reject" size={15} />
                Reject
              </Button>
            ) : null}
            {actions.publish ? (
              <Button onClick={() => setAction({ type: "publish" })}>
                <Icon name="play" size={15} />
                Publish
              </Button>
            ) : null}
            {actions.complete ? (
              <Button variant="secondary" onClick={() => setAction({ type: "complete" })}>
                <Icon name="check" size={15} />
                Complete
              </Button>
            ) : null}
            {actions.archive ? (
              <Button variant="secondary" onClick={() => setAction({ type: "archive" })}>
                <Icon name="archive" size={15} />
                Archive
              </Button>
            ) : null}
            {actions.cancel ? (
              <Button variant="danger" onClick={() => setAction({ type: "cancel" })}>
                <Icon name="stop" size={15} />
                Cancel
              </Button>
            ) : null}
          </>
        }
      />

      <EventTabs eventId={event.id} isTour={isTourEvent} />

      <div className="split">
        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Schedule and place</div>
                <div className="sub">Times shown in {event.timezone}</div>
              </div>
            </div>
            <div className="grid g-2">
              <div>
                <div className="kv">
                  <span className="k">Starts</span>
                  <span className="v">
                    {formatDateTime(event.startAt, { timeZone: event.timezone })}
                  </span>
                </div>
                <div className="kv">
                  <span className="k">Ends</span>
                  <span className="v">
                    {formatDateTime(event.endAt, { timeZone: event.timezone })}
                  </span>
                </div>
                <div className="kv">
                  <span className="k">Registration opens</span>
                  <span className="v">
                    {formatDateTime(event.registrationOpenAt, { timeZone: event.timezone })}
                  </span>
                </div>
                <div className="kv">
                  <span className="k">Registration closes</span>
                  <span className="v">
                    {formatDateTime(event.registrationCloseAt, { timeZone: event.timezone })}
                  </span>
                </div>
              </div>
              <div>
                <div className="kv">
                  <span className="k">Category</span>
                  <span className="v">{event.category?.name ?? "—"}</span>
                </div>
                <div className="kv">
                  <span className="k">Department</span>
                  <span className="v">
                    {event.department ? `${event.department.code} · ${event.department.name}` : "—"}
                  </span>
                </div>
                <div className="kv">
                  <span className="k">Venue</span>
                  <span className="v">
                    {event.venueRef?.name ?? event.venue ?? "Not set"}
                    {event.venueRef?.location ? ` · ${event.venueRef.location}` : ""}
                  </span>
                </div>
                <div className="kv">
                  <span className="k">Contact</span>
                  <span className="v">{event.contactEmail ?? event.contactPhone ?? "—"}</span>
                </div>
              </div>
            </div>
            <div style={{ marginTop: 14 }}>
              <CapacityMeter registered={event.registeredCount} capacity={event.capacity} />
              <p className="t-cap muted mt8">
                {formatNumber(event.registeredCount)} registered
                {event.capacity ? ` of ${formatNumber(event.capacity)}` : ""} ·{" "}
                {event.requiresApproval ? "registrations need approval" : "auto-confirmed when free"}
                {event.allowWaitlist ? " · waiting list enabled" : ""}
              </p>
            </div>
          </Card>

          <AnnouncementsCard eventId={event.id} />

          <SessionsCard
            query={sessionsQuery}
            draft={sessionDraft}
            setDraft={setSessionDraft}
            onAdd={() => addSession.mutate()}
            saving={addSession.isPending}
            editing={Boolean(sessionEditing)}
            onEdit={(session) => {
              setSessionEditing(session.id);
              setSessionDraft({
                title: session.title ?? "",
                venue: session.venue ?? "",
                startAt: toDateTimeInput(session.startAt),
                endAt: toDateTimeInput(session.endAt),
              });
            }}
            canManage={can("event:update")}
            onDelete={(sessionId) =>
              deleteSession(event.id, sessionId)
                .then(() => {
                  toast.ok("Session removed");
                  queryClient.invalidateQueries({ queryKey: queryKeys.sessions(event.id) });
                })
                .catch((deleteError) =>
                  toast.error("Could not remove session", describeError(deleteError)),
                )
            }
          />

          <SpeakersCard
            eventId={event.id}
            query={speakersQuery}
            draft={speakerDraft}
            setDraft={setSpeakerDraft}
            onAdd={() => addSpeaker.mutate()}
            saving={addSpeaker.isPending}
            editing={Boolean(speakerEditing)}
            onEdit={(speaker) => {
              setSpeakerEditing(speaker.id);
              setSpeakerDraft({
                name: speaker.name ?? "",
                designation: speaker.designation ?? "",
                organization: speaker.organization ?? "",
              });
            }}
            canManage={can("event:update")}
            onDelete={(speakerId) =>
              deleteSpeaker(event.id, speakerId)
                .then(() => {
                  toast.ok("Speaker removed");
                  queryClient.invalidateQueries({ queryKey: queryKeys.speakers(event.id) });
                })
                .catch((deleteError) =>
                  toast.error("Could not remove speaker", describeError(deleteError)),
                )
            }
          />
        </div>

        <div className="col g16">
          <Card>
            <div className="card-h">
              <div>
                <div className="t-card">Status history</div>
                <div className="sub">Chronological, with actor and reason.</div>
              </div>
            </div>
            {historyQuery.isPending ? (
              <SkeletonText lines={4} />
            ) : historyQuery.error ? (
              <ErrorState error={historyQuery.error} onRetry={() => historyQuery.refetch()} />
            ) : historyQuery.data?.items?.length ? (
              <div className="tl">
                {historyQuery.data.items.map((entry) => (
                  <div className="tl-i ok" key={entry.id}>
                    <div className="row between g8">
                      <span className="t-sm strong">
                        {formatEnum(entry.toStatus ?? entry.status ?? "EVENT")}
                      </span>
                      <span className="t-cap muted">{formatDate(entry.createdAt ?? entry.changedAt)}</span>
                    </div>
                    {entry.reason ? <div className="t-cap muted">{entry.reason}</div> : null}
                    {entry.actor?.fullName ? (
                      <div className="t-cap muted2">by {entry.actor.fullName}</div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon="clock"
                title="No transitions yet"
                description="Status changes will be recorded here."
              />
            )}
          </Card>

          {can("event:assign_staff") ? (
            <Card>
              <div className="card-h">
                <div>
                  <div className="t-card">Staff assignments</div>
                  <div className="sub">Operational rights are scoped to this event only.</div>
                </div>
              </div>

              {assignmentsQuery.data?.length ? (
                <div className="col g6">
                  {assignmentsQuery.data.map((assignment) => (
                    <div className="row between panel" key={assignment.id}>
                      <div>
                        <div className="t-sm strong">
                          {assignment.user?.fullName ?? assignment.userId?.slice(0, 8)}
                        </div>
                        <div className="t-cap muted">
                          {formatTitle(assignment.assignmentType)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn ghost s"
                        onClick={() =>
                          deleteAssignment(event.id, assignment.id)
                            .then(() => {
                              toast.ok("Assignment removed");
                              queryClient.invalidateQueries({
                                queryKey: queryKeys.assignments(event.id),
                              });
                            })
                            .catch((deleteError) =>
                              toast.error("Could not remove", describeError(deleteError)),
                            )
                        }
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="t-cap muted">No staff assigned yet.</p>
              )}

              {canReadUsers ? (
                <div className="col g8 mt12">
                  <Field label="Person" htmlFor="assignment-user">
                    <Select
                      id="assignment-user"
                      value={assignmentDraft.userId}
                      onChange={(changeEvent) =>
                        setAssignmentDraft((current) => ({
                          ...current,
                          userId: changeEvent.target.value,
                        }))
                      }
                    >
                      <option value="">Select a person…</option>
                      {(usersQuery.data?.items ?? []).map((user) => (
                        <option key={user.id} value={user.id}>
                          {user.fullName}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Assignment" htmlFor="assignment-type">
                    <Select
                      id="assignment-type"
                      value={assignmentDraft.assignmentType}
                      onChange={(changeEvent) =>
                        setAssignmentDraft((current) => ({
                          ...current,
                          assignmentType: changeEvent.target.value,
                        }))
                      }
                    >
                      {ASSIGNMENT_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {formatTitle(type)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Button
                    size="s"
                    variant="secondary"
                    disabled={!assignmentDraft.userId}
                    loading={addAssignment.isPending}
                    onClick={() => addAssignment.mutate()}
                  >
                    <Icon name="plus" size={13} />
                    Assign staff
                  </Button>
                </div>
              ) : (
                <p className="t-cap muted mt12">
                  The person picker needs <span className="mono">user:read_dept</span>, which this
                  account does not hold. Ask an administrator to grant it, or assign staff from an
                  account that has it.
                </p>
              )}
            </Card>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(action) && !needsInput}
        onClose={() => setAction(null)}
        title="Confirm this action?"
        description="The server validates the transition; illegal moves are rejected."
        confirmLabel="Confirm"
        tone={["archive", "complete"].includes(action?.type) ? "secondary" : "primary"}
        loading={lifecycle.isPending}
        onConfirm={() => lifecycle.mutate({ type: action.type })}
      />

      <Dialog
        open={Boolean(action) && needsInput}
        onClose={() => setAction(null)}
        title={action ? actionLabel(action.type) : ""}
        description="The reason is recorded in the status history."
        footer={
          <>
            <Button variant="secondary" onClick={() => setAction(null)} disabled={lifecycle.isPending}>
              Cancel
            </Button>
            <Button
              variant={action?.type === "reject" ? "danger" : "primary"}
              loading={lifecycle.isPending}
              onClick={() => lifecycle.mutate({ type: action.type })}
            >
              Confirm
            </Button>
          </>
        }
      >
        {action?.type === "approve" ? (
          <Field label="Note (optional)" htmlFor="approve-note">
            <Textarea
              id="approve-note"
              rows={3}
              value={note}
              onChange={(changeEvent) => setNote(changeEvent.target.value)}
            />
          </Field>
        ) : (
          <Field label="Reason" htmlFor="action-reason" required hint="5–500 characters.">
            <Textarea
              id="action-reason"
              rows={4}
              value={reason}
              onChange={(changeEvent) => setReason(changeEvent.target.value)}
            />
          </Field>
        )}
      </Dialog>

      <Dialog
        open={windowOpen}
        onClose={() => setWindowOpen(false)}
        title="Registration window"
        description="Works after the event is published and has registrations. Opening must be before closing, and closing on or before the start."
        footer={
          <>
            <Button variant="secondary" onClick={() => setWindowOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => saveWindow.mutate()}
              loading={saveWindow.isPending}
              disabled={!windowDraft.close}
            >
              Save window
            </Button>
          </>
        }
      >
        {windowError ? (
          <div className="banner bad" role="alert">
            {windowError}
          </div>
        ) : null}
        <div className="grid g-2">
          <Field label="Opens" htmlFor="window-open">
            <Input
              id="window-open"
              type="datetime-local"
              value={windowDraft.open}
              onChange={(changeEvent) =>
                setWindowDraft((current) => ({ ...current, open: changeEvent.target.value }))
              }
            />
          </Field>
          <Field label="Closes" htmlFor="window-close" required>
            <Input
              id="window-close"
              type="datetime-local"
              value={windowDraft.close}
              onChange={(changeEvent) =>
                setWindowDraft((current) => ({ ...current, close: changeEvent.target.value }))
              }
            />
          </Field>
        </div>
      </Dialog>
    </>
  );
}
