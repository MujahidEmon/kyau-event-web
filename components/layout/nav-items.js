export const NAV_GROUPS = [
  {
    label: "Work",
    items: [
      { label: "Dashboard", href: "/dashboard", icon: "overview", match: "exact" },
      {
        label: "Approvals",
        href: "/approvals",
        icon: "approve",
        any: ["event:approve", "event:hod_approve"],
      },
      { label: "My roles", href: "/my-roles", icon: "shield" },
      {
        label: "Events",
        href: "/events",
        icon: "events",
        any: ["event:read_dept", "event:read_any", "event:read_assigned", "event:create"],
      },
      {
        label: "Registrations",
        href: "/registrations",
        icon: "registrations",
        any: ["registration:read_dept", "registration:read_assigned"],
      },
      {
        label: "Payments",
        href: "/payments",
        icon: "payments",
        any: ["payment:read_assigned", "payment:configure"],
      },
      {
        label: "Check-in",
        href: "/checkin",
        icon: "scan",
        any: ["attendance:checkin", "attendance:manual_checkin"],
      },
      {
        label: "My committees",
        href: "/committees",
        icon: "committee",
        any: ["committee:read_assigned", "committee:manage", "committee:update_own_task"],
      },
    ],
  },
  {
    label: "Programs",
    items: [
      { label: "Venues", href: "/venues", icon: "building", any: ["venue:manage"] },
      {
        label: "Certificates",
        href: "/certificates",
        icon: "certificate",
        any: ["certificate:issue", "certificate:revoke"],
      },
      { label: "Feedback", href: "/feedback", icon: "feedback", any: ["feedback:read_summary"] },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Departments", href: "/departments", icon: "departments", any: ["department:read"] },
      { label: "People", href: "/users", icon: "users", any: ["user:read_dept", "user:read_any"] },
      {
        label: "Categories",
        href: "/categories",
        icon: "categories",
        any: ["category:create", "category:update"],
      },
      {
        label: "Reports",
        href: "/reports",
        icon: "reports",
        any: ["report:read_assigned", "report:read_dept", "report:read_any"],
      },
    ],
  },
];

export const MOBILE_TABS = [
  { label: "Home", href: "/dashboard", icon: "overview", match: "exact" },
  {
    label: "Events",
    href: "/events",
    icon: "events",
    any: ["event:read_dept", "event:read_any", "event:read_assigned", "event:create"],
  },
  { label: "New", href: "/events/new", icon: "plus", any: ["event:create"], mid: true },
  {
    label: "Registrations",
    href: "/registrations",
    icon: "registrations",
    any: ["registration:read_dept", "registration:read_assigned"],
  },
  {
    label: "Payments",
    href: "/payments",
    icon: "payments",
    any: ["payment:read_assigned", "payment:configure"],
  },
];

/** Always-visible account links in the sidebar footer (same registry as the rail). */
export const FOOTER_NAV = [
  { label: "Profile", href: "/profile", icon: "user" },
  { label: "Notifications", href: "/notifications", icon: "bell" },
];

export function isActivePath(pathname, item) {
  if (!pathname) return false;
  if (item.match === "exact") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

/** The three management areas a Super Admin console exposes. */
export const SUPER_ADMIN_NAV_HREFS = new Set([
  "/dashboard",
  "/approvals",
  "/venues",
  "/departments",
]);

export function visibleNavItems(items, canAny, { superAdmin = false } = {}) {
  return items.filter((item) => {
    if (item.any && !canAny(item.any)) return false;
    if (superAdmin) return SUPER_ADMIN_NAV_HREFS.has(item.href);
    return true;
  });
}
