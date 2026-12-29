"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { spring, still } from "./fluid";

/**
 * A card whose contents change. It flows to its new height instead of jumping there, and what is marked data-fresh fades in.
 * `on` says which contents these are. `inside` names a box around it that must not resize along the way (a 3D scene
 * fills it): the space the card ends up with is taken at once, and only the card itself flows.
 */
export function Reshape({ on, inside, className = "", children }: { on: string | number; inside?: string; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const height = useRef(0);
  const around = useRef(0);
  const flow = useRef<Animation | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const box = inside ? el.closest<HTMLElement>(inside) : null;
    const ro = new ResizeObserver(() => {
      height.current = el.offsetHeight;
      if (box) around.current = box.offsetHeight;
    });
    ro.observe(el);
    if (box) ro.observe(box);
    return () => ro.disconnect();
  }, [inside]);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const was = height.current;
    flow.current?.cancel(); // still flowing from the last change: carry on from there, but measure where it really ends
    const now = el.offsetHeight;
    height.current = now;
    const box = inside ? el.closest<HTMLElement>(inside)?.offsetHeight : undefined;
    // What the box itself grew is filled in below the card, and the rest above it.
    const below = box && around.current ? box - around.current : 0;
    if (box) around.current = box;
    if (!was || still()) return;
    const hold = box ? [{ marginTop: `${now - was - below}px`, marginBottom: `${below}px` }, { marginTop: "0px", marginBottom: "0px" }] : [{}, {}];
    if (was !== now) flow.current = el.animate([{ height: `${was}px`, overflow: "clip", ...hold[0] }, { height: `${now}px`, overflow: "clip", ...hold[1] }], { duration: 640, easing: spring() });
    for (const part of el.querySelectorAll("[data-fresh]")) part.animate([{ opacity: 0, filter: "blur(5px)" }, {}], { duration: 380, easing: "ease-out" });
  }, [on, inside]);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
