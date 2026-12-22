"use client";

import { useEffect, useRef, useState } from "react";

// Project months refer to public repository creation, not shipping dates.
const milestones = [
  ["2024", "NMAM Institute", "Started my B.Tech in AI and Data Science.", "#about"],
  ["Feb 2026", "VetDiagno", "Brought three ML models into one web app.", "#vetdiagno"],
  ["Sep 2026", "NeuroPath", "Tested whether A* could explore fewer states.", "#neuropath"],
  ["Dec 2026", "herw.in", "Turned a pathfinding experiment into a playable portfolio.", "#lab"],
  ["Dec 2026", "KadalCast", "Started forecasting heatwaves in the Arabian Sea.", "#kadalcast"],
];

/** The timeline. The hunter travels it once and stops at the newest project. */
export function Journey() {
  const ref = useRef<HTMLOListElement>(null);
  const [run, setRun] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setRun(true), io.disconnect()), { threshold: 0.5 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section aria-label="My journey" className="border-b border-grid bg-sheet">
      <div className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <ol ref={ref} data-run={run || undefined} className="journey relative grid max-md:auto-rows-fr md:grid-cols-5">
          {milestones.map(([date, title, story, href], i) => (
            <li key={title} className="relative" style={{ "--i": i } as React.CSSProperties}>
              <a href={href} className="group block pb-7 pl-7 md:pt-7 md:pr-6 md:pb-0 md:pl-0">
                <span aria-hidden="true" className="journey-node" />
                <span className="text-sm text-ink-soft">{date}</span>
                <span className="mt-1 block text-xl font-semibold underline-offset-4 group-hover:underline">{title}</span>
                <span className="mt-1 block max-w-[35ch] leading-relaxed text-ink-soft">{story}</span>
              </a>
            </li>
          ))}
          <li aria-hidden="true" className="journey-line" />
          <li aria-hidden="true" className="journey-dot" />
        </ol>
      </div>
    </section>
  );
}
