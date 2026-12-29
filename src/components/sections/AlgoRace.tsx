"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowsClockwise, FlagCheckered } from "@phosphor-icons/react";
import { ALGOS, makeGrid, neighbors, search, type Algo, type Grid, type SearchResult } from "@/lib/pathfinding";
import { useExperience, useSeekEvent } from "@/components/experience/Experience";
import { Title } from "@/components/Title";
import { Swap } from "@/components/experience/Swap";

const COLS = 23;
const ROWS = 15;

type Colors = { empty: string; wall: string; pen: string; signal: string; ink: string };

function readColors(el: Element): Colors {
  const s = getComputedStyle(el);
  const v = (n: string) => s.getPropertyValue(n).trim();
  return { empty: v("--grid-soft"), wall: v("--wall"), pen: v("--pen"), signal: v("--signal"), ink: v("--ink") };
}

function prepCanvas(canvas: HTMLCanvasElement) {
  const w = canvas.parentElement!.clientWidth;
  const cell = Math.floor(w / COLS);
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cell * COLS * dpr);
  canvas.height = Math.round(cell * ROWS * dpr);
  canvas.style.width = `${cell * COLS}px`;
  canvas.style.height = `${cell * ROWS}px`;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, cell };
}

function drawBoard(
  canvas: HTMLCanvasElement,
  grid: Grid,
  colors: Colors,
  visited: number[],
  upto: number,
  path: number[],
  pathUpto: number,
  pathColor: string,
) {
  const { ctx, cell } = prepCanvas(canvas);
  const box = (i: number, color: string, inset = 1) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect((i % COLS) * cell + inset, Math.floor(i / COLS) * cell + inset, cell - inset * 2, cell - inset * 2, Math.max(2, cell * 0.2));
    ctx.fill();
  };
  for (let i = 0; i < COLS * ROWS; i++) box(i, grid.walls[i] ? colors.wall : colors.empty);
  ctx.globalAlpha = 0.32;
  for (let k = 0; k < Math.min(upto, visited.length); k++) box(visited[k], colors.pen);
  ctx.globalAlpha = 1;
  if (pathUpto > 1) {
    ctx.strokeStyle = pathColor;
    ctx.lineWidth = Math.max(3, cell * 0.32);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    for (let k = 0; k < Math.min(pathUpto, path.length); k++) {
      const x = (path[k] % COLS) * cell + cell / 2;
      const y = Math.floor(path[k] / COLS) * cell + cell / 2;
      if (k === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const dot = (i: number, fill: boolean) => {
    const x = (i % COLS) * cell + cell / 2;
    const y = Math.floor(i / COLS) * cell + cell / 2;
    ctx.beginPath();
    ctx.arc(x, y, cell * 0.32, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = colors.signal;
      ctx.fill();
    } else {
      ctx.strokeStyle = colors.signal;
      ctx.lineWidth = Math.max(2, cell * 0.14);
      ctx.stroke();
    }
  };
  dot(grid.start, true);
  dot(grid.goal, false);
}

type Standing = { algo: Algo; explored: number; steps: number; optimal: boolean };

const PLACES = ["Winner", "2nd", "3rd", "4th"];

function RaceSummary({
  standings,
  optimal,
  label,
}: {
  standings: Standing[];
  optimal: number;
  label: (id: Algo) => string;
}) {
  const winner = standings[0];
  const slowest = standings[standings.length - 1];
  const wrong = standings.filter((s) => !s.optimal);
  return (
    <p aria-live="polite" className="mt-8 max-w-[62ch] text-lg">
      {label(winner.algo)} won, exploring {winner.explored} cells to {label(slowest.algo)}&apos;s {slowest.explored}.{" "}
      {wrong.length > 0
        ? `${wrong.map((s) => label(s.algo)).join(" and ")} found a longer path than the shortest ${optimal} steps. `
        : "Every racer found the shortest path this time. "}
      Exploring less while staying optimal is what a good heuristic buys you, and it&apos;s the idea behind NeuroPath.
    </p>
  );
}

export function AlgoRace() {
  const { unlock, play } = useExperience();
  const [density, setDensity] = useState(0.28);
  const [pick, setPick] = useState("");
  const speed = useRef(1);
  const [seed, setSeed] = useState(20261205);
  const gridRef = useRef<Grid>(makeGrid(COLS, ROWS, 20261205));
  const resultsRef = useRef<Record<Algo, SearchResult> | null>(null);
  const boardsRef = useRef<HTMLDivElement>(null);
  const boardRefs = useRef<Record<Algo, HTMLCanvasElement | null>>({ astar: null, greedy: null, dijkstra: null, dfs: null });
  const youRef = useRef<HTMLCanvasElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const rafRef = useRef(0);
  const [standings, setStandings] = useState<Standing[] | null>(null);
  const [racing, setRacing] = useState(false);
  const [yourPath, setYourPath] = useState<number[]>([]);
  const [verdict, setVerdict] = useState<string>("");
  const yourPathRef = useRef<number[]>([]);
  const drawingRef = useRef(false);

  const colors = useCallback(() => readColors(sectionRef.current ?? document.documentElement), []);

  const optimalSteps = useCallback(() => {
    const r = resultsRef.current?.astar;
    return r ? r.path.length - 1 : 0;
  }, []);

  const drawAllStill = useCallback(
    (showResults: boolean) => {
      const c = colors();
      const g = gridRef.current;
      for (const { id } of ALGOS) {
        const canvas = boardRefs.current[id];
        const r = resultsRef.current?.[id];
        if (!canvas || !r) continue;
        if (showResults) drawBoard(canvas, g, c, r.order, r.order.length, r.path, r.path.length, c.pen);
        else drawBoard(canvas, g, c, [], 0, [], 0, c.pen);
      }
    },
    [colors],
  );

  const drawYou = useCallback(() => {
    const canvas = youRef.current;
    if (!canvas) return;
    const c = colors();
    drawBoard(canvas, gridRef.current, c, [], 0, yourPathRef.current, yourPathRef.current.length, c.signal);
  }, [colors]);

  // New maze whenever the seed changes.
  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    gridRef.current = makeGrid(COLS, ROWS, seed, density);
    const res = {} as Record<Algo, SearchResult>;
    for (const { id } of ALGOS) res[id] = search(gridRef.current, id);
    resultsRef.current = res;
    yourPathRef.current = [gridRef.current.start];
    // Reset the UI for the new maze.
    setYourPath([gridRef.current.start]);
    setVerdict("");
    setPick("");
    setStandings(null);
    setRacing(false);
    drawAllStill(false);
    drawYou();
  }, [seed, density, drawAllStill, drawYou]);

  useEffect(() => {
    const ro = new ResizeObserver(() => {
      drawAllStill(standings !== null);
      drawYou();
    });
    if (youRef.current?.parentElement) ro.observe(youRef.current.parentElement);
    if (boardRefs.current.astar?.parentElement) ro.observe(boardRefs.current.astar.parentElement);
    return () => ro.disconnect();
  }, [drawAllStill, drawYou, standings]);

  const finishStandings = useCallback(() => {
    const res = resultsRef.current!;
    const best = res.astar.path.length;
    const list: Standing[] = ALGOS.map(({ id }) => ({
      algo: id,
      explored: res[id].order.length,
      steps: res[id].path.length - 1,
      optimal: res[id].path.length === best,
    })).sort((a, b) => a.explored - b.explored || a.steps - b.steps);
    setStandings(list);
    setRacing(false);
    unlock("race");
    play("finish");
  }, [unlock, play]);

  const startRace = useCallback(() => {
    if (!resultsRef.current) return;
    cancelAnimationFrame(rafRef.current);
    setStandings(null);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      drawAllStill(true);
      finishStandings();
      return;
    }
    setRacing(true);
    // On a phone the four boards are further down: take the visitor there, or they'd miss the race.
    const boards = boardsRef.current;
    if (boards && boards.getBoundingClientRect().top > window.innerHeight * 0.55) boards.scrollIntoView({ behavior: "smooth", block: "start" });
    const res = resultsRef.current;
    const c = colors();
    const g = gridRef.current;
    const t0 = performance.now();
    const perMs = 0.09 * speed.current; // expansions per millisecond, the same for every algorithm
    const step = (t: number) => {
      const k = Math.floor((t - t0) * perMs);
      let allDone = true;
      for (const { id } of ALGOS) {
        const canvas = boardRefs.current[id];
        const r = res[id];
        if (!canvas) continue;
        const searchDone = k >= r.order.length;
        const pathUpto = searchDone ? Math.min(r.path.length, Math.floor((k - r.order.length) * 0.6) + 1) : 0;
        if (!searchDone || pathUpto < r.path.length) allDone = false;
        drawBoard(canvas, g, c, r.order, k, r.path, pathUpto, c.pen);
      }
      if (allDone) finishStandings();
      else rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
  }, [colors, drawAllStill, finishStandings]);

  useSeekEvent("race", startRace);
  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // ----- your turn -----
  const extendTo = useCallback(
    (cellIdx: number) => {
      const g = gridRef.current;
      const p = yourPathRef.current;
      const head = p[p.length - 1];
      if (head === g.goal) return;
      if (p.length > 1 && cellIdx === p[p.length - 2]) {
        p.pop();
      } else if (neighbors(head, COLS, ROWS).includes(cellIdx) && !g.walls[cellIdx] && !p.includes(cellIdx)) {
        p.push(cellIdx);
      } else return;
      yourPathRef.current = [...p];
      setYourPath(yourPathRef.current);
      drawYou();
      if (cellIdx === g.goal) {
        const mine = yourPathRef.current.length - 1;
        const best = optimalSteps();
        if (mine === best) {
          setVerdict(`${mine} steps. That's optimal, you matched A*.`);
          unlock("optimal");
        } else {
          setVerdict(`${mine} steps. The shortest path is ${best}. Clear and try again?`);
        }
        play("finish");
      }
    },
    [drawYou, optimalSteps, unlock, play],
  );

  const cellFromEvent = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const cell = r.width / COLS;
    const x = Math.floor((e.clientX - r.left) / cell);
    const y = Math.floor((e.clientY - r.top) / cell);
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return -1;
    return y * COLS + x;
  };

  const clearYours = () => {
    yourPathRef.current = [gridRef.current.start];
    setYourPath(yourPathRef.current);
    setVerdict("");
    drawYou();
  };

  const onYouKey = (e: React.KeyboardEvent) => {
    const p = yourPathRef.current;
    const head = p[p.length - 1];
    const map: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: COLS, ArrowUp: -COLS };
    if (e.key in map) {
      e.preventDefault();
      const delta = map[e.key];
      const next = head + delta;
      const sameRow = Math.abs(delta) === 1 ? Math.floor(next / COLS) === Math.floor(head / COLS) : true;
      if (next >= 0 && next < COLS * ROWS && sameRow) extendTo(next);
    } else if (e.key === "Backspace") {
      e.preventDefault();
      if (p.length > 1) extendTo(p[p.length - 2]);
    } else if (e.key === "Escape") {
      clearYours();
    }
  };

  const label = (id: Algo) => ALGOS.find((a) => a.id === id)!.label;

  return (
    <section id="lab" ref={sectionRef} aria-labelledby="lab-title" className="scroll-mt-20 border-y border-grid bg-sheet py-20 sm:py-28">
      <div className="page">
        <Title as="h1" id="lab-title" lines={["Race the algorithms"]} className="font-display text-[1.7rem] leading-[1.1] tracking-[0.01em] uppercase sm:text-5xl" />
        <p className="mt-4 max-w-[52ch] text-lg leading-relaxed text-ink-soft">
          Same maze, four ways to search it. They all expand cells at the same speed, so the one that
          explores the fewest cells finishes first.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={startRace}
            disabled={racing}
            className="glass-signal inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-semibold"
          >
            <FlagCheckered size={18} aria-hidden="true" />
            <Swap on={racing ? "racing" : standings ? "again" : "start"}>{racing ? "Racing" : standings ? "Race again" : "Start the race"}</Swap>
          </button>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="glass inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-semibold"
          >
            <ArrowsClockwise size={18} aria-hidden="true" className="spin-on" style={{ rotate: `${(seed % 1000) * 180}deg` }} />
            New maze
          </button>
          <label className="lab-control glass">Walls
            <select disabled={racing} value={density} onChange={e => setDensity(Number(e.target.value))}>
              <option value="0.12">Sparse</option>
              <option value="0.28">Classic</option>
              <option value="0.36">Dense</option>
            </select>
          </label>
          <label className="lab-control glass">Speed
            <select disabled={racing} defaultValue="1" onChange={e => { speed.current = Number(e.target.value); }}>
              <option value="0.5">½×</option><option value="1">1×</option><option value="3">3×</option>
            </select>
          </label>
          <label className="lab-control glass">Your pick
            <select disabled={racing || !!standings} value={pick} onChange={e => setPick(e.target.value)}>
              <option value="">Predict winner</option>
              {ALGOS.map(a => <option key={a.id} value={a.id}>{a.label}</option>)}
            </select>
          </label>
          {standings && pick && <p className="w-full text-pen-ink" role="status">
            {pick === standings[0].algo ? "Called it!" : "Winner: " + ALGOS.find(a => a.id === standings[0].algo)?.label}
            {" · "}{standings[0].explored} cells explored. Try a new maze to predict again.
          </p>}
        </div>

        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          {/* Your turn */}
          <div>
            <h3 className="text-xl font-bold">Your turn</h3>
            <p className="mt-1 text-ink-soft">
              <span className="pointer-coarse:hidden">Drag from the orange dot to the ring, or click the board and use the arrow keys. Backspace undoes a step.</span>
              <span className="hidden pointer-coarse:inline">Draw with your finger from the orange dot to the ring. Go back over your line to undo it.</span>
            </p>
            <div className="mt-4 w-full">
              <canvas
                ref={youRef}
                tabIndex={0}
                role="application"
                aria-label={`Maze board. Your path has ${Math.max(0, yourPath.length - 1)} steps. Use the arrow keys to draw, Backspace to undo, Escape to clear.`}
                className="block max-w-full touch-none rounded-[10px]"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  drawingRef.current = true;
                  const c = cellFromEvent(e);
                  if (c === gridRef.current.start) clearYours();
                  else if (c >= 0) extendTo(c);
                }}
                onPointerMove={(e) => {
                  if (!drawingRef.current) return;
                  const c = cellFromEvent(e);
                  if (c >= 0) extendTo(c);
                }}
                onPointerCancel={() => (drawingRef.current = false)}
                onPointerUp={() => (drawingRef.current = false)}
                onKeyDown={onYouKey}
              />
            </div>
            <div className="mt-3 flex min-h-11 flex-wrap items-center justify-between gap-3">
              <p aria-live="polite" className="font-semibold">
                {verdict || `Your path: ${Math.max(0, yourPath.length - 1)} steps`}
              </p>
              <button type="button" onClick={clearYours} className="min-h-11 px-2 text-ink-soft underline-offset-4 hover:text-ink hover:underline">
                Clear
              </button>
            </div>
          </div>

          {/* The four racers */}
          <div ref={boardsRef} className="grid scroll-mt-24 grid-cols-2 gap-x-5 gap-y-6">
            {ALGOS.map(({ id, label: name, blurb }) => {
              const place = standings?.findIndex((s) => s.algo === id) ?? -1;
              const s = standings?.find((x) => x.algo === id);
              return (
                <figure key={id}>
                  <figcaption className="mb-2">
                    <span className="font-bold">{name}</span>
                    <span className="block text-sm text-ink-soft">{blurb}</span>
                  </figcaption>
                  <div className="w-full">
                    <canvas
                      ref={(el) => {
                        boardRefs.current[id] = el;
                      }}
                      className="block max-w-full rounded-[8px]"
                      role="img"
                      aria-label={`${name} searching the maze`}
                    />
                  </div>
                  <p className="mt-2 min-h-6 text-sm">
                    {s ? (
                      <>
                        <span className="font-semibold">{PLACES[place]}. </span>
                        {s.explored} cells, {s.steps} steps{s.optimal ? ", shortest" : ", not the shortest"}
                      </>
                    ) : (
                      <span className="text-ink-soft">{racing ? "Searching" : "Waiting at the start"}</span>
                    )}
                  </p>
                </figure>
              );
            })}
          </div>
        </div>

        {standings && (
          <RaceSummary standings={standings} optimal={standings.find((s) => s.optimal)?.steps ?? 0} label={label} />
        )}
      </div>
    </section>
  );
}
