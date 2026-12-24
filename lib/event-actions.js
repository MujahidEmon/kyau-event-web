/**
 * Event lifecycle rules for the UI, in one place.
 *
 * The server still validates every transition — this module only decides what to
 * offer, so pages stop re-deriving status lists inline and stop offering actions
 * the API refuses (e.g. editing a COMPLETED event, completing before `endAt`).
 *
 * Status lists mirror the backend `EVENT_TRANSITIONS` / `EDITABLE_STATUSES`.
 */
export const EVENT_EDITABLE_STATUSES = [
  "DRAFT",
  "REJECTED",
  "PENDING_HOD_APPROVAL",
  "PENDING_SUPER_ADMIN_APPROVAL",
  "APPROVED",
  "PUBLISHED",
];
export const EVENT_CANCELLABLE_STATUSES = [
  "DRAFT",
  "SUBMITTED",
  "PENDING_HOD_APPROVAL",
  "PENDING_SUPER_ADMIN_APPROVAL",
  "APPROVED",
  "PUBLISHED",
];
export const EVENT_ARCHIVABLE_STATUSES = ["COMPLETED", "CANCELLED"];

export const EVENT_ACTION_DENIED = {
  edit: false,
  registrationWindow: false,
  submit: false,
  hodApprove: false,
  hodReject: false,
  approve: false,
  reject: false,
  publish: false,
  complete: false,
  archive: false,
  cancel: false,
};

function endedAt(event, now) {
  if (!event?.endAt) return false;
  const end = new Date(event.endAt).getTime();
  return Number.isFinite(end) && end <= now;
}

/**
 * @param {object|null} event  Management-scoped event (has `status`, `endAt`).
 * @param {(key: string) => boolean} can  Permission checker from `usePermissions`.
 * @param {number} now  Injectable clock for tests.
 * @returns {typeof EVENT_ACTION_DENIED} allowed actions
 */
export function eventActions(event, can, now = Date.now(), actorId = null) {
  if (!event || typeof can !== "function") return { ...EVENT_ACTION_DENIED };

  const status = event.status;
  const isCreator = Boolean(actorId && event.createdById && event.createdById === actorId);

  return {
    edit: can("event:update") && EVENT_EDITABLE_STATUSES.includes(status),
    registrationWindow: can("event:update") && status === "PUBLISHED",
    submit: can("event:submit") && ["DRAFT", "REJECTED"].includes(status),
    hodApprove: !isCreator && can("event:hod_approve") && status === "PENDING_HOD_APPROVAL",
    hodReject: !isCreator && can("event:hod_reject") && status === "PENDING_HOD_APPROVAL",
    approve: !isCreator && can("event:approve") && ["SUBMITTED", "PENDING_SUPER_ADMIN_APPROVAL"].includes(status),
    reject: !isCreator && can("event:reject") && ["SUBMITTED", "PENDING_SUPER_ADMIN_APPROVAL"].includes(status),
    // Final approval publishes directly. Keep a separate publish action only
    // for legacy APPROVED events that still exist in the database.
    publish: can("event:publish") && status === "APPROVED",
    complete: can("event:complete") && status === "PUBLISHED" && endedAt(event, now),
    archive: can("event:archive") && EVENT_ARCHIVABLE_STATUSES.includes(status),
    cancel: can("event:cancel") && EVENT_CANCELLABLE_STATUSES.includes(status),
  };
}
