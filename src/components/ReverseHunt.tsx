"use client";

import { useEffect, useRef, useState } from "react";
import { advance, cols, initial, limit, route, rows, walls } from "@/lib/reverse";
import { useExperience } from "./experience/Experience";
import { Swap } from "./experience/Swap";
import { Prize } from "./Prize";
import { Title } from "@/components/Title";

const dirs: Record<string, number> = { ArrowUp: -cols, ArrowDown: cols, ArrowLeft: -1, ArrowRight: 1 };
const map = Array.from(walls, (wall, i) => wall ? (
  <rect key={i} x={i % cols * 32 + 2} y={Math.floor(i / cols) * 32 + 2}
    width="28" height="28" rx="5" fill="#374458" stroke="#5d7391" />
) : (
  <circle key={i} cx={i % cols * 32 + 16} cy={Math.floor(i / cols) * 32 + 16} r="1.6" fill="#425373" />
));
const at = (i: number) => "translate(" + (i % cols * 32 + 16) + "px," + (Math.floor(i / cols) * 32 + 16) + "px)";

export function ReverseHunt() {
  const { play } = useExperience();
  const [game, setGame] = useState(initial);
  const [best, setBest] = useState(0);
  const board = useRef<HTMLDivElement>(null);
  const won = game.player === game.runner;
  const done = won || game.steps === limit;
  const score = won ? (limit + 1 - game.steps) * 100 : 0;
  useEffect(() => {
    try {
      const saved = Number(localStorage.getItem("seek:reverse:v1"));
      if (Number.isInteger(saved) && saved > 0 && saved <= limit * 100) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setBest(saved);
      }
    } catch { /* Session only. */ }
  }, []);
  useEffect(() => {
    if (!game.route.length || done) return;
    const timer = window.setTimeout(() => setGame(advance), 170);
    return () => window.clearTimeout(timer);
  }, [game, done]);
  useEffect(() => {
    if (!score) return;
    play("finish");
  }, [score, play]);
  useEffect(() => {
    if (score > best) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setBest(score);
      try { localStorage.setItem("seek:reverse:v1", String(score)); } catch { /* Session only. */ }
    }
  }, [score, best]);

  return (
    <section id="reverse" className="scroll-mt-20 border-b border-grid bg-sheet" aria-labelledby="reverse-title">
      <div className="page py-16 sm:py-24">
        <div className="grid items-center gap-10 lg:grid-cols-2">
          <div>
            <Title id="reverse-title" lines={["Reverse hunt"]} className="font-display text-3xl uppercase sm:text-5xl" />
            <p className="mt-5 max-w-md text-lg leading-relaxed text-ink-soft">
              You’re the <strong className="text-[#ff946c]">orange dot</strong>. Catch the <strong className="text-cyan-300">cyan diamond</strong> in {limit} steps. It dodges every second move.
            </p>
            <p id="hunt-help" className="mt-4 max-w-md text-ink-soft">
              Tap an open tile to run there<span className="pointer-coarse:hidden">, or focus the maze and use the arrow keys</span>. Tap again to change course. Earn 100 points for a catch and 100 more per unused step.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-5">
              <button type="button" className="glass-signal min-h-12 rounded-full px-6 font-semibold"
                onClick={() => { setGame(initial); board.current?.focus({ preventScroll: true }); }}>
                <Swap on={done ? "again" : game.steps || game.route.length ? "reset" : "start"}>{done ? "Play again" : game.steps || game.route.length ? "Reset hunt" : "Start hunt"}</Swap>
              </button>
              <p className="tabular-nums text-ink-soft">Best {best} pts</p>
            </div>
          </div>
          <div>
            <div ref={board} tabIndex={0} role="application" aria-label="Reverse Hunt maze" aria-describedby="hunt-help"
              className="touch-manipulation overflow-hidden rounded-2xl border border-grid bg-[#080e1b] outline-offset-4"
              onKeyDown={e => {
                const d = dirs[e.key];
                if (!d || done) return;
                e.preventDefault();
                setGame(s => {
                  const next = s.player + d;
                  if (walls[next] !== 0 || (Math.abs(d) === 1 && Math.floor(next / cols) !== Math.floor(s.player / cols))) return s;
                  return advance({ ...s, route: [next] });
                });
              }}>
              <svg viewBox="0 0 416 288" className="block w-full cursor-crosshair" aria-hidden="true"
                onClick={e => {
                  if (done) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const i = Math.floor((e.clientY - r.top) / r.height * rows) * cols + Math.floor((e.clientX - r.left) / r.width * cols);
                  if (walls[i] === 0) setGame(s => ({ ...s, route: route(s.player, i) }));
                }}>
                {map}
                {game.route.map(i => <circle key={i} style={{ transform: at(i) }} r="3.5" fill="#ff946c" />)}
                <g className="motion-safe:transition-transform motion-safe:duration-150" style={{ transform: at(game.runner) }}>
                  <circle r="15" fill="#33f1ff" opacity=".16" />
                  <path d="M0 -10L10 0 0 10 -10 0Z" fill="#64efff" stroke="#dfffff" strokeWidth="2"/>
                </g>
                <g className="motion-safe:transition-transform motion-safe:duration-150" style={{ transform: at(game.player) }}>
                  <circle r="16" fill="#ff713f" opacity=".22"/>
                  <circle r="9" fill="#ff783f" stroke="#ffe0a8" strokeWidth="2"/>
                </g>
              </svg>
            </div>
            <div className="mt-4 flex flex-wrap justify-between gap-2 text-sm tabular-nums">
              <span role="status">{won ? "Caught! +" + score + " pts" : done ? "It escaped. Try cutting across the middle." : "Steps left: " + (limit - game.steps)}</span>
              <span className="text-ink-soft">You {game.player % cols + 1},{Math.floor(game.player / cols) + 1} · AI {game.runner % cols + 1},{Math.floor(game.runner / cols) + 1}</span>
            </div>
          </div>
        </div>
        <Prize score={best} />
      </div>
    </section>
  );
}
