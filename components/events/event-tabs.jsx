"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import { usePermissions } from "@/lib/auth-context";
import { SPRING } from "@/lib/motion";

// A tab is only rendered when the caller holds one of its keys, so a scanner or
// volunteer never lands on a section that answers 403.
const TABS = [
  { label: "Overview", href: (id) => `/events/${id}` },
  {
    label: "Registrations",
    href: (id) => `/events/${id}/registrations`,
    any: ["registration:read_dept", "registration:read_assigned"],
  },
  { label: "Form", href: (id) => `/events/${id}/form`, any: ["event:update"] },
  {
    label: "Payments",
    href: (id) => `/events/${id}/payments`,
    any: ["payment:configure", "payment:read_assigned"],
  },
  {
    label: "Venues",
    href: (id) => `/events/${id}/venues`,
    any: ["venue:read_allocations", "venue:request"],
  },
  {
    label: "Attendance",
    href: (id) => `/attendance/${id}`,
    any: ["attendance:read_assigned", "attendance:checkin", "attendance:manual_checkin"],
  },
  { label: "Committees", href: (id) => `/events/${id}/committees`, any: ["committee:read_assigned"] },
  {
    label: "Feedback",
    href: (id) => `/events/${id}/feedback`,
    any: ["feedback:read_summary", "event:update"],
  },
  {
    label: "Certificates",
    href: (id) => `/events/${id}/certificates`,
    any: ["certificate:issue", "certificate:revoke"],
  },
  { label: "Reports", href: (id) => `/events/${id}/reports`, any: ["report:read_assigned"] },
  {
    label: "Tour",
    href: (id) => `/events/${id}/tour`,
    any: ["event:read_dept", "event:read_assigned"],
    tourOnly: true,
  },
];

export function EventTabs({ eventId, isTour = true }) {
  const pathname = usePathname();
  const { canAny } = usePermissions();

  const tabs = TABS.filter(
    (tab) => (!tab.any || canAny(tab.any)) && (!tab.tourOnly || isTour),
  ).map((tab) => ({
    label: tab.label,
    href: tab.href(eventId),
  }));
  const activeHref = tabs
    .filter((tab) => pathname === tab.href || pathname.startsWith(`${tab.href}/`))
    .sort((left, right) => right.href.length - left.href.length)[0]?.href;

  return (
    <div className="tabhost" style={{ marginBottom: 16 }}>
      <nav className="tabs" aria-label="Event sections">
        {tabs.map((tab) => {
          const active = tab.href === activeHref;
          return (
            <Link
              key={tab.label}
              href={tab.href}
              className={active ? "on" : undefined}
              aria-current={active ? "page" : undefined}
            >
              {active ? (
                <motion.span
                  className="tab-underline"
                  layoutId="event-tab-underline"
                  aria-hidden="true"
                  transition={SPRING}
                />
              ) : null}
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
