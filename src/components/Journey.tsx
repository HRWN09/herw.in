"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { milestones } from "@/content/site";

/**
 * The timeline. On a phone the hunter stays at one height on the screen and the list
 * slides past it; on a wide screen it runs along the top once. The path reaches exactly
 * from the first stop to the last, so it always comes to rest on the newest project.
 */
export function Journey() {
  const ref = useRef<HTMLOListElement>(null);
  const [run, setRun] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setRun(true), io.disconnect()), { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <section id="journey" aria-label="My journey" className="page scroll-mt-16 bg-linear-to-b from-sheet from-60% to-paper pt-4 pb-20">
      <ol ref={ref} data-run={run || undefined} className="journey relative grid">
        {milestones.map(({ date, title, story, points, href }, i) => (
          <li key={title} className="relative" style={{ "--i": i } as React.CSSProperties}>
            <Link href={href} className="group block pb-10 pl-8 min-[72rem]:pt-8 min-[72rem]:pr-8 min-[72rem]:pb-0 min-[72rem]:pl-0">
              <span aria-hidden="true" className="journey-node" />
              <span className="text-ink-soft">{date}</span>
              <span className="mt-1 block text-2xl font-semibold underline-offset-4 group-hover:underline">{title}</span>
              <span className="mt-2 block max-w-[35ch] leading-relaxed">{story}</span>
            </Link>
            <ul className="space-y-2 pb-10 pl-8 min-[72rem]:mt-5 min-[72rem]:pr-8 min-[72rem]:pb-0 min-[72rem]:pl-0 max-[71.99rem]:-mt-5">
              {points.map((p) => (
                <li key={p} className="flex max-w-[44ch] gap-3 leading-snug text-ink-soft">
                  <span aria-hidden="true" className="mt-[0.45em] size-1.5 shrink-0 rounded-full bg-signal/80" />
                  {p}
                </li>
              ))}
            </ul>
          </li>
        ))}
        <li aria-hidden="true" className="journey-walk">
          <span className="journey-line">
            <span className="journey-tail" />
          </span>
          <span className="journey-dot" />
        </li>
      </ol>
    </section>
  );
}
