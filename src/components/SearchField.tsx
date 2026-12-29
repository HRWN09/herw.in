"use client";

import { useEffect, useRef, useState } from "react";
import { neuropath } from "@/content/site";

// Recorded benchmark totals from the public NeuroPath results, as [Dijkstra, hand-written A*, learned A*].
const RUNS = [
  { name: "Tiny", cost: 6, counts: [15, 12, 8] },
  { name: "Small", cost: 14, counts: [240, 188, 78] },
  { name: "Medium", cost: 15, counts: neuropath.result.bars.map((b) => b.value) },
];
const PLANNERS = ["Dijkstra", "A*, my heuristic", "A*, learned heuristic"];
const COLORS = ["#c3ccd8", "#8fb1ff", "#ff6a45"];
const PER_SECOND = 420; // every planner opens states at the same speed

type Dot = { x: number; y: number; rank: [number, number, number]; r: number };

/**
 * One dot per state Dijkstra opened, fanned out from the start towards the goal. The other
 * planners open the dots nearest the straight route, which is how a better estimate narrows a search.
 */
function field(run: (typeof RUNS)[number], w: number, h: number) {
  const n = run.counts[0];
  const pad = Math.min(34, w * 0.06);
  const start = { x: pad, y: h / 2 };
  const goal = { x: w - pad, y: h / 2 };
  const reach = goal.x - start.x;
  const collect = (gap: number) => {
    const out: { x: number; y: number }[] = [];
    const row = gap * 0.866;
    const half = Math.floor((h / 2 - 10) / row);
    for (let j = -half; j <= half; j++)
      for (let i = 0; ; i++) {
        const x = start.x + i * gap + (j & 1 ? gap / 2 : 0);
        if (x > goal.x + 0.1) break;
        const y = h / 2 + j * row;
        if (Math.hypot(x - start.x, y - start.y) <= reach + 0.1) out.push({ x, y });
      }
    return out;
  };
  let lo = 2;
  let hi = reach;
  for (let k = 0; k < 26; k++) {
    const mid = (lo + hi) / 2;
    if (collect(mid).length >= n) lo = mid;
    else hi = mid;
  }
  const gap = lo;
  const from = (p: { x: number; y: number }) => Math.hypot(p.x - start.x, p.y - start.y);
  const detour = (p: { x: number; y: number }) => from(p) + Math.hypot(p.x - goal.x, p.y - goal.y);
  const pts = collect(gap)
    .sort((a, b) => from(a) - from(b))
    .slice(0, n);
  const dots: Dot[] = pts.map((p) => ({ ...p, rank: [-1, -1, -1], r: Math.min(gap * 0.3, 7) }));
  dots.forEach((d, i) => (d.rank[0] = i));
  for (const which of [1, 2] as const)
    [...dots]
      .sort((a, b) => detour(a) - detour(b))
      .slice(0, run.counts[which])
      .sort((a, b) => from(a) - from(b))
      .forEach((d, i) => (d.rank[which] = i));
  return { dots, start, goal };
}

export function SearchField() {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const countRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [run, setRun] = useState(2);
  const [planner, setPlanner] = useState(2);
  const chosen = useRef(false); // the visitor took over, so the demo stops cycling
  const playRef = useRef<(p: number) => void>(() => {});

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const g = canvas?.getContext("2d");
    if (!box || !canvas || !g) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const counts = RUNS[run].counts;
    let scene = field(RUNS[run], 600, 300);
    let w = 0;
    let h = 0;
    let which = 2;
    let begun = -1; // time the current search began; -1 = settled
    let raf = 0;
    let visible = false;
    let shown = false;
    let next = 0;

    function draw(now: number) {
      raf = 0;
      const n = counts[which];
      const opened = begun < 0 ? n : Math.min(n, ((now - begun) / 1000) * Math.max(PER_SECOND * (counts[0] / 973), 12));
      const after = begun < 0 ? 1 : Math.min(1, Math.max(0, (now - begun) / 1000 - n / Math.max(PER_SECOND * (counts[0] / 973), 12)) / 0.7);
      g!.clearRect(0, 0, w, h);
      for (const d of scene.dots) {
        const k = d.rank[which];
        const age = k < 0 ? -1 : opened - k;
        const lit = age > 0;
        const fresh = lit && begun >= 0 ? Math.max(0, 1 - age / 46) : 0;
        g!.globalAlpha = lit ? 0.5 + 0.5 * fresh : 1;
        g!.fillStyle = lit ? COLORS[which] : "#232a33";
        g!.beginPath();
        g!.arc(d.x, d.y, d.r * (lit ? 1 + fresh * 0.75 : 0.62), 0, 6.283);
        g!.fill();
      }
      g!.globalAlpha = 1;
      // The best path, the same for all three, drawn once the goal is opened.
      const { start, goal } = scene;
      const reach = (1 - Math.pow(1 - after, 3)) * (goal.x - start.x);
      if (after > 0) {
        g!.strokeStyle = "#ffffff";
        g!.lineWidth = 2;
        g!.beginPath();
        g!.moveTo(start.x, start.y);
        g!.lineTo(start.x + reach, start.y);
        g!.stroke();
      }
      g!.fillStyle = "#e8ebef";
      g!.beginPath();
      g!.arc(start.x, start.y, 6, 0, 6.283);
      g!.fill();
      g!.strokeStyle = "#ff6a45";
      g!.lineWidth = 2.5;
      g!.fillStyle = "#0e1115";
      g!.beginPath();
      g!.arc(goal.x, goal.y, 8, 0, 6.283);
      g!.fill();
      g!.stroke();
      if (after > 0) {
        g!.fillStyle = "#ff6a45";
        g!.shadowColor = "#ff6a45";
        g!.shadowBlur = 14;
        g!.beginPath();
        g!.arc(start.x + reach, start.y, 6, 0, 6.283);
        g!.fill();
        g!.shadowBlur = 0;
      }
      const label = countRefs.current[which];
      if (label) label.textContent = String(Math.round(opened));
      if (begun >= 0 && opened >= n && after >= 1) begun = -1;
      if (begun >= 0 && visible) raf = requestAnimationFrame(draw);
      else if (begun < 0 && !chosen.current && visible && which < 2 && !reduce.matches) {
        next = window.setTimeout(() => play(which + 1), 700);
      }
    }
    function play(p: number) {
      window.clearTimeout(next);
      countRefs.current.forEach((el, i) => el && (el.textContent = String(counts[i])));
      which = p;
      setPlanner(p);
      begun = reduce.matches ? -1 : performance.now();
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(draw);
    }
    playRef.current = play;

    const ro = new ResizeObserver(() => {
      w = box.clientWidth;
      h = box.clientHeight;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      scene = field(RUNS[run], w, h);
      if (!raf) raf = requestAnimationFrame(draw);
    });
    ro.observe(box);
    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (!visible) return;
        if (!shown) {
          shown = true;
          play(chosen.current ? 2 : 0);
        } else if (!raf) raf = requestAnimationFrame(draw);
      },
      { threshold: 0.45 },
    );
    io.observe(box);
    return () => {
      window.clearTimeout(next);
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [run]);

  const { counts, cost } = RUNS[run];
  const saved = Math.round(100 * (1 - counts[2] / counts[0]));

  return (
    <figure>
      <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Planner">
        {PLANNERS.map((name, i) => (
          <button
            key={name}
            type="button"
            aria-pressed={planner === i}
            onClick={() => {
              chosen.current = true;
              playRef.current(i);
            }}
            className={`group border-t-2 pt-3 text-left motion-safe:transition-colors max-sm:flex max-sm:items-baseline max-sm:justify-between ${planner === i ? "" : "border-grid text-ink-soft hover:border-ink-soft hover:text-ink"}`}
            style={planner === i ? { borderColor: COLORS[i] } : undefined}
          >
            <span className="block text-sm font-medium sm:text-base">{name}</span>
            <span className="mt-1 block text-3xl font-semibold tabular-nums sm:text-5xl">
              <span ref={(el) => void (countRefs.current[i] = el)}>{counts[i]}</span>
            </span>
          </button>
        ))}
      </div>

      <div
        ref={boxRef}
        role="img"
        aria-label={`${counts[0]} dots for the states Dijkstra opened. A* with my heuristic opened ${counts[1]} of them, A* with the learned heuristic only ${counts[2]}.`}
        className="relative mt-6 h-[clamp(240px,34vw,430px)]"
      >
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />
      </div>

      <figcaption className="mt-5 flex flex-wrap items-start justify-between gap-x-10 gap-y-4">
        <p className="max-w-[62ch] leading-relaxed text-ink-soft">
          <strong className="text-ink">{saved}% fewer states than Dijkstra, and still the best path</strong> (cost {cost}). Each
          dot is one state a planner had to open. The counts are measured{run === 2 ? " on a 16-host network the model never saw in training" : ""}; the
          layout is a sketch.
        </p>
        <div className="flex gap-2" role="group" aria-label="Network size">
          {RUNS.map((r, i) => (
            <button key={r.name} type="button" className="lab-chip glass" aria-pressed={run === i} onClick={() => setRun(i)}>
              {r.name}
            </button>
          ))}
        </div>
      </figcaption>
    </figure>
  );
}
