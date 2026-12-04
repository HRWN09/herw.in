"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowsClockwise } from "@phosphor-icons/react";
import { makeGrid, search, type Algo, type Grid } from "@/lib/pathfinding";

type Status =
  | { kind: "searching" }
  | { kind: "found"; explored: number; steps: number; other: number }
  | { kind: "blocked" };

const ALGO_LABEL: Record<Algo, string> = { astar: "A*", dijkstra: "Dijkstra" };

function subscribeReducedMotion(cb: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useReducedMotion() {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

type Controller = { rerun: () => void; newMaze: () => void };

export function PathfinderDemo() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controller = useRef<Controller | null>(null);
  const algoRef = useRef<Algo>("astar");
  const reduced = useReducedMotion();
  const reducedRef = useRef(reduced);
  const [algo, setAlgo] = useState<Algo>("astar");
  const [status, setStatus] = useState<Status>({ kind: "searching" });

  useEffect(() => {
    reducedRef.current = reduced;
  }, [reduced]);

  // All drawing and animation is imperative and lives outside React state,
  // so the animation never re-renders the component tree.
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;

    let grid: Grid | null = null;
    let cell = 20;
    let offX = 0;
    let offY = 0;
    let raf = 0;
    let visible = false;
    let pending = true;
    let seed = Math.floor(Math.random() * 2 ** 31);

    const readColors = () => {
      const s = getComputedStyle(canvas);
      const v = (name: string) => s.getPropertyValue(name).trim();
      return {
        empty: v("--cell-empty"),
        wall: v("--cell-wall"),
        visited: v("--cell-visited"),
        path: v("--cell-path"),
        node: v("--cell-node"),
      };
    };
    let colors = readColors();

    const xy = (i: number) => {
      const g = grid!;
      return [offX + (i % g.cols) * cell, offY + Math.floor(i / g.cols) * cell] as const;
    };

    const square = (i: number, color: string) => {
      const [x, y] = xy(i);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, cell - 2, cell - 2, Math.max(2, cell * 0.18));
      ctx.fill();
    };

    const drawBase = () => {
      const g = grid!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = 0; i < g.cols * g.rows; i++) square(i, g.walls[i] ? colors.wall : colors.empty);
    };

    const drawEndpoints = () => {
      const g = grid!;
      const r = cell * 0.32;
      const [sx, sy] = xy(g.start);
      ctx.fillStyle = colors.node;
      ctx.beginPath();
      ctx.arc(sx + cell / 2, sy + cell / 2, r, 0, Math.PI * 2);
      ctx.fill();
      const [tx, ty] = xy(g.goal);
      ctx.strokeStyle = colors.path;
      ctx.lineWidth = Math.max(2, cell * 0.12);
      ctx.beginPath();
      ctx.arc(tx + cell / 2, ty + cell / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    };

    const drawPath = (path: number[], upto: number) => {
      if (upto < 2) return;
      ctx.strokeStyle = colors.path;
      ctx.lineWidth = Math.max(3, cell * 0.3);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      for (let k = 0; k < upto; k++) {
        const [x, y] = xy(path[k]);
        if (k === 0) ctx.moveTo(x + cell / 2, y + cell / 2);
        else ctx.lineTo(x + cell / 2, y + cell / 2);
      }
      ctx.stroke();
    };

    let lastW = 0;
    let lastH = 0;
    const layout = () => {
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w === 0 || h === 0) return;
      lastW = w;
      lastH = h;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cell = w < 480 ? 16 : 20;
      const cols = Math.max(9, Math.floor(w / cell));
      const rows = Math.max(7, Math.floor(h / cell));
      offX = Math.floor((w - cols * cell) / 2);
      offY = Math.floor((h - rows * cell) / 2);
      if (!grid || grid.cols !== cols || grid.rows !== rows) grid = makeGrid(cols, rows, seed);
    };

    const play = (animate: boolean) => {
      cancelAnimationFrame(raf);
      if (!grid) return;
      const g = grid;
      const current = algoRef.current;
      const result = search(g, current);
      const other = search(g, current === "astar" ? "dijkstra" : "astar");

      drawBase();
      drawEndpoints();

      const finish = () => {
        drawPath(result.path, result.path.length);
        drawEndpoints();
        if (result.path.length === 0) {
          setStatus({ kind: "blocked" });
        } else {
          setStatus({
            kind: "found",
            explored: result.order.length,
            steps: result.path.length - 1,
            other: other.order.length,
          });
        }
      };

      if (!animate) {
        for (const i of result.order) if (i !== g.start && i !== g.goal) square(i, colors.visited);
        finish();
        return;
      }

      setStatus({ kind: "searching" });
      const total = result.order.length;
      const duration = Math.min(2000, Math.max(700, total * 6));
      const t0 = performance.now();
      let k = 0;

      const searchTick = (t: number) => {
        const target = Math.min(total, Math.ceil(((t - t0) / duration) * total));
        while (k < target) {
          const i = result.order[k++];
          if (i !== g.start && i !== g.goal) square(i, colors.visited);
        }
        drawEndpoints();
        if (k < total) {
          raf = requestAnimationFrame(searchTick);
          return;
        }
        const p0 = performance.now();
        const pathTick = (t2: number) => {
          const frac = Math.min(1, (t2 - p0) / 500);
          drawPath(result.path, Math.ceil(frac * result.path.length));
          drawEndpoints();
          if (frac < 1) raf = requestAnimationFrame(pathTick);
          else finish();
        };
        raf = requestAnimationFrame(pathTick);
      };
      raf = requestAnimationFrame(searchTick);
    };

    const run = () => {
      if (!grid) return;
      if (reducedRef.current) {
        play(false);
      } else if (visible) {
        pending = false;
        play(true);
      } else {
        // Draw the finished state now; animate once it scrolls into view.
        pending = true;
        play(false);
      }
    };

    controller.current = {
      rerun: run,
      newMaze: () => {
        seed = Math.floor(Math.random() * 2 ** 31);
        grid = null;
        layout();
        run();
      },
    };

    const onClick = (e: MouseEvent) => {
      if (!grid) return;
      const rect = canvas.getBoundingClientRect();
      const col = Math.floor((e.clientX - rect.left - offX) / cell);
      const row = Math.floor((e.clientY - rect.top - offY) / cell);
      if (col < 0 || row < 0 || col >= grid.cols || row >= grid.rows) return;
      const i = row * grid.cols + col;
      if (grid.walls[i] || i === grid.start) return;
      grid.goal = i;
      run();
    };
    canvas.addEventListener("click", onClick);

    const ro = new ResizeObserver(() => {
      if (wrap.clientWidth === lastW && wrap.clientHeight === lastH) return;
      const before = grid;
      layout(); // resizing the canvas clears it, so always redraw
      if (grid !== before) run();
      else play(false);
    });
    ro.observe(wrap);

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && pending && !reducedRef.current) {
          pending = false;
          play(true);
        }
      },
      { threshold: 0.35 },
    );
    io.observe(wrap);

    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => {
      colors = readColors();
      play(false);
    };
    scheme.addEventListener("change", onScheme);

    layout();
    run();

    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener("click", onClick);
      ro.disconnect();
      io.disconnect();
      scheme.removeEventListener("change", onScheme);
      controller.current = null;
    };
  }, []);

  const choose = (next: Algo) => {
    if (next === algoRef.current) return;
    algoRef.current = next;
    setAlgo(next);
    controller.current?.rerun();
  };

  const otherLabel = ALGO_LABEL[algo === "astar" ? "dijkstra" : "astar"];

  return (
    <figure className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <figcaption className="text-sm font-medium">Pathfinding, live</figcaption>
        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Search algorithm"
            className="flex rounded-full border border-line p-0.5"
          >
            {(["astar", "dijkstra"] as const).map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={algo === a}
                onClick={() => choose(a)}
                className={`min-h-9 rounded-full px-3.5 text-sm transition-colors ${
                  algo === a ? "bg-fg text-bg" : "text-muted hover:text-fg"
                }`}
              >
                {ALGO_LABEL[a]}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => controller.current?.newMaze()}
            aria-label="New maze"
            title="New maze"
            className="grid size-9 place-items-center rounded-full border border-line text-muted transition-colors hover:text-fg active:scale-[0.96]"
          >
            <ArrowsClockwise size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* The canvas is absolutely positioned so its pixel size never feeds back into layout. */}
      <div className="relative aspect-[4/3] w-full sm:aspect-[16/11]">
        <div ref={wrapRef} className="absolute inset-3">
        <canvas
          ref={canvasRef}
          className="absolute inset-0 block cursor-crosshair"
          role="img"
          aria-label={`A grid maze searched with ${ALGO_LABEL[algo]}. The dot is the start and the ring is the goal.`}
        />
        </div>
      </div>

      <div className="space-y-1 border-t border-line px-4 py-3">
        <p aria-live="polite" className="min-h-5 font-mono text-[13px] text-fg">
          {status.kind === "searching" && "Searching"}
          {status.kind === "blocked" && "That cell is walled in. Pick another."}
          {status.kind === "found" &&
            `${ALGO_LABEL[algo]}: ${status.explored} cells explored, ${status.steps}-step path. ${otherLabel}: ${status.other} cells.`}
        </p>
        <p className="text-[13px] text-muted">Click the grid to move the goal</p>
      </div>
    </figure>
  );
}
