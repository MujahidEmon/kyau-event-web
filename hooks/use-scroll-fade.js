import { useEffect } from "react";

/**
 * Fades the edge of a horizontal rail while it hides more, and keeps the
 * selected item in view. `activeKey` re-runs it when the selection changes.
 */
export function useScrollFade(ref, activeKey) {
  useEffect(() => {
    const rail = ref.current;
    if (!rail) return undefined;

    const update = () => {
      const hidden = rail.scrollWidth - rail.clientWidth;
      rail.classList.toggle("fade-l", hidden > 2 && rail.scrollLeft > 2);
      rail.classList.toggle("fade-r", hidden > 2 && rail.scrollLeft < hidden - 2);
    };
    const reveal = () => {
      const active = rail.querySelector(".on");
      if (active) {
        // Scroll only the rail: scrollIntoView would also move the page.
        const offset = active.getBoundingClientRect().left - rail.getBoundingClientRect().left;
        rail.scrollLeft += offset - (rail.clientWidth - active.clientWidth) / 2;
      }
      update();
    };

    reveal();
    rail.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(reveal);
    observer.observe(rail);
    return () => {
      rail.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [ref, activeKey]);
}
