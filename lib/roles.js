import { formatTitle } from "./format";
import { hasPermission } from "./permissions";

export const ROLE_LABELS = {
  SUPER_ADMIN: "Super Admin",
  ADMIN: "Admin",
  DEPT_ADMIN: "HOD (Faculty)",
  FACULTY: "Faculty",
  FACULTY_STAFF: "Faculty Staff",
  STUDENT: "Student",
  ORGANIZER: "Faculty (legacy)",
  COMMITTEE_MEMBER: "Committee Member",
  VOLUNTEER: "Volunteer",
  GUEST: "Guest",
};

export const SELECTABLE_ROLE_NAMES = [
  "SUPER_ADMIN",
  "ADMIN",
  "DEPT_ADMIN",
  "FACULTY",
  "FACULTY_STAFF",
  "STUDENT",
  "GUEST",
];

export function isDepartmentHodAccount(me) {
  return (me?.roles ?? []).some((role) => role?.name === "DEPT_ADMIN");
}

export function isFacultyParticipantAccount(me) {
  const names = new Set((me?.roles ?? []).map((role) => role?.name));
  return (
    names.has("FACULTY") ||
    names.has("ORGANIZER") ||
    names.has("FACULTY_STAFF")
  );
}

export function roleLabel(name) {
  return ROLE_LABELS[name] ?? formatTitle(name);
}

export const ASSIGNMENT_TYPE_OPTIONS = [
  { value: "EVENT_ORGANIZER", label: "Event organizer" },
  { value: "REGISTRATION_MANAGER", label: "Registration manager" },
  { value: "PAYMENT_VERIFIER", label: "Payment verifier" },
  { value: "FINANCE_MANAGER", label: "Finance manager" },
  { value: "ATTENDANCE_SCANNER", label: "Attendance scanner" },
  { value: "COMMITTEE_LEAD", label: "Committee lead" },
  { value: "COMMITTEE_MEMBER", label: "Committee member" },
  { value: "VOLUNTEER", label: "Volunteer" },
  { value: "VOLUNTEER_COORDINATOR", label: "Volunteer coordinator" },
  { value: "CERTIFICATE_MANAGER", label: "Certificate manager" },
  { value: "EVENT_STAFF", label: "Event staff" },
  { value: "ORGANIZER", label: "Organizer (legacy)" },
  { value: "SCANNER", label: "Scanner (legacy)" },
];

const ASSIGNMENT_TYPE_LABELS = Object.fromEntries(
  ASSIGNMENT_TYPE_OPTIONS.map((option) => [option.value, option.label]),
);

export function assignmentTypeLabel(value, customRole) {
  if (customRole?.name) return customRole.name;
  return ASSIGNMENT_TYPE_LABELS[value] ?? formatTitle(value ?? "Event role");
}

/**
 * Choose the dedicated dashboard presentation from capabilities, never from a
 * raw role name.
 */
export function dashboardKind(me, can) {
  if (isSuperAdminCapability(can)) {
    return "super-admin";
  }
  if (isCentralAdminCapability(can)) return "admin";
  if (can("event:read_any") && can("event:create")) return "admin";
  if (can("event:read_dept") || can("event:create") || can("event:hod_approve")) {
    return "faculty";
  }
  return "student";
}

/** Capability footprint of the Super Admin role (approvals, venues, departments). */
export function isSuperAdminCapability(can) {
  return can("event:approve") && (can("venue:manage") || can("department:create"));
}

/** Central Admin: creates university-wide events, but has no department-event scope. */
export function isCentralAdminCapability(can) {
  return (
    can("event:create") &&
    can("department:read") &&
    !can("event:read_dept") &&
    !can("event:approve")
  );
}

/** Meaningful links for an event role, derived from its effective permissions. */
export function assignmentLinks(assignment) {
  const eventId = assignment.eventId;
  const perms = assignment.effectivePermissions ?? [];
  const can = (key) => hasPermission(perms, key);
  const links = [];

  if (can("attendance:checkin") || can("attendance:manual_checkin")) {
    links.push({ label: "Check-in scanner", href: "/checkin", icon: "scan" });
  }
  if (can("attendance:read_assigned") && !can("attendance:checkin")) {
    links.push({ label: "Attendance roster", href: `/attendance/${eventId}`, icon: "scan" });
  }
  if (can("registration:read_assigned") || can("registration:approve")) {
    links.push({
      label: "Registrations",
      href: `/events/${eventId}/registrations`,
      icon: "registrations",
    });
  }
  if (can("payment:verify") || can("payment:read_assigned")) {
    links.push({ label: "Payments", href: `/events/${eventId}/payments`, icon: "payments" });
  }
  if (can("committee:read_assigned") || can("committee:manage")) {
    links.push({ label: "Committees", href: `/events/${eventId}/committees`, icon: "committee" });
  }
  if (can("certificate:issue") || can("certificate:revoke")) {
    links.push({
      label: "Certificates",
      href: `/events/${eventId}/certificates`,
      icon: "certificate",
    });
  }
  if (can("event:update") || can("event:assign_staff")) {
    links.push({ label: "Manage event", href: `/events/${eventId}`, icon: "edit" });
  }
  links.push({ label: "Open event", href: `/events/${eventId}`, icon: "events" });
  return links.filter(
    (link, index, all) => all.findIndex((candidate) => candidate.href === link.href) === index,
  );
}
