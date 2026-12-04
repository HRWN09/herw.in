"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { ArrowDown, FlagCheckered } from "@phosphor-icons/react";
import { search, neighbors } from "@/lib/pathfinding";
import { GLYPH_H, textCells, textWidth } from "@/lib/pixelFont";
import { profile } from "@/content/site";
import { emit, useExperience, useSeekEvent } from "@/components/experience/Experience";

function subscribeMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useReducedMotion() {
  return useSyncExternalStore(
    subscribeMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

const REPLAN_MS = 90;
const FADE_MS = 650;
const ESCAPE_GOAL_MS = 10_000;

export function HunterHero() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const scoreRef = useRef<HTMLDivElement>(null);
  const caughtRef = useRef<HTMLSpanElement>(null);
  const escapeRef = useRef<HTMLSpanElement>(null);
  const statusRef = useRef<HTMLParagraphElement>(null);
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  const flashRef = useRef(-1e9);
  const { unlock, play } = useExperience();
  const unlockRef = useRef(unlock);
  const playRef = useRef(play);

  useEffect(() => {
    reducedRef.current = reduced;
    unlockRef.current = unlock;
    playRef.current = play;
  });

  // Typing the handle makes the lettering flash in pen ink.
  useSeekEvent("secret", () => {
    flashRef.current = performance.now();
  });

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!section || !canvas || !ctx) return;

    // ----- grid state -----
    let cell = 20;
    let cols = 0;
    let rows = 0;
    let letters = new Uint8Array(0); // drawn walls (HRWN09)
    let blocked = new Uint8Array(0); // letters + invisible walls under the copy
    let visitedAt = new Float64Array(0);
    let gridLayer: HTMLCanvasElement | null = null;
    let offX = 0;
    let offY = 0;

    // ----- hunter state -----
    let hx = 1;
    let hy = 1; // position in cell units (cell centers at integer + 0.5 handled in draw)
    let placed = false;
    let path: number[] = [];
    let pathIdx = 0;
    let lastPlan = 0;
    let target = -1;
    let pointer: { x: number; y: number; active: boolean } = { x: 0, y: 0, active: false };
    const trail: { x: number; y: number }[] = [];
    let burst: { x: number; y: number; t: number } | null = null;
    let pausedUntil = 0;
    let chaseStart = performance.now();
    let escapeStart = 0;
    let escapeAwarded = false;
    let caught = 0;
    let bestEscape = 0;
    let lastHud = 0;
    let raf = 0;
    let running = false;
    let visible = true;

    const css = () => {
      const s = getComputedStyle(section);
      const v = (n: string) => s.getPropertyValue(n).trim();
      return { wall: v("--wall"), pen: v("--pen"), signal: v("--signal"), grid: v("--grid"), gridSoft: v("--grid-soft") };
    };
    let colors = css();

    const idx = (x: number, y: number) => y * cols + x;
    const inBounds = (x: number, y: number) => x >= 0 && y >= 0 && x < cols && y < rows;

    function nearestFree(i: number): number {
      if (!blocked[i]) return i;
      const seen = new Uint8Array(cols * rows);
      const q = [i];
      seen[i] = 1;
      while (q.length) {
        const cur = q.shift()!;
        if (!blocked[cur]) return cur;
        for (const nb of neighbors(cur, cols, rows)) {
          if (!seen[nb]) {
            seen[nb] = 1;
            q.push(nb);
          }
        }
      }
      return i;
    }

    function markRect(el: HTMLElement | null, pad: number) {
      if (!el) return;
      const sr = section!.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const x0 = Math.floor((r.left - sr.left - offX) / cell) - pad;
      const y0 = Math.floor((r.top - sr.top - offY) / cell) - pad;
      const x1 = Math.ceil((r.right - sr.left - offX) / cell) + pad;
      const y1 = Math.ceil((r.bottom - sr.top - offY) / cell) + pad;
      for (let y = Math.max(0, y0); y < Math.min(rows, y1); y++)
        for (let x = Math.max(0, x0); x < Math.min(cols, x1); x++) blocked[idx(x, y)] = 2;
    }

    function layout() {
      const w = section!.clientWidth;
      const h = section!.clientHeight;
      if (!w || !h) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      cell = w < 640 ? 16 : 20;
      cols = Math.floor(w / cell);
      rows = Math.floor(h / cell);
      offX = Math.floor((w - cols * cell) / 2);
      offY = 0;
      letters = new Uint8Array(cols * rows);
      blocked = new Uint8Array(cols * rows);
      visitedAt = new Float64Array(cols * rows);

      // Lettering: one line when it fits, otherwise HRW / N09 on two lines.
      const word = "HRWN09";
      const scale = cols >= 96 ? 2 : 1;
      const oneLine = textWidth(word) * scale + 4 <= cols;
      const lines = oneLine ? [word] : ["HRW", "N09"];
      // On phones the scoreboard sits top-right, so the lettering starts below it.
      const top = cols < 40 ? 6 : 3;
      lines.forEach((line, li) => {
        const lw = textWidth(line) * scale;
        const ox = Math.floor((cols - lw) / 2);
        const oy = top + li * (GLYPH_H + 1) * scale;
        for (const [gx, gy] of textCells(line, 0, 0)) {
          for (let sy = 0; sy < scale; sy++)
            for (let sx = 0; sx < scale; sx++) {
              const x = ox + gx * scale + sx;
              const y = oy + gy * scale + sy;
              if (inBounds(x, y)) {
                letters[idx(x, y)] = 1;
                blocked[idx(x, y)] = 1;
              }
            }
        }
      });
      // The copy and the scoreboard are invisible walls, so the hunter never runs under text.
      markRect(copyRef.current, 1);
      markRect(scoreRef.current, 1);

      // Pre-render the graph paper.
      gridLayer = document.createElement("canvas");
      gridLayer.width = canvas!.width;
      gridLayer.height = canvas!.height;
      const g = gridLayer.getContext("2d")!;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      for (let x = 0; x <= cols; x++) {
        g.fillStyle = x % 5 === 0 ? colors.grid : colors.gridSoft;
        g.fillRect(offX + x * cell, 0, 1, rows * cell);
      }
      for (let y = 0; y <= rows; y++) {
        g.fillStyle = y % 5 === 0 ? colors.grid : colors.gridSoft;
        g.fillRect(offX, offY + y * cell, cols * cell, 1);
      }

      // Keep the hunter where it is across resizes; only place it on first layout
      // or when its cell disappeared. It starts bottom-right, in plain view.
      const keep = placed && hx < cols && hy < rows && !blocked[idx(Math.round(hx), Math.round(hy))];
      if (!keep) {
        const start = nearestFree(idx(Math.max(1, cols - 6), Math.max(1, rows - 4)));
        hx = start % cols;
        hy = Math.floor(start / cols);
        placed = true;
      }
      path = [];
      trail.length = 0;
    }

    const cellAt = (px: number, py: number) => {
      const x = Math.floor((px - offX) / cell);
      const y = Math.floor((py - offY) / cell);
      if (!inBounds(x, y)) return -1;
      return idx(x, y);
    };

    function plan(now: number) {
      if (target < 0) return;
      const from = nearestFree(idx(Math.round(hx), Math.round(hy)));
      const goal = nearestFree(target);
      const res = search({ cols, rows, walls: blocked, start: from, goal }, "astar");
      const n = Math.min(res.order.length, 500);
      for (let k = 0; k < n; k++) visitedAt[res.order[k]] = now;
      path = res.path;
      pathIdx = 1;
      lastPlan = now;
    }

    // After a catch, the hunter reappears at a random open cell a fair distance away.
    function respawnFar() {
      const px = pointer.active ? (pointer.x - offX) / cell : cols / 2;
      const py = pointer.active ? (pointer.y - offY) / cell : rows / 2;
      const want = Math.min(cols, rows) * 0.6;
      let best = -1;
      let bestScore = -Infinity;
      for (let k = 0; k < 40; k++) {
        const x = 1 + Math.floor(Math.random() * (cols - 2));
        const y = 1 + Math.floor(Math.random() * (rows - 2));
        const i = idx(x, y);
        if (blocked[i]) continue;
        const score = -Math.abs(Math.hypot(x - px, y - py) - want);
        if (score > bestScore) {
          bestScore = score;
          best = i;
        }
      }
      const c = best >= 0 ? best : nearestFree(idx(cols - 2, rows - 2));
      hx = c % cols;
      hy = Math.floor(c / cols);
      path = [];
      trail.length = 0;
    }

    function updateHud(now: number, force = false) {
      if (!force && now - lastHud < 200) return;
      lastHud = now;
      const current = pointer.active && escapeStart ? (now - escapeStart) / 1000 : 0;
      if (current > bestEscape) bestEscape = current;
      if (caughtRef.current) caughtRef.current.textContent = String(caught);
      if (escapeRef.current) escapeRef.current.textContent = `${bestEscape.toFixed(1)}s`;
    }

    function draw(now: number) {
      const w = canvas!.width;
      const h = canvas!.height;
      ctx!.clearRect(0, 0, w, h);
      if (gridLayer) {
        ctx!.save();
        ctx!.setTransform(1, 0, 0, 1, 0, 0);
        ctx!.drawImage(gridLayer, 0, 0);
        ctx!.restore();
      }

      // Visited cells fade out after each search.
      ctx!.fillStyle = colors.pen;
      for (let i = 0; i < visitedAt.length; i++) {
        const t = visitedAt[i];
        if (!t || blocked[i]) continue;
        const a = 1 - (now - t) / FADE_MS;
        if (a <= 0) continue;
        ctx!.globalAlpha = a * 0.22;
        ctx!.fillRect(offX + (i % cols) * cell + 1, offY + Math.floor(i / cols) * cell + 1, cell - 1, cell - 1);
      }
      ctx!.globalAlpha = 1;

      // Lettering.
      const flash = now - flashRef.current < 1600;
      ctx!.fillStyle = flash ? colors.pen : colors.wall;
      for (let i = 0; i < letters.length; i++) {
        if (!letters[i]) continue;
        ctx!.beginPath();
        ctx!.roundRect(offX + (i % cols) * cell + 1, offY + Math.floor(i / cols) * cell + 1, cell - 2, cell - 2, cell * 0.18);
        ctx!.fill();
      }

      const cx = (x: number) => offX + x * cell + cell / 2;
      const cy = (y: number) => offY + y * cell + cell / 2;

      // Planned path from the hunter to you.
      if (path.length > 1 && pathIdx < path.length) {
        ctx!.strokeStyle = colors.pen;
        ctx!.globalAlpha = 0.75;
        ctx!.lineWidth = 2;
        ctx!.setLineDash([4, 5]);
        ctx!.beginPath();
        ctx!.moveTo(cx(hx), cy(hy));
        for (let k = pathIdx; k < path.length; k++) ctx!.lineTo(cx(path[k] % cols), cy(Math.floor(path[k] / cols)));
        ctx!.stroke();
        ctx!.setLineDash([]);
        ctx!.globalAlpha = 1;
      }

      // Target ring under the pointer.
      if (target >= 0) {
        ctx!.strokeStyle = colors.pen;
        ctx!.lineWidth = 2;
        ctx!.beginPath();
        ctx!.arc(cx(target % cols), cy(Math.floor(target / cols)), cell * 0.38, 0, Math.PI * 2);
        ctx!.stroke();
      }

      // Trail (overlap: the tail lags behind the body).
      trail.forEach((p, k) => {
        ctx!.globalAlpha = ((k + 1) / trail.length) * 0.35;
        ctx!.fillStyle = colors.signal;
        ctx!.beginPath();
        ctx!.arc(cx(p.x), cy(p.y), cell * 0.28 * ((k + 1) / trail.length), 0, Math.PI * 2);
        ctx!.fill();
      });
      ctx!.globalAlpha = 1;

      // The hunter. It swells slightly before a lunge (anticipation).
      const pause = pausedUntil > now;
      const r = cell * (pause ? 0.3 : 0.42);
      ctx!.fillStyle = colors.signal;
      ctx!.beginPath();
      ctx!.arc(cx(hx), cy(hy), r, 0, Math.PI * 2);
      ctx!.fill();

      if (burst) {
        const p = (now - burst.t) / 600;
        if (p >= 1) burst = null;
        else {
          ctx!.strokeStyle = colors.signal;
          ctx!.globalAlpha = 1 - p;
          ctx!.lineWidth = 3;
          ctx!.beginPath();
          ctx!.arc(burst.x, burst.y, cell * (0.5 + p * 3.2), 0, Math.PI * 2);
          ctx!.stroke();
          ctx!.globalAlpha = 1;
        }
      }
    }

    let last = performance.now();
    function tick(now: number) {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (now >= pausedUntil) {
        if (target >= 0 && now - lastPlan > REPLAN_MS) plan(now);
        // Speed ramps up the longer the chase goes on.
        const speed = 10 + Math.min(7, ((now - chaseStart) / 1000) * 0.7);
        let budget = speed * dt;
        while (budget > 0 && pathIdx < path.length) {
          const nx = path[pathIdx] % cols;
          const ny = Math.floor(path[pathIdx] / cols);
          const dx = nx - hx;
          const dy = ny - hy;
          const dist = Math.hypot(dx, dy);
          if (dist <= budget) {
            hx = nx;
            hy = ny;
            budget -= dist;
            pathIdx++;
          } else {
            hx += (dx / dist) * budget;
            hy += (dy / dist) * budget;
            budget = 0;
          }
        }
        trail.push({ x: hx, y: hy });
        if (trail.length > 10) trail.shift();

        // Caught?
        if (target >= 0) {
          const tx = target % cols;
          const ty = Math.floor(target / cols);
          const goalFree = nearestFree(target);
          const gx = goalFree % cols;
          const gy = Math.floor(goalFree / cols);
          const reached = Math.hypot(hx - gx, hy - gy) < 0.35;
          const onPointer = Math.hypot(hx - tx, hy - ty) < 0.6;
          if (reached && (onPointer || !pointer.active)) {
            caught++;
            burst = { x: offX + hx * cell + cell / 2, y: offY + hy * cell + cell / 2, t: now };
            if (statusRef.current) statusRef.current.textContent = `Found you. That's ${caught}.`;
            unlockRef.current("caught");
            playRef.current("caught");
            pausedUntil = now + 900;
            escapeStart = 0;
            updateHud(now, true);
            window.setTimeout(() => {
              respawnFar();
              chaseStart = performance.now();
            }, 650);
          }
        }
      }

      // Escape time only counts out in the open: hiding over the text or letters resets it.
      if (pointer.active && now >= pausedUntil) {
        const hiding = target < 0 || blocked[target] !== 0;
        if (hiding) escapeStart = 0;
        else if (!escapeStart) escapeStart = now;
      }
      if (pointer.active && escapeStart && !escapeAwarded && now - escapeStart > ESCAPE_GOAL_MS) {
        escapeAwarded = true;
        unlockRef.current("escape");
      }
      updateHud(now);
      draw(now);
      if (running) raf = requestAnimationFrame(tick);
    }

    function start() {
      if (running || reducedRef.current || !visible || document.hidden) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    // Reduced motion: draw one solved search instead of a live chase.
    function drawStill(goal?: number) {
      const now = performance.now();
      const g = goal ?? nearestFree(idx(cols - 3, 2));
      target = g;
      const from = nearestFree(idx(Math.round(hx), Math.round(hy)));
      const res = search({ cols, rows, walls: blocked, start: from, goal: g }, "astar");
      res.order.forEach((c) => (visitedAt[c] = now + 1e9));
      path = res.path;
      pathIdx = 1;
      draw(now);
    }

    // ----- input -----
    const local = (e: PointerEvent) => {
      const r = section.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const p = local(e);
      if (!pointer.active) chaseStart = performance.now();
      pointer = { ...p, active: true };
      const c = cellAt(p.x, p.y);
      if (c >= 0) target = c;
    };
    const onLeave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointer.active = false;
      escapeStart = 0;
      target = -1;
      path = [];
    };
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("a,button")) return;
      const p = local(e);
      const c = cellAt(p.x, p.y);
      if (c < 0) return;
      if (reducedRef.current) {
        drawStill(nearestFree(c));
        return;
      }
      if (e.pointerType !== "mouse") {
        pointer = { ...p, active: false };
        target = c;
        if (statusRef.current) statusRef.current.textContent = "Hunter dispatched.";
      }
    };
    section.addEventListener("pointermove", onMove);
    section.addEventListener("pointerleave", onLeave);
    section.addEventListener("pointerdown", onDown);

    const ro = new ResizeObserver(() => {
      layout();
      if (reducedRef.current) drawStill();
      else draw(performance.now());
    });
    ro.observe(section);

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    io.observe(section);

    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVisibility);

    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => {
      colors = css();
      layout();
      if (reducedRef.current) drawStill();
    };
    scheme.addEventListener("change", onScheme);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotion = () => {
      if (motion.matches) {
        stop();
        drawStill();
      } else start();
    };
    motion.addEventListener("change", onMotion);

    layout();
    if (reducedRef.current) drawStill();
    else start();

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
      section.removeEventListener("pointerdown", onDown);
      document.removeEventListener("visibilitychange", onVisibility);
      scheme.removeEventListener("change", onScheme);
      motion.removeEventListener("change", onMotion);
    };
  }, []);

  return (
    <section
      id="top"
      ref={sectionRef}
      aria-labelledby="hero-title"
      className="relative min-h-[calc(100dvh-4rem)] touch-manipulation overflow-hidden bg-paper"
    >
      <canvas
        ref={canvasRef}
        className="absolute inset-0"
        role="img"
        aria-label="Graph paper with the letters HRWN09 drawn as walls. An orange A* hunter chases your cursor around them."
      />

      <div ref={scoreRef} className="absolute top-4 right-4 rounded-[14px] border border-grid bg-sheet/90 px-4 py-3 text-sm sm:top-6 sm:right-6">
        <p className="text-ink-soft">
          Times caught: <span ref={caughtRef} className="font-semibold text-ink">0</span>
        </p>
        <p className="text-ink-soft">
          Best escape: <span ref={escapeRef} className="font-semibold text-ink">0.0s</span>
        </p>
      </div>

      <div
        ref={copyRef}
        className="absolute bottom-8 left-4 max-w-[34rem] pr-4 sm:bottom-12 sm:left-10 lg:left-14"
      >
        <h1 id="hero-title" className="text-[2rem] leading-[1.04] font-bold tracking-[-0.03em] min-[400px]:text-[2.3rem] sm:text-6xl">
          You can run.
          <br />
          My A* will find you.
        </h1>
        <p className="mt-5 max-w-[30rem] text-lg leading-relaxed text-ink-soft">
          I&apos;m {profile.shortName}. I build search algorithms, ML models and the apps around them.{" "}
          <span className="max-sm:hidden">Move your cursor and try to stay ahead.</span>
          <span className="sm:hidden">Tap anywhere to send the hunter.</span>
        </p>
        <p ref={statusRef} aria-live="polite" className="sr-only" />
        <div className="mt-7 flex flex-wrap gap-3">
          <a
            href="#work"
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-signal px-6 font-semibold text-on-signal transition-transform active:scale-[0.97]"
          >
            See my work
            <ArrowDown size={18} aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={() => {
              document.getElementById("lab")?.scrollIntoView({ behavior: "smooth" });
              window.setTimeout(() => emit("race"), 600);
            }}
            className="inline-flex min-h-12 items-center gap-2 rounded-full border border-ink/25 bg-sheet/80 px-6 font-semibold transition-colors hover:border-ink/50"
          >
            <FlagCheckered size={18} aria-hidden="true" />
            Race the algorithms
          </button>
        </div>
      </div>
    </section>
  );
}
