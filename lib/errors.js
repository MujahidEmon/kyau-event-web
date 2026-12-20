import axios from "axios";

const DEFAULT_MESSAGES = {
  network_error: "Cannot reach the server. Check your connection and try again.",
  canceled: "The request was canceled.",
  validation_error: "Some fields need attention.",
  invalid_sort: "That sort order is not supported.",
  unauthenticated: "Your session has expired. Please sign in again.",
  forbidden: "You do not have access to this.",
  not_found: "This is not available to you.",
  invalid_transition: "That action is not allowed in the current state.",
  duplicate_registration: "You already have an active registration for this event.",
  duplicate_payment_reference: "This payment reference has already been used.",
  capacity_exceeded: "This event is full.",
  ticket_already_used: "This ticket has already been checked in.",
  ticket_revoked: "This ticket has been revoked.",
  ticket_invalid: "This ticket is not valid.",
  wrong_event: "This ticket belongs to a different event.",
  registration_closed: "Registration is closed.",
  admin_registration_not_allowed: "Admin accounts cannot register for events.",
  registration_not_confirmed: "This registration is not confirmed yet.",
  cancellation_window_closed: "Cancellation is no longer possible.",
  payment_window_closed: "The payment window has closed.",
  amount_mismatch: "The amount does not match the configured fee.",
  proof_required: "A payment proof is required.",
  payment_method_unavailable: "That payment method is not enabled.",
  not_paid_event: "This event does not require payment.",
  free_event: "This is a free event.",
  checkin_window_closed: "Check-in is not open for this event right now.",
  event_not_checkinable: "This event cannot be checked in.",
  already_checked_in: "This participant is already checked in.",
  event_locked_after_registrations: "Dates and capacity are locked once registrations exist.",
  event_incomplete: "The event is missing required details.",
  event_window_invalid: "The event dates are not valid.",
  event_not_ended: "This event has not ended yet.",
  venue_not_approved: "The venue booking is not approved yet.",
  venue_unavailable: "That venue is already booked for this time.",
  venue_inactive: "That venue is inactive.",
  field_has_answers: "This field already has answers and cannot be deleted.",
  assignee_not_member: "The assignee is not a member of this committee.",
  department_in_use: "This department still has active users or events.",
  rate_limited: "Too many attempts. Please wait a moment.",
  refresh_token_reused: "Your session was ended for security. Please sign in again.",
  feature_unavailable: "This feature is not available in this environment.",
  certificate_revoked: "This certificate has been revoked and is no longer available.",
  certificate_already_issued: "An active certificate already exists for this registration.",
  certificate_disabled: "Certificates are not enabled for this event.",
  feedback_has_submissions: "The feedback form cannot change after submissions exist.",
  feedback_already_submitted: "Feedback has already been submitted.",
  feedback_closed: "Feedback is not open for this event.",
  idempotency_in_progress: "That request is still being processed. Please wait a moment.",
  idempotency_key_conflict: "This request key was already used with a different payload.",
  role_in_use: "This role is still assigned to staff members.",
};

export class ApiError extends Error {
  constructor(message, { status = 0, code = "unknown_error", errors = [], isNetwork = false } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.errors = errors;
    this.isNetwork = isNetwork;
  }
}

function statusCode(status) {
  if (status === 400) return "validation_error";
  if (status === 401) return "unauthenticated";
  if (status === 403) return "forbidden";
  if (status === 404) return "not_found";
  if (status === 409) return "conflict";
  if (status === 422) return "unprocessable";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "server_error";
  return "unknown_error";
}

export function toApiError(error) {
  if (error instanceof ApiError) return error;

  if (axios.isCancel(error)) {
    return new ApiError(DEFAULT_MESSAGES.canceled, { code: "canceled" });
  }

  const response = error?.response;
  if (!response) {
    return new ApiError(DEFAULT_MESSAGES.network_error, {
      code: "network_error",
      isNetwork: true,
    });
  }

  const status = response.status;
  const body = response.data && typeof response.data === "object" && !(response.data instanceof Blob)
    ? response.data
    : {};

  const code = typeof body.code === "string" ? body.code : statusCode(status);
  const message =
    typeof body.message === "string" && body.message.trim()
      ? body.message
      : DEFAULT_MESSAGES[code] ?? DEFAULT_MESSAGES.network_error;
  const errors = Array.isArray(body.errors) ? body.errors : [];

  return new ApiError(message, { status, code, errors });
}

export const isUnauthorized = (error) => toApiError(error).status === 401;
export const isForbidden = (error) => toApiError(error).status === 403;
export const isNotFound = (error) => toApiError(error).status === 404;
export const isValidationError = (error) => toApiError(error).status === 400;

export function describeError(error, fallback = "Something went wrong. Please try again.") {
  const apiError = toApiError(error);
  // Prefer the specific server message (business rules include actionable
  // detail); fall back to the catalog when the server sent none.
  return apiError.message || DEFAULT_MESSAGES[apiError.code] || fallback;
}

export function shouldRetryQuery(failureCount, error) {
  const apiError = toApiError(error);
  if (apiError.status === 0) return failureCount < 2;
  if (apiError.status >= 500) return failureCount < 2;
  return false;
}

export function fieldErrors(error) {
  const apiError = toApiError(error);
  if (apiError.status !== 400 || !apiError.errors.length) return {};
  return apiError.errors.reduce((map, item) => {
    if (item?.field) map[item.field] = item.message ?? "Invalid value";
    return map;
  }, {});
}
