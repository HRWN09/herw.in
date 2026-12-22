// One flood from the outside, then one multi-source flood into the glyphs.
// Each target gets a reachable launch pad, including enclosed floor cells.
export function launchPads(cols: number, rows: number, walls: Uint8Array) {
  const pads = new Int32Array(cols * rows).fill(-1);
  const queue = new Int32Array(pads.length);
  let tail = 1;
  pads[0] = 0;
  for (const outside of [true, false]) {
    for (let head = 0; head < tail; head++) {
      const i = queue[head];
      const x = i % cols;
      for (const j of [i - cols, i + cols, x ? i - 1 : -1, x < cols - 1 ? i + 1 : -1]) {
        if (pads[j] !== -1 || (outside && walls[j])) continue;
        pads[j] = outside ? j : pads[i];
        queue[tail++] = j;
      }
    }
  }
  return pads;
}

export const tricks = [
  ["Vault", "Nice wall. Watch this."],
  ["Tunnel", "Going underground!"],
  ["Air drop", "Look up!"],
  ["Smash", "Knock knock."],
] as const;

// Normalized values keep travel, vertical lift and the moving wall in sync.
export function motion(kind: number, t: number) {
  const smooth = (v: number) => v * v * (3 - 2 * v);
  const arc = 4 * t * (1 - t);
  switch (kind) {
    case 0: return { slide: smooth(t), lift: arc * 5, sink: 0 };
    case 1: return { slide: smooth(t), lift: -arc * 3, sink: 0 };
    case 2: return { slide: smooth(Math.min(1, t * 1.7)), lift: arc * 8, sink: 0 };
    default: return {
      slide: smooth(Math.max(0, (t - 0.25) / 0.75)),
      lift: arc * 0.35,
      sink: smooth(Math.min(1, t * 4)),
    };
  }
}
