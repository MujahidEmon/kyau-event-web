export function permissionMatches(grant, key) {
  if (grant === "*") return true;
  if (grant === key) return true;
  if (grant.endsWith(":*")) return key.startsWith(grant.slice(0, -1));
  return false;
}

export function hasPermission(permissions, key) {
  if (!Array.isArray(permissions) || !key) return false;
  return permissions.some((grant) => permissionMatches(grant, key));
}

export function hasAnyPermission(permissions, keys) {
  if (!Array.isArray(keys) || !keys.length) return false;
  return keys.some((key) => hasPermission(permissions, key));
}

export function hasAllPermissions(permissions, keys) {
  if (!Array.isArray(keys) || !keys.length) return false;
  return keys.every((key) => hasPermission(permissions, key));
}

export const PARTICIPANT_PERMISSION_KEYS = [
  "registration:create_self",
  "registration:read_self",
  "registration:cancel_self",
  "payment:submit_self",
  "payment:read_self",
  "certificate:read_self",
  "feedback:submit_self",
];

export function isParticipantPermission(key) {
  return PARTICIPANT_PERMISSION_KEYS.includes(key);
}

export function isManagementOnlyAccount(me) {
  const roles = me?.roles ?? [];
  return roles.some((role) => role?.name === "ADMIN" || role?.name === "SUPER_ADMIN");
}

/**
 * Mirrors the backend catalog in
 * `kyau-event-backend/src/modules/access-control/permissions.constants.js`.
 * Keys are strings; a typo fails closed (UI hidden, server still enforces).
 */
export const PERMISSION_KEYS = {
  user: [
    "user:read_self",
    "user:update_self",
    "user:read_dept",
    "user:read_any",
    "user:create",
    "user:update",
    "user:deactivate",
    "user:assign_role",
  ],
  department: [
    "department:read",
    "department:create",
    "department:update",
    "department:deactivate",
    "department:manage_admin",
  ],
  category: ["category:read", "category:create", "category:update", "category:deactivate"],
  event: [
    "event:create",
    "event:update_draft",
    "event:update",
    "event:submit",
    "event:approve",
    "event:reject",
    "event:hod_approve",
    "event:hod_reject",
    "event:publish",
    "event:cancel",
    "event:complete",
    "event:archive",
    "event:read_public",
    "event:read_assigned",
    "event:read_dept",
    "event:read_any",
    "event:assign_staff",
  ],
  venue: [
    "venue:read",
    "venue:manage",
    "venue:request",
    "venue:approve",
    "venue:cancel",
    "venue:read_allocations",
  ],
  registration: [
    "registration:create_self",
    "registration:read_self",
    "registration:cancel_self",
    "registration:read_assigned",
    "registration:read_dept",
    "registration:read_participant_data",
    "registration:approve",
    "registration:reject",
    "registration:waitlist",
    "registration:export",
  ],
  payment: [
    "payment:submit_self",
    "payment:read_self",
    "payment:read_assigned",
    "payment:configure",
    "payment:verify",
    "payment:reject",
    "payment:request_resubmission",
    "payment:add_note",
    "payment:read_proof",
  ],
  attendance: [
    "attendance:checkin",
    "attendance:manual_checkin",
    "attendance:correct",
    "attendance:read_assigned",
  ],
  committee: [
    "committee:read_assigned",
    "committee:manage",
    "committee:manage_tasks",
    "committee:update_own_task",
  ],
  report: ["report:read_assigned", "report:read_dept", "report:read_any", "report:export"],
  audit: ["audit:read"],
  certificate: ["certificate:issue", "certificate:revoke", "certificate:read_self"],
  feedback: ["feedback:submit_self", "feedback:read_summary"],
  food: ["food:read", "food:manage"],
  volunteer: ["volunteer:manage"],
};

export const ALL_PERMISSION_KEYS = Object.values(PERMISSION_KEYS).flat();
