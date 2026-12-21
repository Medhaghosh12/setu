"use client";

import { inView } from "motion/react";
import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";

const preference = "(prefers-reduced-motion: reduce)";
function subscribe(change: () => void) {
  const media = matchMedia(preference);
  media.addEventListener("change", change);
  window.addEventListener("setu:accessibility", change);
  return () => {
    media.removeEventListener("change", change);
    window.removeEventListener("setu:accessibility", change);
  };
}

export function useReducedMotionPreference() {
  return useSyncExternalStore(
    subscribe,
    () =>
      matchMedia(preference).matches ||
      document.documentElement.classList.contains("access-motion"),
    () => true,
  );
}

export default function HomeMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotionPreference();

  useEffect(() => {
    if (reduced) return;
    const targets = root.current!.querySelectorAll(
      ".steps, .story-art > div, .barriers article, .service-grid article, .trust .card",
    );
    // One observer for the page. The original artwork stays visible before hydration.
    const stop = inView(
      targets,
      (element) => {
        element.classList.add("arrived");
      },
      { margin: "0px 0px -6% 0px" },
    );
    return () => {
      stop();
      targets.forEach((element) => element.classList.remove("arrived"));
    };
  }, [reduced]);

  return (
    <div ref={root} className="home">
      {children}
    </div>
  );
}
