const OPEN_STATUSES = ["PENDING", "APPROVED", "WAITLISTED"];

/**
 * Why a ticket cannot be emailed yet, or "" when it can. The server issues the
 * ticket only once the registration is approved and its payment is settled.
 * Returns null for registrations that will never get one (rejected, cancelled).
 */
export function ticketBlockedReason(registration) {
  const status = registration?.status;
  if (status === "CONFIRMED") return "";
  if (!OPEN_STATUSES.includes(status)) return null;
  const paid = ["VERIFIED", "WAIVED"].includes(registration.paymentStatus);
  if (status === "APPROVED") {
    return "The payment must be verified first. The ticket is then emailed automatically.";
  }
  return paid
    ? "Approve this registration first. The ticket is then emailed automatically."
    : "Approve this registration and verify its payment first. The ticket is then emailed automatically.";
}
