// Grid search used by the hero demo. Same idea as NeuroPath, on a 2D grid:
// A* uses a heuristic (Manhattan distance) to expand far fewer cells than
// Dijkstra while still finding a shortest path.

export type Algo = "astar" | "dijkstra";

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
  /** Shortest path from start to goal (inclusive), empty if unreachable. */
  path: number[];
};

/** Small seeded PRNG so a maze can be regenerated from its seed. */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeGrid(cols: number, rows: number, seed: number, density = 0.3): Grid {
  const mid = Math.floor(rows / 2);
  const start = mid * cols + 1;
  const goal = mid * cols + (cols - 2);

  for (let attempt = 0; attempt < 40; attempt++) {
    const rand = mulberry32(seed + attempt * 7919);
    const walls = new Uint8Array(cols * rows);
    for (let i = 0; i < walls.length; i++) walls[i] = rand() < density ? 1 : 0;
    // Keep a little room around start and goal.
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
    if (search(grid, "dijkstra").path.length > 0) return grid;
  }
  return { cols, rows, walls: new Uint8Array(cols * rows), start, goal };
}

/** Binary min-heap keyed by (f, h, insertion order). */
class Heap {
  private items: [number, number, number, number][] = [];
  private counter = 0;
  get size() {
    return this.items.length;
  }
  push(f: number, h: number, node: number) {
    this.items.push([f, h, this.counter++, node]);
    let i = this.items.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.less(i, p)) {
        [this.items[i], this.items[p]] = [this.items[p], this.items[i]];
        i = p;
      } else break;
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

export function search(grid: Grid, algo: Algo): SearchResult {
  const { cols, rows, walls, start, goal } = grid;
  const n = cols * rows;
  const g = new Float64Array(n).fill(Infinity);
  const came = new Int32Array(n).fill(-1);
  const closed = new Uint8Array(n);
  const gx = goal % cols;
  const gy = Math.floor(goal / cols);
  const h = (i: number) =>
    algo === "astar" ? Math.abs((i % cols) - gx) + Math.abs(Math.floor(i / cols) - gy) : 0;

  const heap = new Heap();
  const order: number[] = [];
  g[start] = 0;
  heap.push(h(start), h(start), start);

  while (heap.size > 0) {
    const cur = heap.pop();
    if (closed[cur]) continue;
    closed[cur] = 1;
    order.push(cur);
    if (cur === goal) break;

    const x = cur % cols;
    const y = Math.floor(cur / cols);
    const next = [
      x > 0 ? cur - 1 : -1,
      x < cols - 1 ? cur + 1 : -1,
      y > 0 ? cur - cols : -1,
      y < rows - 1 ? cur + cols : -1,
    ];
    for (const nb of next) {
      if (nb < 0 || walls[nb] || closed[nb]) continue;
      const tentative = g[cur] + 1;
      if (tentative < g[nb]) {
        g[nb] = tentative;
        came[nb] = cur;
        const hn = h(nb);
        heap.push(tentative + hn, hn, nb);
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
