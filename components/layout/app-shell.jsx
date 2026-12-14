"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Sidebar } from "./sidebar";
import { DrawerScrim, TabBar, Topbar } from "./topbar";

export function AppShell({ children }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const restoreFocusRef = useRef(null);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);
  const openDrawer = useCallback(() => {
    restoreFocusRef.current = document.activeElement;
    setDrawerOpen(true);
  }, []);

  useEffect(() => {
    document.body.classList.toggle("drawer", drawerOpen);
  }, [drawerOpen]);

  // The phone drawer is a modal surface: Escape closes it, the page behind it
  // stops scrolling, focus moves inside, and focus returns to the trigger.
  useEffect(() => {
    if (!drawerOpen) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event) => {
      if (event.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);

    const first = document.querySelector("#side a, #side button");
    if (first instanceof HTMLElement) first.focus();

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      const trigger = restoreFocusRef.current;
      if (trigger instanceof HTMLElement) trigger.focus();
    };
  }, [drawerOpen]);

  useEffect(() => {
    const onScroll = () => {
      document.body.classList.toggle("scrolled", window.scrollY > 10);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      document.body.classList.remove("scrolled", "drawer");
    };
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Topbar />
      <div className="shell">
        <DrawerScrim onClose={closeDrawer} />
        <Sidebar onNavigate={closeDrawer} />
        <main className="main" id="main" inert={drawerOpen || undefined}>
          <div className="page">{children}</div>
        </main>
      </div>
      <TabBar onMore={openDrawer} drawerOpen={drawerOpen} />
    </>
  );
}
