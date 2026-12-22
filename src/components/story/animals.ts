// Animals made of blocks. Each is built from boxes, then trimmed to an exact number of
// blocks (the hidden ones inside go first), because every block stands for one record.

export type Voxel = { x: number; y: number; z: number; color: string; /** How much the part moves: nod, breathe, wag. */ sway?: [number, number, number] };
type Box = [x: number, y: number, z: number, w: number, h: number, d: number, color: string, sway?: [number, number, number]];

/** Later boxes paint over earlier ones, so noses and patches can sit on a finished shape. */
function model(boxes: Box[], n: number): Voxel[] {
  const cells = new Map<string, Voxel>();
  for (const [bx, by, bz, w, h, d, color, sway] of boxes)
    for (let x = 0; x < w; x++)
      for (let y = 0; y < h; y++)
        for (let z = 0; z < d; z++) {
          const v = { x: bx + x, y: by + y, z: bz + z, color, sway };
          cells.set(`${v.x},${v.y},${v.z}`, v);
        }
  const at = (v: Voxel, x: number, y: number, z: number) => cells.has(`${v.x + x},${v.y + y},${v.z + z}`);
  const all = [...cells.values()];
  const hidden = (v: Voxel) => at(v, 1, 0, 0) && at(v, -1, 0, 0) && at(v, 0, 1, 0) && at(v, 0, -1, 0) && at(v, 0, 0, 1) && at(v, 0, 0, -1);
  const inside = all.filter(hidden);
  const drop = new Set(inside.slice(0, Math.max(0, all.length - n)));
  const out = all.filter((v) => !drop.has(v));
  if (process.env.NODE_ENV !== "production" && out.length !== n) console.warn(`Animal has ${out.length} blocks, wanted ${n}`);
  return out.slice(0, n);
}

const legs = (xs: number[], zs: number[], h: number, color: string, hoof?: string): Box[] =>
  xs.flatMap((x) => zs.flatMap((z): Box[] => [[x, 0, z, 1, h, 1, color], ...(hoof ? [[x, 0, z, 1, 1, 1, hoof] as Box] : [])]));

const NOD: [number, number, number] = [0, 0.16, 0];
const GOLD = "#e0a558";
const CREAM = "#f6dfb4";
const AMBER = "#b9773a";
const DARK = "#2a221f";

/** The patient: a Labrador, 431 blocks, one for every record in the data. */
export const labrador = () =>
  model(
    [
      [-6, 5, -2, 12, 5, 5, GOLD, [0, 0.07, 0]],
      [-5, 5, -1, 10, 1, 3, CREAM, [0, 0.07, 0]],
      [4, 6, -1, 3, 3, 3, CREAM, [0, 0.07, 0]],
      // legs, with paler paws
      ...[-6, 4].flatMap((x) => [-2, 1].flatMap((z): Box[] => [[x, 0, z, 2, 5, 2, GOLD], [x, 0, z, 3, 1, 2, CREAM]])),
      // neck, collar and head
      [4, 9, -1, 3, 2, 3, GOLD, NOD],
      [4, 10, -2, 4, 1, 5, "#6fe0c0", NOD],
      [4, 11, -2, 5, 5, 5, GOLD, NOD],
      [9, 11, -1, 3, 2, 3, CREAM, NOD],
      [11, 13, 0, 1, 1, 1, DARK, NOD],
      [9, 13, -1, 2, 1, 3, CREAM, NOD],
      [8, 14, -1, 1, 1, 1, DARK, NOD],
      [8, 14, 1, 1, 1, 1, DARK, NOD],
      [5, 12, -3, 2, 4, 1, AMBER, [0, 0.28, 0]],
      [5, 12, 3, 2, 4, 1, AMBER, [0, 0.28, 0]],
      [11, 10, 0, 1, 1, 1, "#f08a86", [0, 0.24, 0]],
      // the tail wags harder towards its tip
      [-7, 9, 0, 1, 1, 1, GOLD, [0, 0, 0.3]],
      [-8, 10, 0, 1, 1, 1, GOLD, [0, 0, 0.7]],
      [-9, 11, 0, 1, 1, 1, GOLD, [0, 0, 1.2]],
      [-10, 12, 0, 1, 1, 1, CREAM, [0, 0, 1.8]],
    ],
    431,
  );

export type Species = { name: string; many: string; blocks: (n: number) => Voxel[] };

const BLACK = "#23252b";
const WHITE = "#e9e7e2";
const PINK = "#f0a2a6";

/** In the order used by the data file. */
export const SPECIES: Species[] = [
  {
    name: "Dog",
    many: "dogs",
    blocks: (n) =>
      model(
        [
          [-3, 2, -1, 5, 2, 3, GOLD],
          ...legs([-3, 1], [-1, 1], 2, GOLD, CREAM),
          [1, 4, -1, 3, 3, 3, GOLD, NOD],
          [4, 4, 0, 2, 1, 1, CREAM, NOD],
          [5, 4, 0, 1, 1, 1, DARK, NOD],
          [1, 5, -2, 1, 2, 1, AMBER, NOD],
          [1, 5, 2, 1, 2, 1, AMBER, NOD],
          [-4, 4, 0, 1, 1, 1, GOLD, [0, 0, 0.35]],
          [-5, 5, 0, 1, 1, 1, CREAM, [0, 0, 0.7]],
          [-3, 4, 0, 1, 1, 1, GOLD],
          [4, 3, 0, 1, 1, 1, "#f08a86", NOD],
          [0, 4, 0, 1, 1, 1, "#6fe0c0"],
        ],
        n,
      ),
  },
  {
    name: "Cat",
    many: "cats",
    blocks: (n) =>
      model(
        [
          [-3, 2, -1, 5, 2, 3, "#8d95a8"],
          ...legs([-3, 1], [-1, 1], 2, "#8d95a8", WHITE),
          [1, 4, -1, 3, 3, 3, "#8d95a8", NOD],
          [3, 4, 0, 1, 1, 1, PINK, NOD],
          [1, 7, -1, 1, 1, 1, "#6d7489", NOD],
          [1, 7, 1, 1, 1, 1, "#6d7489", NOD],
          [-4, 3, 0, 1, 1, 1, "#6d7489", [0, 0, 0.1]],
          [-4, 4, 0, 1, 1, 1, "#6d7489", [0, 0, 0.2]],
          [-4, 5, 0, 1, 1, 1, "#8d95a8", [0, 0, 0.4]],
          [-4, 6, 0, 1, 1, 1, "#6d7489", [0, 0, 0.6]],
          [-5, 7, 0, 1, 1, 1, WHITE, [0, 0, 0.8]],
        ],
        n,
      ),
  },
  {
    name: "Cow",
    many: "cows",
    blocks: (n) =>
      model(
        [
          [-3, 2, -1, 5, 3, 3, WHITE],
          [-3, 3, -1, 2, 2, 2, BLACK],
          [0, 3, 0, 2, 2, 2, BLACK],
          ...legs([-3, 1], [-1, 1], 2, WHITE, BLACK),
          [2, 4, -1, 2, 2, 3, WHITE, NOD],
          [2, 5, -1, 1, 1, 3, BLACK, NOD],
          [3, 4, -1, 1, 1, 3, PINK, NOD],
          [2, 6, -1, 1, 1, 1, "#d8c9a4", NOD],
          [2, 6, 1, 1, 1, 1, "#d8c9a4", NOD],
          [-4, 4, 0, 1, 1, 1, BLACK, [0, 0, 0.4]],
        ],
        n,
      ),
  },
  {
    name: "Horse",
    many: "horses",
    blocks: (n) =>
      model(
        [
          [-3, 3, -1, 5, 2, 3, "#a5613a"],
          ...legs([-3, 1], [-1, 1], 3, "#a5613a", "#e6cdb4"),
          [1, 5, 0, 2, 3, 1, "#a5613a", NOD],
          [2, 7, 0, 3, 2, 1, "#a5613a", NOD],
          [4, 7, 0, 1, 2, 1, "#e6cdb4", NOD],
          [2, 9, 0, 1, 1, 1, "#a5613a", NOD],
          [0, 5, 0, 1, 4, 1, "#5a3222", NOD],
          [1, 8, 0, 1, 1, 1, "#5a3222", NOD],
          [-4, 4, 0, 1, 1, 1, "#5a3222", [0, 0, 0.2]],
          [5, 7, 0, 1, 1, 1, "#e6cdb4", NOD],
          [-5, 1, 0, 1, 5, 1, "#5a3222", [0, 0, 0.5]],
        ],
        n,
      ),
  },
  {
    name: "Sheep",
    many: "sheep",
    blocks: (n) =>
      model(
        [
          [-2, 1, -1, 4, 2, 3, WHITE],
          [-1, 3, 0, 3, 1, 1, WHITE],
          ...legs([-2, 1], [-1, 1], 1, BLACK),
          [2, 2, 0, 2, 2, 1, "#4a4a52", NOD],
          [2, 4, 0, 1, 1, 1, WHITE, NOD],
          [2, 3, -1, 1, 1, 1, "#4a4a52", NOD],
          [2, 3, 1, 1, 1, 1, "#4a4a52", NOD],
          [-3, 2, 0, 1, 1, 1, WHITE, [0, 0, 0.3]],
        ],
        n,
      ),
  },
  {
    name: "Goat",
    many: "goats",
    blocks: (n) =>
      model(
        [
          [-2, 2, 0, 4, 2, 2, "#c9b28c"],
          ...legs([-2, 1], [0, 1], 2, "#c9b28c", BLACK),
          [2, 3, 0, 2, 2, 2, "#e4d6b8", NOD],
          [1, 5, 0, 1, 2, 1, "#6b5a45", NOD],
          [1, 5, 1, 1, 2, 1, "#6b5a45", NOD],
          [3, 2, 0, 1, 1, 2, WHITE, NOD],
          [-3, 4, 0, 1, 1, 1, WHITE, [0, 0, 0.3]],
        ],
        n,
      ),
  },
  {
    name: "Pig",
    many: "pigs",
    blocks: (n) =>
      model(
        [
          [-2, 1, -1, 4, 2, 3, PINK],
          ...legs([-2, 1], [-1, 1], 1, "#d98289"),
          [2, 1, -1, 1, 2, 3, PINK, NOD],
          [3, 1, 0, 1, 1, 1, "#d98289", NOD],
          [2, 3, -1, 1, 1, 1, "#d98289", NOD],
          [2, 3, 1, 1, 1, 1, "#d98289", NOD],
          [-3, 2, 0, 1, 1, 1, "#d98289", [0, 0, 0.35]],
        ],
        n,
      ),
  },
  {
    name: "Rabbit",
    many: "rabbits",
    blocks: (n) =>
      model(
        [
          [-2, 0, -1, 3, 2, 3, "#c8bdb0"],
          [1, 1, -0.5, 2, 2, 2, "#ded5ca", NOD],
          [1, 3, -0.5, 1, 3, 1, "#c8bdb0", NOD],
          [1, 3, 0.5, 1, 3, 1, "#c8bdb0", NOD],
          [-3, 1, 0, 1, 1, 1, WHITE, [0, 0.1, 0]],
          [1, 0, 0, 1, 1, 1, WHITE],
        ],
        n,
      ),
  },
];
