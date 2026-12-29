"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { spring, still } from "./fluid";

/**
 * Words on a button that change, like "Copy email" to "Copied". The button flows to its
 * new width while the old words blur into the new ones. `on` says which words these are.
 */
export function Swap({ on, className = "", children }: { on: string | number | boolean; className?: string; children: ReactNode }) {
  const box = useRef<HTMLSpanElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const before = useRef<{ on: typeof on; copy: HTMLElement } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    const now = words.current;
    if (!el || !now) return;
    const was = before.current;
    before.current = { on, copy: now.cloneNode(true) as HTMLElement };
    if (!was || was.on === on || still()) return;

    const { copy } = was;
    copy.setAttribute("aria-hidden", "true");
    copy.classList.add("swap-old");
    el.querySelector(".swap-old")?.remove();
    el.append(copy);
    const from = copy.offsetWidth;
    const to = now.offsetWidth;
    copy.animate([{}, { opacity: 0, filter: "blur(6px)", scale: 0.86 }], { duration: 190, easing: "ease-in", fill: "forwards" }).onfinish = () => copy.remove();
    now.animate([{ opacity: 0, filter: "blur(6px)", scale: 0.86 }, {}], { duration: 340, delay: 90, easing: "cubic-bezier(0.22, 1, 0.3, 1)", fill: "backwards" });
    if (from !== to) el.animate([{ width: `${from}px` }, { width: `${to}px` }], { duration: 620, easing: spring() });
  });

  return (
    <span ref={box} className="swap">
      <span ref={words} className={`swap-words ${className}`}>
        {children}
      </span>
    </span>
  );
}
