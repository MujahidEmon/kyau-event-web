"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { EventTabs } from "@/components/events/event-tabs";
import { SessionsCard } from "@/components/events/session-card";
import { SpeakersCard } from "@/components/events/speaker-card";
import { StaffAssignmentPicker } from "@/components/events/staff-assignment-picker";
import { AnnouncementsCard } from "@/components/events/announcements-card";
import { PageHeader } from "@/components/layout/page-header";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CapacityMeter } from "@/components/ui/capacity-meter";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Icon } from "@/components/ui/icons";
import { PermissionGate } from "@/components/ui/permission-gate";
import { SkeletonDetail, SkeletonText } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/ui/state";
import { useToast } from "@/components/ui/toast";
import { useAuthedQuery } from "@/hooks/use-authed-query";
import { bulkIssueCertificates } from "@/lib/api/certificates";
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
  hodApproveEvent,
  hodRejectEvent,
  listAssignments,
  listSessions,
  listSpeakers,
  rejectEvent,
  publishEvent,
  submitEvent,
  updateSession,
  updateSpeaker,
  updateEvent,
  updateRegistrationWindow,
} from "@/lib/api/events";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { describeError } from "@/lib/errors";
import { eventActions } from "@/lib/event-actions";
import {
  formatDate,
  formatDateTime,
  formatEnum,
  formatNumber,
  formatTitle,
  fromDateTimeInput,
  initials,
  toDateTimeInput,
} from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";
import { ASSIGNMENT_TYPE_OPTIONS, assignmentTypeLabel, isDepartmentHodAccount } from "@/lib/roles";

function actionLabel(type) {
  return {
    submit: "Submitted for approval",
    hod_approve: "HOD approved",
    hod_reject: "Rejected by HOD",
    approve: "Event approved and published",
    reject: "Event rejected",
    publish: "Event published",
    cancel: "Event cancelled",
    complete: "Event completed",
    archive: "Event archived",
  }[type];
}

export default function EventDetailPage() {
  return (
    <PermissionGate
      any={["event:read_dept", "event:read_any", "event:read_assigned", "event:create"]}
      title="This event workspace is not available to you"
      description="Event management pages are available to department staff, assigned event staff and administrators."
    >
      <EventDetailContent />
    </PermissionGate>
  );
}

function EventDetailContent() {
  const params = useParams();
  const eventId = params?.id;
  const { me } = useAuth();
  const { canForEvent } = usePermissions();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [action, setAction] = useState(null);
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");

  const [sessionDraft, setSessionDraft] = useState({ title: "", startAt: "", endAt: "", venue: "" });
  const [sessionEditing, setSessionEditing] = useState(null);
  const [speakerDraft, setSpeakerDraft] = useState({ name: "", designation: "", organization: "" });
  const [speakerEditing, setSpeakerEditing] = useState(null);
  const [assignmentDraft, setAssignmentDraft] = useState({ assignmentType: "EVENT_ORGANIZER" });
  const [selectedAssignee, setSelectedAssignee] = useState(null);
  const [windowOpen, setWindowOpen] = useState(false);
  const [windowDraft, setWindowDraft] = useState({ open: "", close: "" });
  const [windowError, setWindowError] = useState(null);
  const [visibilityOpen, setVisibilityOpen] = useState(false);
  const [visibilityDraft, setVisibilityDraft] = useState("PRIVATE");
  const [visibilityError, setVisibilityError] = useState(null);
  const [sendCertOpen, setSendCertOpen] = useState(false);

  const saveVisibility = useMutation({
    mutationFn: () => updateEvent(eventId, { visibility: visibilityDraft }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.event(eventId) });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setVisibilityOpen(false);
      setVisibilityError(null);
      if (["PENDING_HOD_APPROVAL", "PENDING_SUPER_ADMIN_APPROVAL"].includes(updated?.status)) {
        toast.ok("Visibility saved", "Changing visibility re-opened approval for this event.");
      } else {
        toast.ok("Visibility updated");
      }
    },
    onError: (mutationError) => setVisibilityError(describeError(mutationError)),
  });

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
    enabled:
      Boolean(eventId) &&
      Boolean(event) &&
      (canForEvent("event:assign_staff", event.id, event.departmentId) ||
        canForEvent("volunteer:manage", event.id, event.departmentId)),
  });

  const lifecycle = useMutation({
    mutationFn: ({ type }) => {
      switch (type) {
        case "submit":
          return submitEvent(eventId);
        case "hod_approve":
          return hodApproveEvent(eventId, note.trim() || undefined);
        case "hod_reject":
          return hodRejectEvent(eventId, reason.trim());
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
    onSuccess: (result, variables) => {
      const message =
        variables.type === "submit" && result?.status === "PUBLISHED"
          ? "Event submitted and published"
          : actionLabel(variables.type);
      toast.ok(message);
      setAction(null);
      setReason("");
      setNote("");
      queryClient.invalidateQueries({ queryKey: ["event", eventId] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (mutationError) => {
      queryClient.invalidateQueries({ queryKey: ["event", eventId] });
      queryClient.invalidateQueries({ queryKey: ["events"] });
      queryClient.invalidateQueries({ queryKey: ["venues"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      toast.error("Action failed", describeError(mutationError));
    },
  });

  const sendCertificates = useMutation({
    mutationFn: () => bulkIssueCertificates(eventId),
    onSuccess: (result) => {
      const issued = Number(result?.issued ?? 0);
      toast.ok(
        issued > 0
          ? `Sent ${issued} certificate${issued === 1 ? "" : "s"} to attendees`
          : "All attendees already have their certificates",
      );
      setSendCertOpen(false);
      queryClient.invalidateQueries({ queryKey: ["certificates", eventId] });
      queryClient.invalidateQueries({ queryKey: ["event", eventId, "certificate-eligible"] });
    },
    onError: (mutationError) =>
      toast.error("Could not send certificates", describeError(mutationError)),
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
    mutationFn: ({ user, assignmentType }) =>
      createAssignment(eventId, {
        userId: user.id,
        assignmentType,
      }),
    onSuccess: (_result, variables) => {
      toast.ok(
        "Role assigned",
        `${variables.user.fullName} · ${assignmentTypeLabel(variables.assignmentType)}`,
      );
      setSelectedAssignee(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.assignments(eventId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.myAssignments });
    },
    onError: (mutationError) =>
      toast.error("Could not assign staff", describeError(mutationError)),
  });

  if (eventQuery.isPending) {
    return <SkeletonDetail />;
  }

  if (eventQuery.error) {
    return (
      <div className="card">
        <ErrorState error={eventQuery.error} onRetry={() => eventQuery.refetch()} />
      </div>
    );
  }

  const canEvent = (key) => {
    if (
      (key === "event:hod_approve" || key === "event:hod_reject") &&
      !isDepartmentHodAccount(me)
    ) {
      return false;
    }
    return canForEvent(key, event.id, event.departmentId);
  };
  const actions = eventActions(event, canEvent, undefined, me?.id);
  const canSendCertificates =
    Boolean(me?.id) &&
    event.createdById === me.id &&
    event.status === "COMPLETED" &&
    Boolean(event.certificateConfig?.enabled) &&
    canEvent("certificate:issue");
  const isTourEvent =
    event.category?.slug === "department-tour" || event.category?.name === "Department Tour";

  const needsInput = ["reject", "cancel", "approve", "hod_approve", "hod_reject"].includes(
    action?.type ?? "",
  );
  const isRejectAction = ["reject", "hod_reject"].includes(action?.type ?? "");
  const isNoteAction = ["approve", "hod_approve"].includes(action?.type ?? "");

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
            {canSendCertificates ? (
              <Button onClick={() => setSendCertOpen(true)}>
                <Icon name="certificate" size={15} />
                Send certificate
              </Button>
            ) : null}
            {actions.edit ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setVisibilityDraft(event.visibility ?? "PRIVATE");
                  setVisibilityError(null);
                  setVisibilityOpen(true);
                }}
              >
                <Icon name="eye" size={15} />
                Visibility: {event.visibility === "PUBLIC" ? "Public" : "Private"}
              </Button>
            ) : null}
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
            {actions.hodApprove ? (
              <Button onClick={() => setAction({ type: "hod_approve" })}>
                <Icon name="approve" size={15} />
                HOD approve
              </Button>
            ) : null}
            {actions.hodReject ? (
              <Button variant="danger" onClick={() => setAction({ type: "hod_reject" })}>
                <Icon name="reject" size={15} />
                HOD reject
              </Button>
            ) : null}
            {actions.approve ? (
              <Button onClick={() => setAction({ type: "approve" })}>
                <Icon name="approve" size={15} />
                Approve & publish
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
                <Icon name="send" size={15} />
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

      {event.status === "APPROVED" ? (
        <div className="banner info" style={{ marginBottom: 12 }}>
          <Icon name="info" size={15} />
          <span>
            This event is in the legacy approved state and is not published yet. Super Admin
            approval now publishes events directly.
          </span>
        </div>
      ) : null}
      {event.status === "PUBLISHED" && event.visibility !== "PUBLIC" ? (
        <div className="banner warn" style={{ marginBottom: 12 }}>
          <Icon name="alert" size={15} />
          <span>
            This event is published as Private, so it is not visible to participants. Change its
            visibility to Public to expose it to participants (critical edits may re-open
            approval, and re-approval publishes it again).
          </span>
        </div>
      ) : null}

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
              </p>
            </div>
          </Card>

          <AnnouncementsCard eventId={event.id} departmentId={event.departmentId} />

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
            canManage={canEvent("event:update")}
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
            canManage={canEvent("event:update")}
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

        </div>
      </div>

      {canEvent("event:assign_staff") || canEvent("volunteer:manage") ? (
        <Card className="mt16">
          <div className="card-h">
            <div>
              <div className="t-card">
                {canEvent("event:assign_staff") ? "Staff assignments" : "Volunteer team"}
              </div>
              <div className="sub">
                {canEvent("event:assign_staff")
                  ? "Assign event roles to faculty and students across departments. Search by name, student ID, employee ID, email or contact no."
                  : "Volunteer coordinators can add and remove volunteers for this event."}
              </div>
            </div>
            {assignmentsQuery.data?.length ? (
              <Badge tone="brand">{assignmentsQuery.data.length} assigned</Badge>
            ) : null}
          </div>

          {assignmentsQuery.isPending ? (
            <SkeletonText lines={3} />
          ) : assignmentsQuery.error ? (
            <ErrorState
              error={assignmentsQuery.error}
              onRetry={() => assignmentsQuery.refetch()}
            />
          ) : assignmentsQuery.data?.length ? (
            <div className="grid g-2">
              {assignmentsQuery.data.map((assignment) => (
                <div className="row between panel" key={assignment.id}>
                  <div style={{ minWidth: 0 }}>
                    <div className="t-sm strong">
                      {assignment.user?.fullName ?? assignment.userId?.slice(0, 8)}
                    </div>
                    <div className="t-cap muted">
                      {assignment.customRole?.name
                        ? assignment.customRole.name
                        : assignmentTypeLabel(assignment.assignmentType)}
                      {assignment.user?.department
                        ? ` · ${assignment.user.department.code}`
                        : ""}
                      {assignment.user?.studentId
                        ? ` · ${assignment.user.studentId}`
                        : assignment.user?.employeeId
                          ? ` · ${assignment.user.employeeId}`
                          : ""}
                    </div>
                    {assignment.user?.email || assignment.user?.phone ? (
                      <div className="t-cap muted ell">
                        {[assignment.user?.email, assignment.user?.phone]
                          .filter(Boolean)
                          .join(" · ")}
                      </div>
                    ) : null}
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
                          queryClient.invalidateQueries({ queryKey: queryKeys.myAssignments });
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

          <div className="panel mt12 col g10">
            <div>
              <div className="t-sm strong">Assign a new role</div>
              <div className="t-cap muted">
                Pick a person first, then choose the role they will handle for this event.
              </div>
            </div>

            <StaffAssignmentPicker
              eventId={event.id}
              value={selectedAssignee}
              onChange={setSelectedAssignee}
            />

            {selectedAssignee ? (
              <div
                className="row between wrap g8"
                style={{
                  padding: "10px 12px",
                  borderRadius: 12,
                  background: "var(--brand-wash)",
                }}
              >
                <span className="row g8" style={{ minWidth: 0 }}>
                  <span className="av">{initials(selectedAssignee.fullName)}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="t-sm strong ell" style={{ display: "block" }}>
                      {selectedAssignee.fullName}
                    </span>
                    <span className="t-cap muted ell" style={{ display: "block" }}>
                      {[
                        selectedAssignee.department?.code,
                        selectedAssignee.studentId ?? selectedAssignee.employeeId,
                        selectedAssignee.email,
                        selectedAssignee.phone,
                      ]
                        .filter(Boolean)
                        .join(" · ") || "Selected"}
                    </span>
                  </span>
                </span>
                <Button variant="ghost" size="s" onClick={() => setSelectedAssignee(null)}>
                  Clear
                </Button>
              </div>
            ) : null}

            <div className="row between wrap g10" style={{ alignItems: "flex-end" }}>
              <div style={{ flex: "1 1 260px" }}>
                <Field label="Event role" htmlFor="assignment-type">
                  {canEvent("event:assign_staff") ? (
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
                      {ASSIGNMENT_TYPE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Input id="assignment-type" value="Volunteer" readOnly disabled />
                  )}
                </Field>
              </div>
              <Button
                variant="primary"
                disabled={!selectedAssignee}
                loading={addAssignment.isPending}
                onClick={() =>
                  addAssignment.mutate({
                    user: selectedAssignee,
                    assignmentType: canEvent("event:assign_staff")
                      ? assignmentDraft.assignmentType
                      : "VOLUNTEER",
                  })
                }
              >
                <Icon name="plus" size={15} />
                {canEvent("event:assign_staff") ? "Assign role" : "Add volunteer"}
              </Button>
            </div>
            <p className="t-cap muted" style={{ margin: 0 }}>
              They receive an in-app notification and access to the matching event pages.
            </p>
          </div>
        </Card>
      ) : null}

      <ConfirmDialog
        open={sendCertOpen}
        onClose={() => setSendCertOpen(false)}
        title="Send certificate"
        description={`Email a PDF certificate to every attendee who was present at "${event.title}"?`}
        confirmLabel="Send certificate"
        tone="primary"
        loading={sendCertificates.isPending}
        onConfirm={() => sendCertificates.mutate()}
      />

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
        title={
          action?.type === "approve"
            ? "Approve & publish event"
            : action
              ? actionLabel(action.type)
              : ""
        }
        description={
          action?.type === "approve"
            ? "Approving publishes the event immediately and makes it visible to participants. The note is recorded in status history."
            : "The reason is recorded in the status history."
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setAction(null)} disabled={lifecycle.isPending}>
              Cancel
            </Button>
            <Button
              variant={isRejectAction ? "danger" : "primary"}
              loading={lifecycle.isPending}
              disabled={!isNoteAction && reason.trim().length < 5}
              onClick={() => lifecycle.mutate({ type: action.type })}
            >
              Confirm
            </Button>
          </>
        }
      >
        {isNoteAction ? (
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
        open={visibilityOpen}
        onClose={() => setVisibilityOpen(false)}
        title="Event visibility"
        description="Public events are visible to participants once approved (approval publishes automatically). Private events are staff-only."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setVisibilityOpen(false)}
              disabled={saveVisibility.isPending}
            >
              Cancel
            </Button>
            <Button
              loading={saveVisibility.isPending}
              disabled={visibilityDraft === event.visibility}
              onClick={() => saveVisibility.mutate()}
            >
              Save visibility
            </Button>
          </>
        }
      >
        {visibilityError ? (
          <div className="banner bad" role="alert" style={{ marginBottom: 12 }}>
            <Icon name="alert" size={15} />
            <span>{visibilityError}</span>
          </div>
        ) : null}
        <Field label="Visibility" htmlFor="event-visibility-quick">
          <Select
            id="event-visibility-quick"
            value={visibilityDraft}
            onChange={(changeEvent) => setVisibilityDraft(changeEvent.target.value)}
          >
            <option value="PUBLIC">Public (visible to participants)</option>
            <option value="PRIVATE">Private (staff only)</option>
          </Select>
        </Field>
        {["APPROVED", "PUBLISHED"].includes(event.status) ? (
          <div className="banner warn" style={{ marginTop: 12 }}>
            <Icon name="alert" size={15} />
            <span>
              Changing visibility on an approved or published event re-opens approval. Once it is
              approved again, it is published automatically.
            </span>
          </div>
        ) : null}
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
