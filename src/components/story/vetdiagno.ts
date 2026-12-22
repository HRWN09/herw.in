import * as THREE from "three";
import { labrador, SPECIES } from "./animals";
import { createBlocks, Formation, type Flight, type Label, type StoryUi } from "./blocks";
import { clamp, span, type Path } from "./stage";
import raw from "./vetdiagno.json";

// VetDiagno, told by its own data. One block for every animal record: 345 taught the
// models, 86 were held back to test them.

const N = raw.animal.length;
const col = (hex: string) => new THREE.Color(hex);
const MINT = col("#5fe0bd");
const TEAL = col("#1f6f66");
const SLATE = col("#39424f");
const WHITE = col("#dfe9ee");

const herd = SPECIES.map((_, k) => [...raw.animal].flatMap((c, i) => (Number(c) === k ? [i] : [])));
/** Spots for the eight animals: two rows of four. */
const SPOT = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => ({ x: ((k % 4) - 1.5) * 13, z: k < 4 ? -9.5 : 9.5 }));

// ------------------------------------------------------------------ what the models believe about one patient
const pile = (() => {
  const q = raw.belief.map((p) => p * N);
  const n = q.map(Math.floor);
  const by = q.map((_, i) => i).sort((a, b) => n[a] - q[a] - (n[b] - q[b]));
  for (let i = 0; n.reduce((a, b) => a + b) < N; i++) n[by[i]]++;
  return n;
})();
const ranked = raw.belief.map((_, i) => i).sort((a, b) => raw.belief[b] - raw.belief[a]);
/** The likeliest disease stands in the middle, the rest around it on a 7 by 4 grid. */
const cells = Array.from({ length: 28 }, (_, i) => ({ x: ((i % 7) - 3) * 5, z: (Math.floor(i / 7) - 1.5) * 5 })).sort(
  (a, b) => Math.hypot(a.x, a.z + 2.5) - Math.hypot(b.x, b.z + 2.5),
);
// The runners-up go to the sides, so their labels stay clear of the winner's.
const seat = [cells[0], cells.find((c) => c.x === -10 && c.z === 2.5)!, cells.find((c) => c.x === 10 && c.z === 2.5)!];
const spots = [...seat, ...cells.filter((c) => !seat.includes(c))];
export const BELIEF = ranked.slice(0, 3).map((i) => ({ name: raw.classes[i], share: Math.round(raw.belief[i] * 100) }));

/** Scroll, in screens, of each part. */
const AT = { herd: [0.3, 1.0], patient: [2.05, 2.75], exam: [3.45, 4.35] } as const;

function build() {
  const forms = Array.from({ length: 4 }, () => new Formation(N));
  const [dog, animals, belief, exam] = forms;
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = new THREE.Color();
  const deck = Array.from({ length: N }, (_, i) => i);
  for (let i = N - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }

  labrador().forEach((v, k) =>
    dog.place(deck[k], { p: [v.x, v.y + 0.5, v.z], size: 0.95, color: c.set(v.color), sway: [...(v.sway ?? [0, 0, 0]), v.sway?.[2] ? v.x * 0.25 : 0] as [number, number, number, number] }),
  );

  SPECIES.forEach((s, k) => {
    const phase = k * 1.7;
    s.blocks(herd[k].length).forEach((v, q) =>
      animals.place(herd[k][q], {
        p: [SPOT[k].x + v.x, v.y + 0.5, SPOT[k].z + v.z],
        size: 0.95,
        color: c.set(v.color),
        delay: (k + v.y / 12 + rnd() * 0.3) / 8.5,
        sway: [...(v.sway ?? [0, 0, 0]), phase] as [number, number, number, number],
      }),
    );
  });

  // One tower for each disease, 431 blocks shared out by how likely the models think it is.
  let k = 0;
  ranked.forEach((d, r) => {
    for (let q = 0; q < pile[d]; q++) {
      const y = Math.floor(q / 9);
      const i = deck[k++];
      belief.place(i, {
        p: [spots[r].x + (q % 3) - 1, y + 0.5, spots[r].z + Math.floor((q % 9) / 3) - 1],
        size: 0.95,
        color: r === 0 ? c.copy(TEAL).lerp(MINT, 0.35 + (0.65 * y) / 29) : r < 3 ? c.copy(TEAL).lerp(WHITE, 0.25) : SLATE,
        glow: r === 0 ? 0.12 + (0.25 * y) / 29 : 0,
        delay: clamp((y / 29) * 0.85 + rnd() * 0.15, 0, 1),
      });
    }
  });

  // The exam: a building whose front windows are the 86 held-back animals. A light is on where the answer was right.
  const [W, H, DEPTH] = [8, 11, 5];
  const held = new Set(raw.test.map((t) => t[0] as number));
  raw.test.forEach((t, q) => {
    const right = t[2] === t[3];
    exam.place(t[0] as number, {
      p: [((q % W) - (W - 1) / 2) * 1.5, (Math.floor(q / W) + 0.5) * 1.5, (DEPTH / 2) * 1.5],
      size: [1.22, 1.22, 1.5],
      color: right ? MINT : SLATE,
      glow: right ? 0.62 : 0,
      shade: right ? 1 : 0.42,
      delay: 0.45 + (0.55 * q) / raw.test.length,
    });
  });
  let b = 0;
  for (let i = 0; i < N; i++) {
    if (held.has(i)) continue;
    const y = Math.floor(b / (W * (DEPTH - 1)));
    exam.place(i, {
      p: [((b % W) - (W - 1) / 2) * 1.5, (y + 0.5) * 1.5, (Math.floor((b % (W * (DEPTH - 1))) / W) - (DEPTH - 1) / 2) * 1.5],
      size: 1.44,
      color: SLATE,
      shade: 0.75,
      delay: (0.42 * y) / H,
    });
    b++;
  }
  return forms;
}

const flights: Flight[] = [
  { at: AT.herd, spread: 2.2, arc: 11, tumble: 6, swirl: 5 },
  { at: AT.patient, spread: 2, arc: 16, tumble: 6, swirl: 5 },
  { at: AT.exam, spread: 2.6, arc: 13, tumble: 5, swirl: 5 },
];

const path = (narrow: boolean): Path => {
  const cx = narrow ? 0.5 : 0.665;
  const cy = narrow ? 0.34 : 0.52;
  const fw = narrow ? 0.92 : 0.6;
  const fh = narrow ? 0.48 : 0.7;
  const dog = { t: [0.5, 7.6, 0] as [number, number, number], az: 0.62, el: 0.13, w: 23, h: 17, cx: narrow ? 0.5 : 0.66, cy: narrow ? 0.38 : 0.47, fw: narrow ? 0.86 : 0.5, fh: narrow ? 0.5 : 0.7 };
  const all = { t: [0, 2.5, 0] as [number, number, number], az: narrow ? 0.9 : 0.34, el: narrow ? 0.74 : 0.6, w: narrow ? 53 : 56, h: narrow ? 44 : 33, cx: narrow ? 0.5 : 0.7, cy, fw: narrow ? 0.92 : 0.54, fh };
  const towers = { t: [0, 14, 0] as [number, number, number], az: 0.36, el: 0.24, w: 38, h: 35, cx, cy: narrow ? 0.36 : 0.53, fw, fh };
  const block = { t: [0, 8, 0] as [number, number, number], az: 0.5, el: 0.16, w: 17, h: 19, cx: narrow ? 0.5 : 0.7, cy: narrow ? 0.34 : 0.5, fw: narrow ? 0.7 : 0.4, fh: narrow ? 0.46 : 0.72 };
  return [
    [0, dog],
    [0.35, { ...dog, az: 0.5 }],
    [1.05, all],
    [2.0, { ...all, az: all.az - 0.16 }],
    [2.7, towers],
    [3.4, { ...towers, az: 0.18 }],
    [4.3, block],
    [5.6, { ...block, az: 0.34 }],
  ];
};

const labels: Label[] = [
  ...SPOT.map((p, k) => ({ p: [p.x, k === 3 ? 12 : 9.4, p.z] as const, from: 1.0, to: 2.0 })),
  ...[0, 1, 2].map((r) => ({ p: [spots[r].x, pile[ranked[r]] / 9 + 2.4, spots[r].z] as const, from: 2.75, to: 3.4 })),
];

export const HERD = SPECIES.map((s, k) => ({ name: s.name, many: s.many, count: herd[k].length }));

export function createVetDiagno(section: HTMLElement, stageEl: HTMLElement, canvas: HTMLCanvasElement, ui: StoryUi, marks: { right: HTMLElement | null }) {
  let shown = -1;
  const tests = new Map(raw.test.map((t, q) => [t[0] as number, q]));
  const right = raw.test.map((t) => t[2] === t[3]);
  return createBlocks(section, stageEl, canvas, ui, {
    n: N,
    unit: 0.34,
    sky: 17,
    forms: build(),
    flights,
    flash: "#9df5dd",
    path,
    rest: 4.8,
    labels,
    touch: 2.6,
    read: (i, s) => {
      if (s > AT.herd[1] - 0.02 && s < AT.patient[0]) return SPECIES[Number(raw.animal[i])].name;
      if (s > AT.exam[1] - 0.02) {
        const q = tests.get(i);
        if (q === undefined) return null;
        const [, who, truth, guess] = raw.test[q] as [number, string, number, number];
        return truth === guess ? `${who}: ${raw.classes[truth]}, right` : `${who}: said ${raw.classes[guess]}, was ${raw.classes[truth]}`;
      }
      return null;
    },
    update: ({ s, clock, still }, stage) => {
      const goal = stage.orbGoal;
      const bob = still ? 0 : Math.sin(clock * 2.2) * 0.2;
      stage.orbSize = 0.55;
      stage.orbSpeed = 5;
      stage.shared.orbPower.value = 0.9;
      if (s < 0.5) goal.set(7.4, 9.3 + bob * 0.8, 0); // the tag on the collar
      else if (s < AT.patient[0] + 0.2) {
        // It visits the animals in turn, as a vet would.
        const k = still ? 0 : Math.floor(clock / 1.6) % 8;
        goal.set(SPOT[k].x + 1.5, 8 + bob, SPOT[k].z + 2);
        stage.orbSpeed = 3.4;
      } else if (s < AT.exam[0] + 0.2) goal.set(spots[0].x, clamp(span(s, AT.patient) * 1.25, 0, 1) * 29 + 5.4 + bob, spots[0].z);
      else {
        // It marks the papers, window by window.
        const run = (span(s, AT.exam) * (1 + 2.6) - 1) / 2.6;
        const q = clamp(Math.round(((run - 0.45) / 0.55) * raw.test.length), 0, raw.test.length);
        const n = right.slice(0, q).filter(Boolean).length;
        if (n !== shown && marks.right) marks.right.textContent = String((shown = n));
        if (q >= raw.test.length) goal.set(0, 18.4 + bob, 3);
        else goal.set(((q % 8) - 3.5) * 1.5, (Math.floor(q / 8) + 0.5) * 1.5, 6);
        stage.orbSpeed = 9;
      }
    },
  });
}
