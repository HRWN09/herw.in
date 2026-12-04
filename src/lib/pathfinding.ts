// Grid search used across the site: the hero hunter, the algorithm race and
// the "draw your own path" board. Same idea as NeuroPath, on a 2D grid.
//
//  astar     f = g + h   optimal, expands few cells
//  dijkstra  f = g       optimal, expands many cells
//  greedy    f = h       fast, not always optimal
//  dfs       stack       finds a path, usually a long winding one

export type Algo = "astar" | "dijkstra" | "greedy" | "dfs";

export const ALGOS: { id: Algo; label: string; blurb: string }[] = [
  { id: "astar", label: "A*", blurb: "Distance so far plus a guess of what's left" },
  { id: "greedy", label: "Greedy", blurb: "Only the guess of what's left" },
  { id: "dijkstra", label: "Dijkstra", blurb: "Only the distance so far" },
  { id: "dfs", label: "Depth-first", blurb: "Goes deep, no sense of direction" },
];

export type Grid = {
  cols: number;
  rows: number;
  walls: Uint8Array;
  start: number;
  goal: number;
};

export type SearchResult = {
  /** Cells in the order they were expanded. */
  order: number[];
  /** Path from start to goal (inclusive), empty if unreachable. */
  path: number[];
};

/** Small seeded PRNG so a maze can be regenerated from its seed. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeGrid(cols: number, rows: number, seed: number, density = 0.28): Grid {
  const mid = Math.floor(rows / 2);
  const start = mid * cols + 1;
  const goal = mid * cols + (cols - 2);

  for (let attempt = 0; attempt < 40; attempt++) {
    const rand = mulberry32(seed + attempt * 7919);
    const walls = new Uint8Array(cols * rows);
    for (let i = 0; i < walls.length; i++) walls[i] = rand() < density ? 1 : 0;
    for (const c of [start, goal]) {
      const cx = c % cols;
      const cy = Math.floor(c / cols);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx;
          const y = cy + dy;
          if (x >= 0 && x < cols && y >= 0 && y < rows) walls[y * cols + x] = 0;
        }
      }
    }
    const grid = { cols, rows, walls, start, goal };
    if (search(grid, "astar").path.length > 0) return grid;
  }
  return { cols, rows, walls: new Uint8Array(cols * rows), start, goal };
}

/** Binary min-heap keyed by (priority, tie-break, insertion order). */
class Heap {
  private items: [number, number, number, number][] = [];
  private counter = 0;
  get size() {
    return this.items.length;
  }
  push(p: number, tie: number, node: number) {
    this.items.push([p, tie, this.counter++, node]);
    let i = this.items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.less(i, parent)) break;
      [this.items[i], this.items[parent]] = [this.items[parent], this.items[i]];
      i = parent;
    }
  }
  pop(): number {
    const top = this.items[0];
    const last = this.items.pop()!;
    if (this.items.length > 0) {
      this.items[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < this.items.length && this.less(l, m)) m = l;
        if (r < this.items.length && this.less(r, m)) m = r;
        if (m === i) break;
        [this.items[i], this.items[m]] = [this.items[m], this.items[i]];
        i = m;
      }
    }
    return top[3];
  }
  private less(a: number, b: number) {
    const x = this.items[a];
    const y = this.items[b];
    return x[0] !== y[0] ? x[0] < y[0] : x[1] !== y[1] ? x[1] < y[1] : x[2] < y[2];
  }
}

export function neighbors(i: number, cols: number, rows: number): number[] {
  const x = i % cols;
  const y = Math.floor(i / cols);
  const out: number[] = [];
  if (x < cols - 1) out.push(i + 1);
  if (y < rows - 1) out.push(i + cols);
  if (x > 0) out.push(i - 1);
  if (y > 0) out.push(i - cols);
  return out;
}

export function search(grid: Grid, algo: Algo): SearchResult {
  const { cols, rows, walls, start, goal } = grid;
  const n = cols * rows;
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const order: number[] = [];
  const gx = goal % cols;
  const gy = Math.floor(goal / cols);
  const h = (i: number) => Math.abs((i % cols) - gx) + Math.abs(Math.floor(i / cols) - gy);

  if (algo === "dfs") {
    const stack = [start];
    const seen = new Uint8Array(n);
    seen[start] = 1;
    while (stack.length) {
      const cur = stack.pop()!;
      order.push(cur);
      closed[cur] = 1;
      if (cur === goal) break;
      // Push in reverse so the first neighbour (right) is explored first.
      const next = neighbors(cur, cols, rows);
      for (let k = next.length - 1; k >= 0; k--) {
        const nb = next[k];
        if (walls[nb] || seen[nb]) continue;
        seen[nb] = 1;
        came[nb] = cur;
        stack.push(nb);
      }
    }
  } else {
    const g = new Float64Array(n).fill(Infinity);
    const heap = new Heap();
    g[start] = 0;
    heap.push(0, h(start), start);
    while (heap.size > 0) {
      const cur = heap.pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      order.push(cur);
      if (cur === goal) break;
      for (const nb of neighbors(cur, cols, rows)) {
        if (walls[nb] || closed[nb]) continue;
        const tentative = g[cur] + 1;
        if (algo === "greedy" ? came[nb] === -1 && nb !== start : tentative < g[nb]) {
          g[nb] = Math.min(g[nb], tentative);
          came[nb] = cur;
          const hn = h(nb);
          const priority = algo === "astar" ? tentative + hn : algo === "greedy" ? hn : tentative;
          heap.push(priority, hn, nb);
        }
      }
    }
  }

  const path: number[] = [];
  if (closed[goal]) {
    for (let at = goal; at !== -1; at = came[at]) path.push(at);
    path.reverse();
  }
  return { order, path };
}
