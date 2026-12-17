"use client";
import { useEffect, useRef } from "react";

export default function Timeline({ children }: { children: React.ReactNode }) {
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const el = list.current!;
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let cleanup: (() => void) | undefined;
    let active = true;
    async function start() {
      if (media.matches) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (!active || media.matches || cleanup) return;
      gsap.registerPlugin(ScrollTrigger);
      const ctx = gsap.context(() => {
        gsap.fromTo(
          el,
          { "--read": 0 },
          {
            "--read": 1,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start: "top 75%",
              end: "bottom 65%",
              scrub: 0.25,
            },
          },
        );
      }, el);
      cleanup = () => ctx.revert();
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          observer.disconnect();
          void start();
          media.addEventListener("change", update);
        }
      },
      { rootMargin: "240px" },
    );
    function update() {
      cleanup?.();
      cleanup = undefined;
      if (!media.matches) void start();
    }
    observer.observe(el);
    return () => {
      active = false;
      media.removeEventListener("change", update);
      observer.disconnect();
      cleanup?.();
    };
  }, []);
  return (
    <ol ref={list} className="timeline">
      {children}
    </ol>
  );
}
