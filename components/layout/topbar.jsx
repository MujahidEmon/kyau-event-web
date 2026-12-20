"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import { usePermissions } from "@/lib/auth-context";
import { isSuperAdminCapability } from "@/lib/roles";
import { Crest, Icon } from "@/components/ui/icons";
import { SPRING } from "@/lib/motion";
import { NotificationBell } from "./notification-bell";
import { isActivePath, MOBILE_TABS, visibleNavItems } from "./nav-items";

export function Topbar() {
  return (
    <header className="topbar">
      <Link className="topbar-brand" href="/dashboard" aria-label="KYAU Events dashboard">
        <span className="crest">
          <Crest size={16} />
        </span>
        <span className="tb-title ell">KYAU Events</span>
      </Link>
      <span className="grow" />
      <NotificationBell />
    </header>
  );
}

export function DrawerScrim({ onClose }) {
  // A backdrop is not a control: it must not be announceable or focusable.
  return <div className="drawer-scrim" onClick={onClose} aria-hidden="true" />;
}

export function TabBar({ onMore, drawerOpen = false }) {
  const pathname = usePathname();
  const { can, canAny } = usePermissions();
  const superAdmin = isSuperAdminCapability(can);
  const tabs = visibleNavItems(MOBILE_TABS, canAny, { superAdmin });

  return (
    <nav className="tabbar" aria-label="Primary">
      <div className="tb-in">
        {tabs.map((tab) => {
          if (tab.mid) {
            return (
              <Link key={tab.href} className="mid" href={tab.href} aria-label="Create event">
                <span className="tb-pc">
                  <Icon name={tab.icon} size={19} />
                </span>
                <em>New</em>
              </Link>
            );
          }

          const active = isActivePath(pathname, tab);

          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={active ? "on" : undefined}
              aria-current={active ? "page" : undefined}
            >
              {active ? (
                <motion.span
                  className="tb-lens"
                  layoutId="tab-lens"
                  aria-hidden="true"
                  transition={SPRING}
                />
              ) : null}
              <Icon name={tab.icon} size={19} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onMore}
          aria-expanded={drawerOpen}
          aria-controls="side"
          aria-label="More navigation"
        >
          <Icon name="grid" size={19} />
          <span>More</span>
        </button>
      </div>
    </nav>
  );
}
