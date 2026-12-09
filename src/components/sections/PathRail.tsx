"use client";

import { useEffect, useState } from "react";

const STOPS = [
  { id: "top", label: "Hunter" },
  { id: "work", label: "Work" },
  { id: "lab", label: "Lab" },
  { id: "skills", label: "Skills" },
  { id: "practice", label: "Practice" },
  { id: "contact", label: "Contact" },
];

/**
 * A search path down the left edge. Each section is a node; as you scroll,
 * the path draws itself to every section you've reached.
 */
export function PathRail() {
  const [reached, setReached] = useState(0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const els = STOPS.map((s) => document.getElementById(s.id)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = els.indexOf(e.target as HTMLElement);
          setCurrent(i);
          setReached((r) => Math.max(r, i));
        }
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <nav
      aria-label="Sections"
      className={`fixed top-1/2 left-5 z-30 -translate-y-1/2 max-xl:hidden ${current === 0 ? "pointer-events-none opacity-0" : "opacity-100"} motion-safe:transition-opacity`}
    >
      <ol className="flex flex-col items-center">
        {STOPS.map((s, i) => (
          <li key={s.id} className="flex flex-col items-center">
            {i > 0 && (
              <span aria-hidden="true" className="relative block h-9 w-0.5 overflow-hidden bg-grid">
                <span
                  className={`absolute inset-0 origin-top bg-pen motion-safe:transition-transform motion-safe:duration-500 ${
                    i <= reached ? "scale-y-100" : "scale-y-0"
                  }`}
                />
              </span>
            )}
            <a
              href={`#${s.id}`}
              aria-label={s.label}
              aria-current={i === current ? "location" : undefined}
              title={s.label}
              className="group relative grid size-6 place-items-center"
            >
              <span
                className={`block rounded-full motion-safe:transition-colors ${
                  i === current ? "size-3.5 bg-signal" : i <= reached ? "size-2.5 bg-pen" : "size-2.5 border-2 border-grid bg-paper"
                }`}
              />
              <span className="pointer-events-none absolute left-8 rounded-full border border-grid bg-sheet px-2.5 py-1 text-sm whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">
                {s.label}
              </span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
