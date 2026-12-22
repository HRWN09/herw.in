"use client";

import { useEffect, useRef, useState } from "react";

const STOPS = [
  { id: "top", label: "Hunter" },
  { id: "about", label: "About" },
  { id: "work", label: "KadalCast" },
  { id: "neuropath", label: "NeuroPath" },
  { id: "vetdiagno", label: "VetDiagno" },
  { id: "lab", label: "Lab" },
  { id: "reverse", label: "Reverse Hunt" },
  { id: "skills", label: "Skills" },
  { id: "practice", label: "Practice" },
  { id: "activity", label: "GitHub activity" },
  { id: "contact", label: "Contact" },
];

/**
 * The page's scroll bar on desktop: a dotted rail with a hollow square per
 * section, a draggable thumb and the orange hunter riding inside it.
 * Native scrolling (wheel, keys, touch) is untouched; on touch devices the
 * browser's own overlay bar is used instead.
 */
export function ScrollPole() {
  const railRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [ticks, setTicks] = useState<{ id: string; label: string; at: number }[]>([]);
  const [hover, setHover] = useState<string | null>(null);
  const [current, setCurrent] = useState("top");

  useEffect(() => {
    const rail = railRef.current;
    const thumb = thumbRef.current;
    const dot = dotRef.current;
    if (!rail || !thumb || !dot) return;
    let raf = 0;
    let thumbH = 40;
    let dragging: { startY: number; startScroll: number } | null = null;
    let stops: { id: string; top: number }[] = [];
    let currentId = "top";

    const metrics = () => {
      const doc = document.documentElement;
      const max = Math.max(1, doc.scrollHeight - window.innerHeight);
      const trackH = rail.clientHeight;
      return { max, trackH, doc };
    };

    const paint = () => {
      raf = 0;
      const { max, trackH } = metrics();
      const t = Math.min(1, Math.max(0, window.scrollY / max));
      const y = t * (trackH - thumbH);
      thumb.style.transform = `translateY(${y}px)`;
      // The section whose top has passed the upper third of the screen is the current one.
      const probe = window.scrollY + window.innerHeight / 3;
      let id = stops[0]?.id ?? "top";
      for (const s of stops) if (s.top <= probe) id = s.id;
      if (id !== currentId) {
        currentId = id;
        setCurrent(id);
      }
      dot.style.transform = `translateY(${y + thumbH / 2 - 5}px)`;
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(paint);
    };

    const layout = () => {
      const { max, trackH, doc } = metrics();
      thumbH = Math.max(36, Math.round(trackH * (window.innerHeight / doc.scrollHeight)));
      thumb.style.height = `${thumbH}px`;
      stops = STOPS.map((s) => {
        const el = document.getElementById(s.id);
        return { id: s.id, top: el ? el.getBoundingClientRect().top + window.scrollY : 0 };
      });
      setTicks(STOPS.map((s, i) => ({ ...s, at: Math.min(1, stops[i].top / max) })));
      paint();
    };

    const onDown = (e: PointerEvent) => {
      e.preventDefault();
      thumb.setPointerCapture(e.pointerId);
      dragging = { startY: e.clientY, startScroll: window.scrollY };
      thumb.dataset.drag = "1";
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const { max, trackH } = metrics();
      const ratio = max / Math.max(1, trackH - thumbH);
      window.scrollTo({ top: dragging.startScroll + (e.clientY - dragging.startY) * ratio, behavior: "instant" });
    };
    const onUp = () => {
      dragging = null;
      delete thumb.dataset.drag;
    };
    const onRail = (e: PointerEvent) => {
      if (e.target !== rail) return;
      const r = rail.getBoundingClientRect();
      const { max } = metrics();
      const t = (e.clientY - r.top - thumbH / 2) / Math.max(1, r.height - thumbH);
      window.scrollTo({ top: Math.min(1, Math.max(0, t)) * max, behavior: "smooth" });
    };

    thumb.addEventListener("pointerdown", onDown);
    thumb.addEventListener("pointermove", onMove);
    thumb.addEventListener("pointerup", onUp);
    thumb.addEventListener("pointercancel", onUp);
    rail.addEventListener("pointerdown", onRail);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", layout);
    const ro = new ResizeObserver(layout);
    ro.observe(document.body);
    layout();

    return () => {
      cancelAnimationFrame(raf);
      thumb.removeEventListener("pointerdown", onDown);
      thumb.removeEventListener("pointermove", onMove);
      thumb.removeEventListener("pointerup", onUp);
      thumb.removeEventListener("pointercancel", onUp);
      rail.removeEventListener("pointerdown", onRail);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", layout);
      ro.disconnect();
    };
  }, []);

  return (
    <>
      {/* Inverting layer: white marks that read on both the night hero and the light pages.
          The blend sits on the fixed element itself so it mixes with the page, not an isolated layer. */}
      <div ref={railRef} aria-hidden="true" className="scroll-pole fixed top-24 right-2 bottom-6 z-40 w-4 cursor-pointer mix-blend-difference">
        <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[repeating-linear-gradient(to_bottom,#ffffffb0_0_1px,transparent_1px_4px)]" />
        {ticks.map((t) => (
          <button
            key={t.id}
            type="button"
            tabIndex={-1}
            onClick={() => document.getElementById(t.id)?.scrollIntoView({ behavior: "smooth" })}
            onMouseEnter={() => setHover(t.id)}
            onMouseLeave={() => setHover(null)}
            className={`absolute left-1/2 size-[7px] -translate-x-1/2 -translate-y-1/2 border border-white transition-[transform,background-color] hover:scale-150 ${
              t.id === current ? "scale-125 bg-white" : "bg-transparent"
            }`}
            style={{ top: `${t.at * 100}%` }}
          />
        ))}
        <div
          ref={thumbRef}
          className="absolute top-0 left-1/2 w-[5px] -translate-x-1/2 cursor-grab rounded-full bg-white transition-[width] hover:w-[7px] data-[drag]:w-[7px] data-[drag]:cursor-grabbing"
        />
      </div>
      {/* The hunter rides in the thumb (not inverted, so it stays orange). */}
      <div aria-hidden="true" className="scroll-pole pointer-events-none fixed top-24 right-2 bottom-6 z-40 w-4">
        <div ref={dotRef} className="absolute top-0 left-1/2 size-2.5 -translate-x-1/2 rounded-full bg-[#ff6a3d] shadow-[0_0_10px_#ff6a3d]" />
        {hover && (
          <span
            className="glass absolute right-6 -translate-y-1/2 rounded-full px-3 py-1 text-sm font-semibold whitespace-nowrap"
            style={{ top: `${(ticks.find((t) => t.id === hover)?.at ?? 0) * 100}%` }}
          >
            {ticks.find((t) => t.id === hover)?.label}
          </span>
        )}
      </div>
    </>
  );
}
