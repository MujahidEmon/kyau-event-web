const STATUS_TONES = {
  DRAFT: "quiet",
  SUBMITTED: "warn",
  UNDER_REVIEW: "warn",
  PENDING: "warn",
  UNPAID: "warn",
  RESUBMISSION_REQUIRED: "warn",
  APPROVED: "ok",
  PUBLISHED: "brand",
  CONFIRMED: "ok",
  VERIFIED: "ok",
  ACTIVE: "ok",
  COMPLETED: "info",
  ARCHIVED: "quiet",
  WAIVED: "quiet",
  REFUNDED: "info",
  WAITLISTED: "violet",
  REJECTED: "bad",
  CANCELLED: "bad",
  REVOKED: "bad",
  INACTIVE: "quiet",
  NONE: "quiet",
};

export function statusTone(status) {
  return STATUS_TONES[status] ?? "quiet";
}
