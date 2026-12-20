"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAuth, usePermissions } from "@/lib/auth-context";
import { initials } from "@/lib/format";
import { isSuperAdminCapability, roleLabel } from "@/lib/roles";
import { Crest, Icon } from "@/components/ui/icons";
import { SPRING } from "@/lib/motion";
import { isActivePath, FOOTER_NAV, NAV_GROUPS, visibleNavItems } from "./nav-items";

export function Sidebar({ onNavigate }) {
  const pathname = usePathname();
  const { me, logout } = useAuth();
  const { can, canAny } = usePermissions();
  const superAdmin = isSuperAdminCapability(can);
  const scrollRef = useRef(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return undefined;

    const update = () =>
      element.classList.toggle("scroll-fade", element.scrollHeight - element.clientHeight > 4);
    update();

    const observer = new ResizeObserver(update);
    observer.observe(element);
    if (element.firstElementChild) observer.observe(element.firstElementChild);

    return () => observer.disconnect();
  }, []);

  const primaryRole = me?.roles?.[0]?.name;
  const roleLabelText = primaryRole ? roleLabel(primaryRole) : "Signed in";
  const roleText = me?.department?.code
    ? `${roleLabelText} · ${me.department.code}`
    : roleLabelText;

  return (
    <aside className="side" id="side">
      <Link className="brand" href="/dashboard">
        <span className="crest">
          <Crest size={23} />
        </span>
        <span>
          <b>KYAU Events</b>
          <span>University console</span>
        </span>
      </Link>

      <div className="side-scroll" ref={scrollRef}>
        {NAV_GROUPS.map((group) => {
          const items = visibleNavItems(group.items, canAny, { superAdmin });
          if (!items.length) return null;
          return (
            <div key={group.label}>
              <div className="nav-label">{group.label}</div>
              <nav className="nav" aria-label={group.label}>
                {items.map((item) => {
                  const active = isActivePath(pathname, item);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={active ? "on" : undefined}
                      aria-current={active ? "page" : undefined}
                    >
                      {active ? (
                        <motion.span
                          className="nav-lens"
                          layoutId="nav-active"
                          aria-hidden="true"
                          transition={SPRING}
                        />
                      ) : null}
                      <Icon name={item.icon} size={17} />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          );
        })}
      </div>

      <div className="side-foot">
        <nav className="nav" aria-label="Footer">
          {FOOTER_NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={active ? "on" : undefined}
                aria-current={active ? "page" : undefined}
              >
                {active ? (
                  <motion.span
                    className="nav-lens"
                    layoutId="nav-active"
                    aria-hidden="true"
                    transition={SPRING}
                  />
                ) : null}
                <Icon name={item.icon} size={17} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="who">
          <span className="av">{initials(me?.fullName)}</span>
          <span className="grow">
            <b>{me?.fullName ?? "Signed in"}</b>
            <span>{roleText}</span>
          </span>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            title="Sign out"
            style={{ color: "var(--ink-3)", display: "grid", placeItems: "center" }}
          >
            <Icon name="logout" size={15} />
          </button>
        </div>
      </div>
    </aside>
  );
}
