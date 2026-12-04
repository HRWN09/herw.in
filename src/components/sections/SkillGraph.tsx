"use client";

import { useEffect, useRef } from "react";
import { skillGraph } from "@/content/site";

type Node = {
  id: string;
  kind: "project" | "skill";
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fixed: boolean;
  labelW: number;
};

// Rough label width at the canvas font sizes used below (13px bold / 12px medium).
const labelWidth = (text: string, kind: Node["kind"]) => text.length * (kind === "project" ? 7.6 : 6.6);

function buildGraph(w: number, h: number) {
  const nodes = new Map<string, Node>();
  const edges: [string, string][] = [];
  skillGraph.projects.forEach((p, i) => {
    const angle = (i / skillGraph.projects.length) * Math.PI * 2;
    nodes.set(p.id, {
      id: p.id,
      kind: "project",
      x: w / 2 + Math.cos(angle) * w * 0.22,
      y: h / 2 + Math.sin(angle) * h * 0.22,
      vx: 0,
      vy: 0,
      r: 30,
      fixed: false,
      labelW: labelWidth(p.id, "project"),
    });
  });
  skillGraph.projects.forEach((p) => {
    p.skills.forEach((s, j) => {
      if (!nodes.has(s)) {
        const base = nodes.get(p.id)!;
        nodes.set(s, {
          id: s,
          kind: "skill",
          x: base.x + Math.cos(j * 1.7) * 60,
          y: base.y + Math.sin(j * 1.7) * 60,
          vx: 0,
          vy: 0,
          r: 7,
          fixed: false,
          labelW: labelWidth(s, "skill"),
        });
      }
      edges.push([p.id, s]);
    });
  });
  return { nodes: [...nodes.values()], edges };
}

export function SkillGraph() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;

    let w = 0;
    let h = 0;
    let graph = buildGraph(600, 450);
    let byId = new Map(graph.nodes.map((n) => [n.id, n]));
    let hover: Node | null = null;
    let drag: Node | null = null;
    let raf = 0;
    let energy = Infinity;
    let running = false;
    const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const colors = () => {
      const s = getComputedStyle(wrap);
      const v = (n: string) => s.getPropertyValue(n).trim();
      return { ink: v("--ink"), soft: v("--ink-soft"), pen: v("--pen"), grid: v("--grid"), sheet: v("--sheet"), signal: v("--signal") };
    };
    let c = colors();
    const family = getComputedStyle(document.body).fontFamily;

    function resize() {
      w = wrap!.clientWidth;
      h = wrap!.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas!.width = Math.round(w * dpr);
      canvas!.height = Math.round(h * dpr);
      canvas!.style.width = `${w}px`;
      canvas!.style.height = `${h}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!graph.nodes.some((n) => n.x > 0 && n.x < w)) {
        graph = buildGraph(w, h);
        byId = new Map(graph.nodes.map((n) => [n.id, n]));
      }
      // Smaller hubs on phones so the graph isn't crowded.
      for (const n of graph.nodes) if (n.kind === "project") n.r = w < 520 ? 18 : 30;
      energy = Infinity;
    }

    function step() {
      const nodes = graph.nodes;
      const small = w < 520;
      const spring = small ? 62 : 86;
      for (let i = 0; i < nodes.length; i++) {
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          let dx = b.x - a.x;
          let dy = b.y - a.y;
          let d2 = dx * dx + dy * dy;
          if (d2 < 1) {
            dx = Math.random() - 0.5;
            dy = Math.random() - 0.5;
            d2 = 1;
          }
          const f = (small ? 1300 : 2400) / d2;
          const d = Math.sqrt(d2);
          a.vx -= (dx / d) * f;
          a.vy -= (dy / d) * f;
          b.vx += (dx / d) * f;
          b.vy += (dy / d) * f;
        }
      }
      for (const [s, t] of graph.edges) {
        const a = byId.get(s)!;
        const b = byId.get(t)!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.max(1, Math.hypot(dx, dy));
        const f = (d - spring) * 0.012;
        a.vx += (dx / d) * f;
        a.vy += (dy / d) * f;
        b.vx -= (dx / d) * f;
        b.vy -= (dy / d) * f;
      }
      energy = 0;
      for (const n of nodes) {
        n.vx += (w / 2 - n.x) * 0.0016;
        n.vy += (h / 2 - n.y) * 0.0022;
        if (n === drag) {
          n.vx = 0;
          n.vy = 0;
          continue;
        }
        n.vx *= 0.82;
        n.vy *= 0.82;
        // Keep room for the label under each node, so nothing gets clipped at the edges.
        const half = n.labelW / 2 + 6;
        const mx = Math.max(n.r + 4, half);
        n.x = Math.min(w - mx, Math.max(mx, n.x + n.vx));
        n.y = Math.min(h - n.r - 26, Math.max(n.r + 6, n.y + n.vy));
        energy += n.vx * n.vx + n.vy * n.vy;
      }
    }

    function linked(a: Node, b: Node) {
      return graph.edges.some(([s, t]) => (s === a.id && t === b.id) || (s === b.id && t === a.id));
    }

    function draw() {
      ctx!.clearRect(0, 0, w, h);
      const focus = drag ?? hover;
      const isLit = (n: Node) => !focus || n === focus || linked(n, focus);
      ctx!.lineWidth = 1.5;
      for (const [s, t] of graph.edges) {
        const a = byId.get(s)!;
        const b = byId.get(t)!;
        const lit = focus && (a === focus || b === focus);
        ctx!.strokeStyle = lit ? c.pen : c.grid;
        ctx!.globalAlpha = focus && !lit ? 0.35 : 1;
        ctx!.beginPath();
        ctx!.moveTo(a.x, a.y);
        ctx!.lineTo(b.x, b.y);
        ctx!.stroke();
      }
      for (const n of graph.nodes) {
        ctx!.globalAlpha = isLit(n) ? 1 : 0.3;
        ctx!.beginPath();
        ctx!.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        if (n.kind === "project") {
          ctx!.fillStyle = n === focus ? c.signal : c.pen;
          ctx!.fill();
        } else {
          ctx!.fillStyle = c.sheet;
          ctx!.fill();
          ctx!.strokeStyle = n === focus ? c.signal : c.ink;
          ctx!.lineWidth = 2;
          ctx!.stroke();
        }
        ctx!.fillStyle = c.ink;
        ctx!.textAlign = "center";
        if (n.kind === "project") {
          ctx!.font = `700 13px ${family}`;
          ctx!.fillText(n.id, n.x, n.y + n.r + 16);
        } else {
          ctx!.font = `500 12px ${family}`;
          ctx!.fillStyle = c.soft;
          ctx!.fillText(n.id, n.x, n.y + n.r + 14);
        }
      }
      ctx!.globalAlpha = 1;
    }

    function loop() {
      step();
      draw();
      if (drag || energy > 0.02) raf = requestAnimationFrame(loop);
      else running = false;
    }
    function wake() {
      if (reduce()) {
        for (let k = 0; k < 40; k++) step();
        draw();
        return;
      }
      if (!running) {
        running = true;
        raf = requestAnimationFrame(loop);
      }
    }

    const pick = (x: number, y: number) =>
      graph.nodes.find((n) => Math.hypot(n.x - x, n.y - y) < Math.max(n.r + 6, 16)) ?? null;
    const pos = (e: PointerEvent) => {
      const r = canvas!.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const onDown = (e: PointerEvent) => {
      const p = pos(e);
      const n = pick(p.x, p.y);
      if (!n) return;
      drag = n;
      canvas!.setPointerCapture(e.pointerId);
      canvas!.style.cursor = "grabbing";
      wake();
    };
    const onMove = (e: PointerEvent) => {
      const p = pos(e);
      if (drag) {
        drag.x = p.x;
        drag.y = p.y;
        wake();
        return;
      }
      const n = pick(p.x, p.y);
      if (n !== hover) {
        hover = n;
        canvas!.style.cursor = n ? "grab" : "default";
        draw();
      }
    };
    const onUp = () => {
      drag = null;
      canvas!.style.cursor = hover ? "grab" : "default";
      wake();
    };
    const onLeave = () => {
      if (!drag) {
        hover = null;
        draw();
      }
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerleave", onLeave);

    const ro = new ResizeObserver(() => {
      resize();
      if (reduce()) {
        for (let k = 0; k < 400; k++) step();
        draw();
      } else wake();
    });
    ro.observe(wrap);

    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => {
      c = colors();
      draw();
    };
    scheme.addEventListener("change", onScheme);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      scheme.removeEventListener("change", onScheme);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={wrapRef} className="relative aspect-[4/5] w-full touch-none rounded-[14px] border border-grid bg-sheet sm:aspect-[4/3]">
      <canvas
        ref={canvasRef}
        className="absolute inset-0"
        role="img"
        aria-label="A graph linking each project to the skills it used. Drag the nodes to rearrange it."
      />
      <ul className="sr-only">
        {skillGraph.projects.map((p) => (
          <li key={p.id}>
            {p.id}: {p.skills.join(", ")}
          </li>
        ))}
      </ul>
    </div>
  );
}
