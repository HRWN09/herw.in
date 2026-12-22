"use client";

import { useEffect, useRef } from "react";

/** The hunter, sitting in the menu. It watches your cursor and blinks now and then. */
export function HunterFace() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const onMove = (e: PointerEvent) => {
      if (raf || e.pointerType !== "mouse") return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left - r.width / 2;
        const y = e.clientY - r.top - r.height / 2;
        const d = Math.hypot(x, y) || 1;
        const pull = Math.min(1, d / 60);
        el.style.setProperty("--x", ((x / d) * pull).toFixed(3));
        el.style.setProperty("--y", ((y / d) * pull).toFixed(3));
      });
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);
  return (
    <span ref={ref} aria-hidden="true" className="hunter-face">
      <span className="hunter-eyes" />
    </span>
  );
}
