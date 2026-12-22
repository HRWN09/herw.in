import * as THREE from "three";
import { search } from "@/lib/pathfinding";
import { blockFrag, floorFrag, floorVert } from "@/components/story/shaders";
import { clamp, createStage, smooth, type Shot } from "@/components/story/stage";
import { TALL, toGlyphs, wrap, type Glyph } from "./letters";

// The visitor's message is the maze. Every letter they type drops onto the floor as
// blocks, and the hunter searches for a way through the letters to the envelope.
// Sending packs the letters into the envelope, which waits for an app to post it.

const SAMPLE = "SAY HI";
const THANKS = "THANK YOU";
const SHOWN = 130; // letters on the floor; longer messages show their end
const MARGIN = 3;
const LINE = TALL + 3;
const MAX = 5200;

/** Steady noise for a floor cell, so the same cell always gets the same stone. */
const noise = (x: number, z: number) => {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

const ENVELOPE = ["###########", "##.......##", "#.#.....#.#", "#..#...#..#", "#...#.#...#", "#....#....#", "#.........#", "###########"];
const EW = 11;
const EH = ENVELOPE.length;

type Letter = { g: Glyph; x: number; z: number; tx: number; tz: number; born: number; dying: number; ghost: number; ghostTo: number; seed: number };
type Stone = { x: number; z: number; s: number; on: boolean };
type Route = { cols: number; rows: number; path: number[]; tex: THREE.DataTexture };

export type Phase = "write" | "run" | "pack" | "ready" | "post" | "thanks";

const vert = /* glsl */ `
in vec3 aPos, aSize, aCol;
in vec2 aLit;                 // glow, belongs to the envelope
uniform vec4 env;             // place, scale
uniform float envTurn, envTilt, mirror;
out vec3 vPos, vNormal2, vColor;
out vec2 vFace;
out vec4 vMisc;
void main() {
  vec3 q = aPos + position * aSize, n = normal;
  if (aLit.y > .5) {
    if (mirror < 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } // it leans, so it casts no reflection
    float ct = cos(envTilt), st = sin(envTilt);
    mat3 lean = mat3(1., 0., 0., 0., ct, st, 0., -st, ct);
    q = lean * q;
    n = lean * n;
    float c = cos(envTurn), s = sin(envTurn);
    mat3 r = mat3(c, 0., -s, 0., 1., 0., s, 0., c);
    q = r * q * env.w + env.xyz;
    n = r * n;
  }
  q.y *= mirror;
  n.y *= mirror;
  vPos = q;
  vNormal2 = n;
  vColor = aCol;
  vec3 a = abs(normal);
  vFace = a.x > .5 ? position.zy : a.y > .5 ? position.xz : position.xy;
  vMisc = vec4(aLit.x, 0., 1., position.y + .5);
  gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
}`;

const trailVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
/** The search, drawn on the floor: a blue wave over every cell it opens, then the way through. */
const trailFrag = /* glsl */ `
uniform sampler2D map;
uniform vec2 grid;
uniform float wave, walked, fade;
varying vec2 vUv;
void main() {
  vec2 cell = vUv * grid;
  vec4 t = texture2D(map, (floor(cell) + .5) / grid);
  vec2 f = abs(fract(cell) - .5);
  float d = max(f.x, f.y), w = fwidth(cell.y);
  float tile = 1. - smoothstep(.36 - w, .36 + w, d);
  float dotted = 1. - smoothstep(.15 - w, .15 + w, d);
  vec3 c = vec3(0.);
  float age = wave - t.r;
  if (t.r >= 0. && age > 0.) c += vec3(.16, .30, .75) * tile * (.16 + 1.5 * exp(-age * 9.));
  if (t.g >= 0. && wave > 1.) {
    float done = step(t.g, walked);
    c += vec3(1., .33, .12) * mix(dotted * .55, tile * 1.15, done);
  }
  gl_FragColor = vec4(c * fade, 0.);
}`;

export type MazeUi = {
  /** The part of the stage the letters may use, in stage pixels. */
  room: () => { x: number; y: number; w: number; h: number };
  onPhase: (p: Phase) => void;
  play: (s: "tick") => void;
};

export function createMaze(section: HTMLElement, stageEl: HTMLElement, canvas: HTMLCanvasElement, ui: MazeUi, first: string) {
  // ---------------------------------------------------------------- state
  let phase: Phase = "write";
  let since = 0; // seconds in this phase
  let time = 0;
  let text = first;
  let letters: Letter[] = [];
  const leaving: Letter[] = [];
  const stones = new Map<string, Stone>();
  let route: Route | null = null;
  let grid = { cols: 1, rows: 1, ox: 0, oz: 0, walls: new Uint8Array(1), start: 0, goal: 0 };
  let toMail = true;
  let wave = 0;
  let walked = 0;
  let pause = 0;
  let tall = false;
  let calm = false; // reduced motion
  const hunter = { x: 0, z: 0 };
  const mail = { x: 20, z: 0 }; // where the envelope stands
  const env = new THREE.Vector4(20, 0, 0, 1);
  const envGoal = new THREE.Vector4(20, 0, 0, 1);
  let turn = 0;
  let hop = 0;

  const shot: Shot = { t: [0, 0, 0], az: 0, el: 1.02, w: 60, h: 30, cx: 0.5, cy: 0.5, fw: 0.9, fh: 0.6 };
  const want = { x: 0, z: 0, w: 60, h: 30 };
  const lean = Math.sin(shot.el);

  // ---------------------------------------------------------------- laying out the message
  function frameRoom() {
    const r = ui.room();
    const w = Math.max(1, stageEl.clientWidth);
    const h = Math.max(1, stageEl.clientHeight);
    shot.cx = (r.x + r.w / 2) / w;
    shot.cy = (r.y + r.h / 2) / h;
    shot.fw = r.w / w;
    shot.fh = r.h / h;
    return r;
  }

  function setText(next: string, settle = false) {
    text = next;
    const r = frameRoom();
    tall = r.w / r.h < 1.25;
    const ghost = !next.trim();
    let gs = toGlyphs(ghost ? SAMPLE : next.trimEnd());
    if (gs.length > SHOWN) gs = gs.slice(-SHOWN);

    // Pick the line length that makes the letters largest.
    let best = wrap(gs, 200);
    let size = 0;
    for (let max = 17; max <= 170; max += 3) {
      const t = wrap(gs, max);
      const w = t.wide + MARGIN * 2 + (tall ? 0 : EW + 5) + t.lines * 3;
      const h = (t.lines * LINE + MARGIN) * lean + (tall ? EH + 5 : 2);
      const s = Math.min(r.w / Math.max(w, 34), r.h / Math.max(h, 17)) * (t.cut ? 0.6 : 1);
      if (s > size + 0.001) [best, size] = [t, s];
    }
    const cols = best.wide + MARGIN * 2;
    const rows = best.lines * LINE + MARGIN;
    const ox = -Math.floor(cols / 2);
    const oz = -Math.floor(rows / 2);

    // Keep the letters that are still there, so they slide instead of dropping again.
    let a = 0;
    while (a < gs.length && a < letters.length && letters[a].g.key === gs[a].key) a++;
    let b = 0;
    while (b < gs.length - a && b < letters.length - a && letters[letters.length - 1 - b].g.key === gs[gs.length - 1 - b].key) b++;
    const kept = [...letters.slice(0, a), ...Array<null>(gs.length - a - b).fill(null), ...letters.slice(letters.length - b)];
    if (settle) leaving.length = 0;
    else for (const l of letters.slice(a, letters.length - b)) if (l.g.cells.length) leaving.push({ ...l, dying: time });
    const gap = Math.min(0.045, 1.1 / Math.max(1, gs.length - a - b)); // a pasted page lands as fast as a word
    letters = gs.map((g, i) => {
      const tx = ox + MARGIN + best.at[i][0];
      const tz = oz + MARGIN + best.at[i][1] * LINE;
      const l = kept[i];
      if (l) return Object.assign(l, { tx, tz, ghostTo: ghost ? 1 : 0 }, settle && { x: tx, z: tz });
      return { g, x: tx, z: tz, tx, tz, born: settle ? time - 9 : time + (i - a) * gap, dying: 0, ghost: ghost ? 1 : 0, ghostTo: ghost ? 1 : 0, seed: noise(i, 7) };
    });

    // The maze: letters are walls, and low stones close some of the gaps between them.
    const wall = new Uint8Array(cols * rows);
    const near = new Uint8Array(cols * rows);
    gs.forEach((g, i) => {
      for (const [x, y] of g.cells) {
        const c = MARGIN + best.at[i][0] + x;
        const q = MARGIN + best.at[i][1] * LINE + y;
        wall[q * cols + c] = 1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near[(q + dy) * cols + c + dx] = 1;
      }
    });
    const start = cols; // left end of the second row
    const goal = tall ? (rows - 2) * cols + (cols >> 1) : (rows - 2) * cols + cols - 1;
    let laid: number[] = [];
    let walls = wall;
    for (const closed of [0.72, 0.4, 0, -1]) {
      laid = [];
      walls = wall.slice();
      const put = (i: number) => {
        if (walls[i] || i === start || i === goal) return;
        walls[i] = 1;
        laid.push(i);
      };
      for (let q = 0; q < rows; q++)
        for (let c = 0; c < cols; c++) {
          const i = q * cols + c;
          const clear = Math.abs(c - (start % cols)) + Math.abs(q - 1) > 3 && Math.abs(c - (goal % cols)) + Math.abs(q - rows + 2) > 3;
          if (!near[i] && clear && noise(c + ox, q + oz) < 0.2) put(i);
        }
      if (closed >= 0) {
        for (let k = 0; k < best.lines; k++) {
          const q = MARGIN + k * LINE + 3;
          const on = gs.map((g, i) => ({ g, i })).filter(({ g, i }) => g.cells.length && best.at[i][1] === k);
          const from = on.length ? MARGIN + best.at[on[0].i][0] : cols;
          const last = on.at(-1);
          const to = last ? MARGIN + best.at[last.i][0] + last.g.w : 0;
          for (let c = 0; c < from; c++) put(q * cols + c);
          for (let c = to; c < cols; c++) put(q * cols + c);
          for (const { g, i } of on) {
            const c = MARGIN + best.at[i][0] + g.w;
            if (c < to && gs[i + 1]?.key !== " " && noise(i, k + 3) < closed) put(q * cols + c);
          }
        }
      }
      if (search({ cols, rows, walls, start, goal }, "astar").path.length) break;
    }
    for (const s of stones.values()) s.on = false;
    for (const i of laid) {
      const x = ox + (i % cols);
      const z = oz + Math.floor(i / cols);
      const key = `${x},${z}`;
      const s = stones.get(key);
      if (s) s.on = true;
      else stones.set(key, { x, z, s: settle ? 1 : 0, on: true });
    }

    grid = { cols, rows, ox, oz, walls, start, goal };
    mail.x = tall ? 0 : ox + cols + EW / 2 + 1.5;
    mail.z = tall ? oz + rows + 7.5 : oz + rows - 1;
    // The camera frames the maze and the envelope together.
    want.x = tall ? 0 : EW / 2 + 1;
    want.z = tall ? 3.5 : 0.4;
    want.w = Math.max(cols + (tall ? 1 : EW + 4) + rows * 0.3, 34); // the near edge looks wider
    want.h = Math.max(rows * lean + (tall ? EH + 5 : 4), 17);
    if (settle) {
      shot.t[0] = want.x;
      shot.t[2] = want.z;
      shot.w = want.w;
      shot.h = want.h;
    }
    plan();
  }

  /** Nearest open cell to a place on the floor. */
  function cellAt(x: number, z: number) {
    const { cols, rows, ox, oz, walls } = grid;
    const c0 = clamp(Math.round(x - ox), 0, cols - 1);
    const r0 = clamp(Math.round(z - oz), 0, rows - 1);
    let best = grid.start;
    let gap = Infinity;
    for (let i = 0; i < walls.length; i++) {
      if (walls[i]) continue;
      const d = ((i % cols) - c0) ** 2 + (Math.floor(i / cols) - r0) ** 2;
      if (d < gap) [best, gap] = [i, d];
    }
    return best;
  }

  /** Search from where the hunter is to where it is going. */
  function plan() {
    const { cols, rows, walls, start, goal } = grid;
    const end = toMail ? goal : start;
    let from = calm ? start : cellAt(hunter.x, hunter.z);
    let found = search({ cols, rows, walls, start: from, goal: end }, "astar");
    if (!found.path.length) {
      from = toMail ? start : goal; // walled in by a letter: hop back out
      found = search({ cols, rows, walls, start: from, goal: end }, "astar");
    }
    const data = new Float32Array(cols * rows * 4).fill(-1);
    // The texture starts at the near edge of the floor, the grid at the far one.
    const at = (i: number) => ((rows - 1 - Math.floor(i / cols)) * cols + (i % cols)) * 4;
    found.order.forEach((i, k) => (data[at(i)] = k / found.order.length));
    found.path.forEach((i, k) => (data[at(i) + 1] = k));
    const tex = new THREE.DataTexture(data, cols, rows, THREE.RGBAFormat, THREE.FloatType);
    tex.needsUpdate = true;
    route?.tex.dispose();
    route = { cols, rows, path: found.path, tex };
    wave = calm ? 9 : 0;
    walked = calm ? found.path.length : 0;
    pause = 0;
  }

  /** The envelope is gone: clear the floor and bring a new one up from below. */
  function restock() {
    toMail = true;
    letters = [];
    hunter.x = grid.ox;
    hunter.z = grid.oz;
    env.set(mail.x, -14, mail.z, 1);
    turn = 0;
  }

  function enter(next: Phase) {
    phase = next;
    since = 0;
    ui.onPhase(next);
  }

  // ---------------------------------------------------------------- blocks
  const pos = new Float32Array(MAX * 3);
  const size = new Float32Array(MAX * 3);
  const col = new Float32Array(MAX * 3);
  const lit = new Float32Array(MAX * 2);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = box.index;
  geo.setAttribute("position", box.getAttribute("position"));
  geo.setAttribute("normal", box.getAttribute("normal"));
  const attrs = ([["aPos", pos, 3], ["aSize", size, 3], ["aCol", col, 3], ["aLit", lit, 2]] as const).map(([name, data, n]) => {
    const a = new THREE.InstancedBufferAttribute(data, n);
    a.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  });
  const white = new THREE.Color("#dfe7f2");
  const dim = new THREE.Color("#7397dd");
  const stoneCol = new THREE.Color("#1c2a45");
  const edge = new THREE.Color("#ff6a3d");
  const tone = new THREE.Color();

  let n = 0;
  const block = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: THREE.Color, glow = 0, own = 0) => {
    if (n >= MAX) return;
    pos[n * 3] = x;
    pos[n * 3 + 1] = y;
    pos[n * 3 + 2] = z;
    size[n * 3] = sx;
    size[n * 3 + 1] = sy;
    size[n * 3 + 2] = sz;
    c.toArray(col, n * 3);
    lit[n * 2] = glow;
    lit[n * 2 + 1] = own;
    n++;
  };

  const HIGH = 1.9;
  function build(still: boolean) {
    n = 0;
    const packing = phase === "pack" ? since / 1.7 : phase === "ready" || phase === "post" ? 9 : 0;
    const reach = grid.cols + 8;
    const draw = (l: Letter) => {
      const age = still ? 9 : time - l.born;
      if (age < 0) return;
      const sink = l.dying ? clamp((time - l.dying) / 0.28, 0, 1) : 0;
      tone.copy(white).lerp(dim, l.ghost);
      for (const [cx, cy] of l.g.cells) {
        const jitter = noise(cx + l.seed * 90, cy);
        const t = clamp((age - jitter * 0.12) / 0.42, 0, 1);
        const fall = (1 - t * t) * 13;
        const hit = t >= 1 ? Math.exp(-(age - 0.42 - jitter * 0.12) * 7) : 0;
        const tallness = HIGH * (1 - l.ghost * 0.3) * (1 - 0.35 * hit * Math.sin(age * 26)) * (1 - sink);
        let x = l.x + cx;
        let y = tallness / 2 + (still ? 0 : fall);
        let z = l.z + cy;
        let s = 0.94;
        let sy = Math.max(0.01, tallness);
        let glow = hit * 0.55 * (1 - l.ghost);
        if (packing) {
          // The nearest letters go first; each block swings up and into the envelope.
          const wait = clamp(Math.abs(mail.x - x) / reach, 0, 1) * 0.5 + jitter * 0.12;
          const e = smooth(clamp((packing - wait) / 0.38, 0, 1));
          if (e >= 1) continue;
          const spin = (1 - e) * e * 9 * (jitter - 0.3);
          x += (env.x - x) * e + Math.sin(e * 7 + jitter * 6) * spin * 0.5;
          y += (env.y + (EH / 2) * env.w - y) * e + Math.sin(e * Math.PI) * (6 + jitter * 7);
          z += (env.z - z) * e + Math.cos(e * 6 + jitter * 6) * spin * 0.5;
          s *= 1 - e * 0.75;
          sy += (s - sy) * Math.min(1, e * 4);
          glow = Math.sin(e * Math.PI) * 0.9;
        }
        block(x, y, z, s, sy, s, tone, glow);
      }
    };
    letters.forEach(draw);
    leaving.forEach(draw);
    const gone = packing ? 1 - smooth(clamp(packing * 1.4, 0, 1)) : 1;
    for (const s of stones.values()) {
      const k = s.s * gone;
      if (k > 0.02) block(s.x, 0.22 * k, s.z, 0.7 * k, 0.44 * k, 0.7 * k, stoneCol);
    }
    // The envelope, drawn round its own foot.
    const warm = phase === "pack" ? 0.55 * Math.sin(clamp(packing, 0, 1) * Math.PI) : hop * 0.5;
    ENVELOPE.forEach((row, y) =>
      [...row].forEach((c, x) => block(x - (EW - 1) / 2, EH - 0.5 - y, c === "#" ? 0.12 : 0, 0.95, 0.95, c === "#" ? 1.5 : 1.2, c === "#" ? edge : white, c === "#" ? 0.12 + warm : warm * 0.4, 1)),
    );
    geo.instanceCount = n;
    for (const a of attrs) a.needsUpdate = true;
  }

  // ---------------------------------------------------------------- each frame
  const stage = createStage({
    section,
    stageEl,
    canvas,
    path: () => {
      // Also called on resize: the message may wrap differently now.
      if (letters.length) setText(text, true);
      else frameRoom();
      return [[0, shot], [1, shot]];
    },
    rest: 0,
    built: 9,
    buildTime: 0.5,
    scroll: () => 0,
    update({ dt, build: ready, still, reduce }, st) {
      calm = reduce;
      const go = (r: number) => (still || reduce ? 1 : 1 - Math.exp(-dt * r));
      if (ready > 0) time += dt;
      since += dt;

      const close = phase === "ready" || phase === "post";
      shot.t[0] += (want.x - shot.t[0]) * go(4.5);
      shot.t[2] += (want.z - shot.t[2]) * go(4.5);
      shot.w += ((close ? 27 : want.w) - shot.w) * go(close ? 2.6 : 4.5);
      shot.h += ((close ? 19 : want.h) - shot.h) * go(close ? 2.6 : 4.5);

      for (const l of letters) {
        l.x += (l.tx - l.x) * go(11);
        l.z += (l.tz - l.z) * go(11);
        l.ghost += (l.ghostTo - l.ghost) * go(9);
      }
      for (let i = leaving.length - 1; i >= 0; i--) if (time - leaving[i].dying > 0.3) leaving.splice(i, 1);
      for (const [key, s] of stones) {
        s.s += ((s.on ? 1 : 0) - s.s) * go(8);
        if (!s.on && s.s < 0.03) stones.delete(key);
      }

      // ---- the hunter
      const path = route?.path ?? [];
      const quick = phase === "run";
      if (ready >= 1 || reduce) wave += dt * (quick ? 3.2 : 1.25);
      if (wave > 1 && path.length) {
        const pace = quick ? Math.max(24, path.length / 1.1) : Math.max(11, path.length / 3.4);
        walked = Math.min(path.length - 1, walked + dt * pace);
        if (walked >= path.length - 1 && !reduce) {
          if (quick) enter("pack");
          else if (phase === "write" || phase === "thanks") {
            if (pause === 0 && toMail) hop = 1;
            pause += dt;
            if (pause > (toMail ? 1.5 : 0.7)) {
              toMail = !toMail;
              plan();
            }
          }
        }
      }
      hop *= 1 - go(3.5);
      const here = Math.floor(walked);
      const cell = (k: number) => {
        const i = path[Math.min(path.length - 1, Math.max(0, k))] ?? grid.start;
        return [grid.ox + (i % grid.cols), grid.oz + Math.floor(i / grid.cols)];
      };
      const [ax, az] = cell(here);
      const [bx, bz] = cell(here + 1);
      hunter.x = ax + (bx - ax) * (walked - here);
      hunter.z = az + (bz - az) * (walked - here);
      const arrived = toMail && walked >= path.length - 1 && wave > 1;
      st.orbGoal.set(hunter.x, 1.1, hunter.z);
      if (arrived && phase !== "ready" && phase !== "post") st.orbGoal.set(mail.x + Math.sin(time * 2.2) * 5, EH * 0.75 + 2.2, mail.z - EH * 0.75);
      if (close) st.orbGoal.set(env.x + Math.cos(time * 1.9) * 9, env.y + 4 + Math.sin(time * 1.3) * 2, env.z + Math.sin(time * 1.9) * 6);
      st.orbSize = 0.72;
      st.orbSpeed = arrived || close ? 5 : 16;
      st.shared.orbPower.value = 0.95;

      // ---- the envelope
      if (phase === "pack" && since > 1.75) enter("ready");
      if (phase === "post" && since > 1.15) {
        enter("thanks");
        restock();
        setText(THANKS);
      }
      if (close) envGoal.set(want.x, 1 + Math.sin(time * 1.6) * 0.5, want.z + 4.5, 1.25);
      else envGoal.set(mail.x, 0, mail.z, tall ? 0.9 : 1);
      if (phase === "post") {
        const e = clamp(since / 1.1, 0, 1);
        env.y += dt * (6 + e * e * 120);
        env.x += dt * e * 60;
        turn += dt * 9 * e;
      } else {
        env.lerp(envGoal, go(close ? 3.2 : 7));
        const face = close ? Math.sin(time * 0.9) * 0.55 : 0;
        turn += (face - turn) * go(3);
      }
      own.env.value.copy(env);
      own.env.value.y += Math.sin(hop * Math.PI) * 2.4 + (phase === "pack" ? Math.abs(Math.sin(since * 16)) * 0.35 : 0);
      own.envTurn.value = turn;

      if (route) {
        trail.uniforms.map.value = route.tex;
        trail.uniforms.grid.value.set(route.cols, route.rows);
        trail.uniforms.wave.value = wave;
        trail.uniforms.walked.value = walked;
        const show = phase === "write" || phase === "run" || phase === "thanks" ? 1 : 0;
        trail.uniforms.fade.value += (show * Math.min(1, ready * 2) - trail.uniforms.fade.value) * go(6);
        trailMesh.scale.set(route.cols, route.rows, 1);
        trailMesh.position.set(grid.ox + (route.cols - 1) / 2, 0.03, grid.oz + (route.rows - 1) / 2);
      }
      build(still || reduce);
    },
  });
  if (!stage) return null;

  const own = {
    glint: { value: -400 },
    sweep: { value: 0.7 },
    unit: { value: 0.5 },
    flash: { value: new THREE.Color("#ffffff") },
    env: { value: env.clone() },
    envTurn: { value: 0 },
    envTilt: { value: -0.82 },
  };
  const material = (mirror: number) =>
    new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      vertexShader: vert,
      fragmentShader: blockFrag,
      uniforms: { ...stage.shared, ...own, mirror: { value: mirror } },
      side: mirror < 0 ? THREE.BackSide : THREE.FrontSide,
    });
  const blocks = new THREE.Mesh(geo, material(1));
  const reflection = new THREE.Mesh(geo, material(-1));
  blocks.frustumCulled = reflection.frustumCulled = false;
  const glow = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor } as const;
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    new THREE.ShaderMaterial({
      ...glow,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: floorVert,
      fragmentShader: floorFrag,
      uniforms: { orb: stage.shared.orb, orbPower: stage.shared.orbPower, reach: stage.shared.reach, unit: own.unit },
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  const trail = new THREE.ShaderMaterial({
    ...glow,
    blendDst: THREE.OneFactor,
    vertexShader: trailVert,
    fragmentShader: trailFrag,
    uniforms: { map: { value: null as THREE.Texture | null }, grid: { value: new THREE.Vector2(1, 1) }, wave: { value: 0 }, walked: { value: 0 }, fade: { value: 0 } },
  });
  const trailMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), trail);
  trailMesh.rotation.x = -Math.PI / 2;
  trailMesh.frustumCulled = false;
  stage.scene.add(floor, trailMesh, reflection, blocks);

  calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  setText(first);
  hunter.x = grid.ox;
  hunter.z = grid.oz + 1;
  shot.t = [want.x, 0, want.z];
  shot.w = want.w;
  shot.h = want.h;
  env.set(mail.x, 0, mail.z, 1);
  plan();
  stage.orb.set(hunter.x, 1.1, hunter.z);
  stage.begin();

  return {
    write(next: string) {
      if (phase === "post") restock(); // they are quicker than the envelope
      if (phase === "post" || phase === "thanks") enter("write");
      if (phase !== "write") return;
      setText(next, calm);
      if (!calm) ui.play("tick");
      stage.redraw();
    },
    /** The hunter runs the rest of the way, then the letters are packed. */
    send() {
      if (phase !== "write") return;
      if (calm) return enter("ready"), stage.redraw();
      toMail = true;
      plan();
      enter("run");
    },
    /** Back to the message. */
    edit() {
      letters.forEach((l, i) => (l.born = time + i * 0.02));
      toMail = false;
      hunter.x = grid.ox + grid.cols - 1;
      hunter.z = grid.oz + grid.rows - 2;
      plan();
      enter("write");
      stage.redraw();
    },
    post() {
      if (phase !== "ready") return;
      enter(calm ? "thanks" : "post");
      if (calm) setText(THANKS, true);
      stage.redraw();
    },
    dispose() {
      route?.tex.dispose();
      stage.dispose();
      box.dispose();
      geo.dispose();
    },
  };
}
