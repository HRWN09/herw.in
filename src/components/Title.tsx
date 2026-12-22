"use client";

import { useEffect, useRef } from "react";

/**
 * A section heading the hunter runs through. The orange dot travels along the baseline
 * once, the thin letters swell as it passes, and it comes to rest as the full stop.
 * Afterwards the letters lean towards the pointer. Each letter keeps the width of its
 * resting weight, so nothing around it moves.
 */
export function Title({
  as: Tag = "h2",
  id,
  lines,
  className = "",
  rest = 200,
  delay = 0,
  stop = true,
}: {
  as?: "h1" | "h2" | "h3";
  id: string;
  lines: string[];
  className?: string;
  /** Resting font weight. */
  rest?: number;
  /** Seconds to wait before the run. */
  delay?: number;
  /** Whether the dot stays as the full stop. */
  stop?: boolean;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = ref.current;
    const dot = dotRef.current;
    if (!root || !dot) return;
    const letters = [...root.querySelectorAll<HTMLElement>("[data-l]")];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let spots: { x: number; y: number; w: number; h: number }[] = [];
    let size = 16;
    let raf = 0;
    let begun = 0; // when the run started
    let done = false;
    let visible = false;
    let pointer: { x: number; y: number } | null = null;
    let pull = 0;
    let last = 0;
    const weights = new Float32Array(letters.length).fill(rest);

    // Freeze every letter at its resting width (in em, so font-size changes still scale).
    function measure() {
      size = parseFloat(getComputedStyle(root!).fontSize);
      letters.forEach((el) => {
        el.style.width = "";
        el.style.fontWeight = "";
      });
      const widths = letters.map((el) => el.getBoundingClientRect().width / size);
      letters.forEach((el, i) => (el.style.width = `${widths[i].toFixed(4)}em`));
      const box = root!.getBoundingClientRect();
      spots = letters.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height };
      });
      weights.fill(rest);
      place(done || reduce.matches ? letters.length : -1);
    }

    /** Puts the dot at a (fractional) letter; hops between lines. */
    function place(at: number) {
      const n = spots.length;
      if (!n) return;
      const i = Math.min(n - 1, Math.max(0, Math.floor(at)));
      const a = spots[i];
      const b = spots[Math.min(n - 1, i + 1)];
      const k = Math.min(1, Math.max(0, at - i));
      const end = i === n - 1;
      const hop = !end && Math.abs(b.y - a.y) > 2 ? Math.sin(k * Math.PI) * size * 0.5 : 0;
      const x = end ? a.x + a.w * k + size * 0.1 * k : a.x + (b.x - a.x) * k;
      const y = (end ? a.y : a.y + (b.y - a.y) * k) + a.h / 2 + size * 0.27 - hop;
      dot!.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      dot!.style.opacity = at < 0 || (!stop && at >= n) ? "0" : "1";
    }

    function tick(now: number) {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      const n = letters.length;
      let runner = -99;
      if (begun && !done) {
        const t = (now - begun) / 1000 - delay;
        const long = 0.55 + n * 0.032;
        const u = Math.min(1, Math.max(0, t / long));
        runner = t < 0 ? -99 : (1 - Math.pow(1 - u, 1.7)) * n;
        if (t >= 0) place(runner);
        if (u >= 1) done = true;
      }
      pull += ((pointer ? 1 : 0) - pull) * (1 - Math.exp(-dt * 9));
      let moving = pull > 0.01 || pointer !== null;
      letters.forEach((el, i) => {
        const s = spots[i];
        let goal = rest + 560 * Math.exp(-((runner - i - 0.5) ** 2) / 2.6);
        if (pointer) {
          const d = Math.hypot(pointer.x - s.x - s.w / 2, (pointer.y - s.y - s.h / 2) * 1.2) / size;
          goal = Math.max(goal, rest + 480 * Math.exp(-(d * d) / 1.7));
        }
        const speed = goal > weights[i] ? 26 : 5;
        weights[i] += (goal - weights[i]) * (1 - Math.exp(-dt * speed));
        if (Math.abs(weights[i] - rest) > 2) moving = true;
        el.style.fontWeight = String(Math.round(weights[i]));
      });
      if (visible && (!done || moving)) raf = requestAnimationFrame(tick);
    }
    const wake = () => {
      if (raf || reduce.matches) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (!visible) return;
        if (!begun && !reduce.matches) begun = performance.now();
        wake();
      },
      { threshold: 0.6 },
    );
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !done) return;
      const box = root.getBoundingClientRect();
      pointer = { x: e.clientX - box.left, y: e.clientY - box.top };
      wake();
    };
    const onLeave = () => (pointer = null);

    let width = 0;
    const ro = new ResizeObserver(([e]) => {
      if (Math.abs(e.contentRect.width - width) < 1) return;
      width = e.contentRect.width;
      measure();
    });
    let live = true;
    document.fonts.ready.then(() => {
      if (!live) return;
      measure();
      ro.observe(root);
      io.observe(root);
    });
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
    };
  }, [rest, delay, stop]);

  return (
    <Tag id={id} className={className}>
      <span className="sr-only">{lines.join(" ")}</span>
      <span ref={ref} aria-hidden="true" className="relative block" style={{ fontWeight: rest }}>
        {lines.map((line) => (
          <span key={line} className="block">
            {line.split(" ").map((word, w) => (
              <span key={w}>
                {w > 0 && " "}
                <span className="inline-block whitespace-nowrap">
                  {[...word].map((ch, i) => (
                    <span key={i} data-l="" className="inline-flex justify-center">
                      {ch}
                    </span>
                  ))}
                </span>
              </span>
            ))}
          </span>
        ))}
        <span ref={dotRef} data-dot="" className="absolute top-0 left-0 size-[0.17em] rounded-full bg-signal opacity-0 shadow-[0_0_0.35em_var(--signal)]" />
      </span>
    </Tag>
  );
}
