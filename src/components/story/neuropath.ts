import * as THREE from "three";
import { createBlocks, Formation, type Flight, type Label, type StoryUi } from "./blocks";
import { HN_BITS, HN_H, HN_W } from "./hn";
import raw from "./neuropath.json";
import { clamp, deg, span, type Path } from "./stage";

// NeuroPath, told by its own search. One block for every state each planner opened on the
// 16-machine test network: 973 for Dijkstra, 312 for hand-written A*, 137 for the learned one.

const D = raw.cost.length;
const A = raw.astar.length;
const L = raw.learned.length;
const N = D + A + L;
export const COUNTS = [D, A, L];

const col = (hex: string) => new THREE.Color(hex);
const DEEP = col("#3a62c4");
const MID = col("#6f9bff");
const PALE = col("#d3e0ff");
const TONES = [DEEP, MID, PALE];
const SIGNAL = col("#ff6a3d");
const SLATE = col("#3b4657");

// ------------------------------------------------------------------ the network
type Host = { x: number; z: number; prize?: boolean; at?: number };
/** Turn on the route at which a machine is found (dim before) or taken (orange after). */
const FOUND = [0, 0.16, 0.62];
const nets: { x: number; z: number; w: number; d: number; found: number; hosts: Host[] }[] = [
  { x: -21, z: 10, w: 9, d: 9, found: 0, hosts: [{ x: 0, z: 0, at: 0.04 }] },
  { x: -6, z: -15, w: 9, d: 9, found: 1, hosts: [{ x: 0, z: 0, prize: true, at: 0.34 }] },
  { x: 5, z: 12, w: 22, d: 15, found: 1, hosts: [{ x: -7, z: -3 }, { x: 0, z: -3, at: 0.56 }, { x: 7, z: -3 }, { x: -3.5, z: 4 }, { x: 3.5, z: 4 }] },
  { x: 34, z: 16, w: 22, d: 15, found: 2, hosts: [{ x: -7, z: -3 }, { x: 0, z: -3 }, { x: 7, z: -3 }, { x: -3.5, z: 4 }, { x: 3.5, z: 4 }] },
  { x: 25, z: -13, w: 15, d: 15, found: 2, hosts: [{ x: -3.5, z: -3.5, prize: true, at: 0.88 }, { x: 3.5, z: -3.5 }, { x: -3.5, z: 3.5 }, { x: 3.5, z: 3.5 }] },
];
const WEB = { x: -43, z: 14 };
const LINKS = [[-1, 0], [0, 1], [0, 2], [1, 2], [2, 3], [2, 4]];
/** Where the hunter stands at each of the eight moves. */
const stops = [WEB, 0, 0, 1, 1, 2, 2, 4, 4].map((k) => {
  if (typeof k !== "number") return new THREE.Vector3(k.x, 6, k.z);
  const h = nets[k].hosts.find((q) => q.at !== undefined)!;
  return new THREE.Vector3(nets[k].x + h.x, h.prize ? 11 : 6.2, nets[k].z + h.z);
});

// ------------------------------------------------------------------ the search
const FIELD = 1.6;
const R = raw.radius * FIELD;
const tall = (cost: number) => 0.8 + cost * 0.62;
const TOWERS = [-24, 0, 24];
const TOWER_Z = -66;
const BRICK = 1.7;
const layers = (k: number) => Math.ceil(COUNTS[k] / 25);

/** Scroll, in screens, of each part. */
const AT = {
  net: [0.3, 1.0],
  route: [1.1, 2.1],
  dijkstra: [2.55, 3.55],
  astar: [3.7, 4.35],
  learned: [4.5, 5.0],
  towers: [5.2, 5.65],
} as const;
const SPREAD = { dijkstra: 6, astar: 3, learned: 2.4 };
/** The share of a flight spent clearing the last search away before the next one lands. */
const CLEAR = 0.42;

function build() {
  const forms = Array.from({ length: 7 }, () => new Formation(N));
  const [word, net, taken, dij, ast, lea, end] = forms;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = new THREE.Color();

  // Blocks are dealt to the shapes in a shuffled order so the flights cross.
  const deck = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  // 1. h(n)
  const bits = Uint8Array.from(atob(HN_BITS), (q) => q.charCodeAt(0));
  let k = 0;
  for (let i = 0; i < HN_W * HN_H; i++) {
    if (!((bits[i >> 3] >> (i & 7)) & 1)) continue;
    const x = (i % HN_W) - (HN_W - 1) / 2;
    const y = HN_H - Math.floor(i / HN_W) - 0.5;
    c.copy(DEEP).lerp(MID, clamp(y / HN_H, 0, 1) * 0.9 + 0.1);
    for (const z of [-0.5, 0.5]) word.place(deck[k++], { p: [x, y, z], color: c, delay: rnd() });
  }

  // 2 and 3. the network, then the same network as the route is taken
  k = 0;
  const put = (p: [number, number, number], size: number | [number, number, number], color: THREE.Color, o: { glow?: number; found: number; at?: number; order: number }) => {
    if (k >= N) return;
    const i = deck[k++];
    const known = o.found === 0;
    net.place(i, { p, size, color, glow: known ? o.glow : 0, shade: known ? 1 : 0.34, delay: o.order });
    taken.place(i, { p, size, color: o.at === undefined ? color : SIGNAL, glow: o.at === undefined ? o.glow : 0.75, delay: o.at ?? FOUND[o.found] });
  };
  for (const n of nets) {
    const order = clamp((n.x + 40) / 90, 0, 1) * 0.7;
    for (const h of n.hosts) {
      const rows = h.prize ? 8 : 3;
      for (let y = 0; y < rows; y++)
        for (let q = 0; q < 16; q++) {
          const lamp = y % 2 === 1;
          put([n.x + h.x + (q % 4) - 1.5, y + 0.5, n.z + h.z + Math.floor(q / 4) - 1.5], 0.95, lamp ? (h.prize ? PALE : MID) : h.prize ? MID : DEEP, {
            glow: lamp ? 0.35 : 0,
            found: n.found,
            at: h.at,
            order: order + (y / rows) * 0.3,
          });
        }
    }
    for (let x = 0; x <= n.w; x++)
      for (let z = 0; z <= n.d; z++)
        if (x === 0 || z === 0 || x === n.w || z === n.d)
          put([n.x + x - n.w / 2, 0.15, n.z + z - n.d / 2], [0.9, 0.3, 0.9], SLATE, { found: n.found, order });
  }
  // What is left over is the internet: a round pad on the edge of it all.
  const pad: [number, number][] = [];
  for (let x = -9; x <= 9; x++) for (let z = -9; z <= 9; z++) pad.push([x, z]);
  pad.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  for (const [x, z] of pad) put([WEB.x + x, 0.3, WEB.z + z], [0.9, 0.6, 0.9], PALE, { found: 0, order: 0.05, glow: 0.12 });

  // 4 to 7. the same field searched three times; each search then stacks into a tower
  const field = (f: Formation, i: number, at: number, run: number, delay: number) => {
    const cost = raw.cost[at];
    const h = tall(cost);
    const onPath = raw.path.includes(at);
    c.copy(TONES[run]).lerp(run === 2 ? MID : PALE, run === 2 ? 0.25 * rnd() : (cost / 15) ** 2 * 0.22);
    f.place(i, {
      p: [raw.x[at] * FIELD, h / 2, raw.z[at] * FIELD],
      size: [1.5, h, 1.5],
      color: onPath ? SIGNAL : c,
      glow: onPath ? 0.8 : run === 2 ? 0.25 : 0.05,
      delay,
    });
  };
  const tower = (f: Formation, i: number, q: number, run: number, delay: number) => {
    const y = Math.floor(q / 25);
    f.place(i, {
      p: [TOWERS[run] + ((q % 5) - 2) * BRICK, (y + 0.5) * BRICK, TOWER_Z + (Math.floor((q % 25) / 5) - 2) * BRICK],
      size: BRICK * 0.94,
      color: TONES[run],
      glow: run === 2 ? 0.22 : 0.04,
      delay: delay * (0.3 + 0.7 * (y / layers(run))),
    });
  };
  // Searches that haven't run yet lie flat where their tower will stand.
  const wait = (f: Formation, i: number, q: number, run: number, delay: number) =>
    f.place(i, {
      p: [TOWERS[run] + ((q % 20) - 9.5) * 0.9, 0.1 + 0.2 * Math.floor(q / 400), TOWER_Z + (Math.floor((q % 400) / 20) - 9.5) * 0.9],
      size: [0.8, 0.2, 0.8],
      color: TONES[run],
      shade: 0.3,
      delay,
    });
  for (let i = 0; i < D; i++) {
    field(dij, i, i, 0, i / D);
    for (const f of [ast, lea, end]) tower(f, i, i, 0, CLEAR);
  }
  for (let q = 0; q < A; q++) {
    const i = D + q;
    wait(dij, i, q, 1, rnd() * 0.15);
    field(ast, i, raw.astar[q], 1, CLEAR + ((1 - CLEAR) * q) / A);
    for (const f of [lea, end]) tower(f, i, q, 1, CLEAR);
  }
  for (let q = 0; q < L; q++) {
    const i = D + A + q;
    for (const f of [dij, ast]) wait(f, i, q, 2, rnd() * 0.15);
    field(lea, i, raw.learned[q], 2, CLEAR + ((1 - CLEAR) * q) / L);
    tower(end, i, q, 2, 1);
  }
  return forms;
}

const flights: Flight[] = [
  { at: AT.net, spread: 1.4, arc: 14, tumble: 6, swirl: 6 },
  { at: AT.route, spread: 7, arc: 0, tumble: 0, swirl: 0 },
  { at: AT.dijkstra, spread: SPREAD.dijkstra, arc: 22, tumble: 5, swirl: 5 },
  { at: AT.astar, spread: SPREAD.astar, arc: 24, tumble: 5, swirl: 5 },
  { at: AT.learned, spread: SPREAD.learned, arc: 24, tumble: 5, swirl: 5 },
  { at: AT.towers, spread: 1.2, arc: 16, tumble: 5, swirl: 3 },
];

const path = (narrow: boolean, short: boolean): Path => {
  const cy = narrow ? 0.33 : 0.5;
  const fh = narrow ? 0.5 : 0.74;
  const word = { t: [0, 18, 0] as [number, number, number], az: 0.34, el: 0.12, w: 80, h: 48, cx: short ? 0.72 : narrow ? 0.5 : 0.6, cy: short ? 0.52 : narrow ? 0.36 : 0.43, fw: short ? 0.46 : narrow ? 0.86 : 0.62, fh: 0.62 };
  const net = { t: [-1, 2, 2] as [number, number, number], az: narrow ? 0.62 : 0.3, el: narrow ? 0.86 : 0.72, w: narrow ? 98 : 92, h: 58, cx: short ? 0.74 : narrow ? 0.51 : 0.695, cy, fw: short ? 0.46 : narrow ? 0.94 : 0.56, fh };
  const field = { t: [0, 2, 0] as [number, number, number], az: -0.24, el: 0.66, w: R * 2.05, h: R * 1.55, cx: narrow ? 0.5 : 0.68, cy: narrow ? 0.36 : 0.56, fw: narrow ? 0.94 : 0.56, fh: narrow ? 0.5 : 0.7 };
  return [
    [0, word],
    [0.35, { ...word, az: 0.22 }],
    [1.05, net],
    [2.15, { ...net, az: net.az - 0.22 }],
    [2.65, field],
    [3.6, { ...field, az: 0.1 }],
    [4.3, { ...field, az: 0.2, w: R * 1.8, h: R * 1.4 }],
    [5.05, { ...field, az: 0.06, w: R * 1.62, h: R * 1.25 }],
    [5.65, { t: [0, 33, TOWER_Z], az: narrow ? 0.16 : 0.3, el: 0.1, w: narrow ? 74 : 80, h: 78, cx: narrow ? 0.5 : 0.69, cy: narrow ? 0.34 : 0.5, fw: narrow ? 0.9 : 0.5, fh: narrow ? 0.5 : 0.76 }],
  ];
};

const labels: Label[] = [
  { p: [WEB.x, 3, WEB.z], from: 0.95, to: 2.2 },
  { p: [nets[1].x, 14, nets[1].z], from: 0.95, to: 2.2 },
  { p: [nets[4].x - 3.5, 14, nets[4].z - 3.5], from: 0.95, to: 2.2 },
  ...TOWERS.map((x, k) => ({ p: [x, layers(k) * BRICK + 5, TOWER_Z] as const, from: 5.6, to: 99 })),
];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const about = (at: number) => `${plural(raw.seen[at], "machine", "machines")} found, ${raw.owned[at]} taken, cost ${raw.cost[at]}`;

export type NeuroTell = { count: HTMLElement | null; step: (n: number) => void; run: (n: number) => void };

export function createNeuroPath(section: HTMLElement, stageEl: HTMLElement, canvas: HTMLCanvasElement, ui: StoryUi, tell: NeuroTell) {
  let step = -1;
  let run = -1;
  let shown = -1;
  /** Blocks of a search that have landed after `move` of its flight. */
  const landed = (move: number, spread: number, clear: number, n: number) =>
    Math.round(clamp((((move * (1 + spread) - 1) / spread - clear) / (1 - clear)) * 1.002, 0, 1) * n);

  return createBlocks(section, stageEl, canvas, ui, {
    n: N,
    unit: 0.85,
    sky: 46,
    forms: build(),
    flights,
    flash: "#9dbcff",
    path,
    rest: 6,
    labels,
    beams: LINKS.map(([a, b]) => {
      const p = a < 0 ? WEB : nets[a];
      const q = nets[b];
      return { a: [p.x, p.z] as const, b: [q.x, q.z] as const, from: 0.95, to: 2.25 };
    }),
    touch: 6,
    read: (i, s) => {
      if (s > AT.dijkstra[0] && s < AT.astar[0]) return i < D && i < landed(span(s, AT.dijkstra), SPREAD.dijkstra, 0, D) ? about(i) : null;
      if (s > AT.astar[1] - 0.02 && s < AT.learned[0]) return i >= D && i < D + A ? about(raw.astar[i - D]) : null;
      if (s > AT.learned[1] - 0.02 && s < AT.towers[0]) return i >= D + A ? about(raw.learned[i - D - A]) : null;
      return null;
    },
    update: ({ s, clock, still }, stage) => {
      const goal = stage.orbGoal;
      const bob = still ? 0 : Math.sin(clock * 2.2) * 0.5;
      stage.shared.orbPower.value = 1;
      stage.orbSpeed = 5;
      stage.orbSize = 1.5;
      if (s < 0.55) {
        // It sits in the brackets, where n goes, until the story starts.
        goal.set(-33 + Math.sin(clock * 0.5) * 2, HN_H + 5 + bob, 6);
      } else if (s < 2.4) {
        const t = clamp((s - AT.route[0] + 0.03) / (AT.route[1] - AT.route[0]), 0, 1) * 8;
        const n = Math.min(8, Math.ceil(t));
        goal.copy(stops[n]);
        goal.y += bob;
        if (n !== step) tell.step((step = n));
      } else if (s < AT.towers[0] + 0.1) {
        const k = s < AT.astar[0] + 0.25 ? 0 : s < AT.learned[0] + 0.2 ? 1 : 2;
        const move = span(s, [AT.dijkstra, AT.astar, AT.learned][k]);
        const count = landed(move, [SPREAD.dijkstra, SPREAD.astar, SPREAD.learned][k], k ? CLEAR : 0, COUNTS[k]);
        if (k !== run) tell.run((run = k));
        if (count !== shown && tell.count) tell.count.textContent = String((shown = count));
        // It circles the edge of the search, then goes to the goal once that is found.
        const at = [null, raw.astar, raw.learned][k];
        const last = Math.max(0, count - 1);
        const cost = raw.cost[at ? at[last] : last];
        const reach = count >= COUNTS[k] ? R + 2.5 : Math.hypot(raw.x[at ? at[last] : last], raw.z[at ? at[last] : last]) * FIELD;
        const swing = [180, 120, 75][k] * deg * Math.sin((count / COUNTS[k]) * [26, 16, 11][k]) * (count >= COUNTS[k] ? 0 : 1);
        goal.set(Math.sin(swing) * reach, tall(count >= COUNTS[k] ? 15 : cost) + 3 + bob, -Math.cos(swing) * reach);
      } else {
        goal.set(TOWERS[2], layers(2) * BRICK + 12 + bob * 0.4, TOWER_Z);
        stage.orbSpeed = 3;
      }
    },
  });
}
