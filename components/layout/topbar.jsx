"use client";

import Link from "next/link";
import { Crest, Icon } from "@/components/ui/icons";
import { NotificationBell } from "./notification-bell";

export function Topbar({ onMenu, menuOpen = false }) {
  return (
    <header className="topbar">
      <button
        type="button"
        className="ib plain"
        onClick={onMenu}
        aria-expanded={menuOpen}
        aria-controls="side"
        aria-label="Open menu"
      >
        <Icon name="menu" size={19} />
      </button>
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
