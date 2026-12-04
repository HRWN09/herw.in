// 5x7 pixel glyphs for the hero's wall lettering. "#" is a wall cell.
const GLYPHS: Record<string, string[]> = {
  H: ["#...#", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
  R: ["####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#"],
  W: ["#...#", "#...#", "#...#", "#.#.#", "#.#.#", "##.##", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#.#.#", "#..##", "#...#", "#...#"],
  "0": [".###.", "#...#", "#..##", "#.#.#", "##..#", "#...#", ".###."],
  "9": [".###.", "#...#", "#...#", ".####", "....#", "...#.", ".##.."],
};

export const GLYPH_W = 5;
export const GLYPH_H = 7;

/** Cells (x, y) covered by `text` drawn at (ox, oy) with `gap` empty columns between letters. */
export function textCells(text: string, ox: number, oy: number, gap = 1): [number, number][] {
  const cells: [number, number][] = [];
  [...text].forEach((ch, i) => {
    const rows = GLYPHS[ch];
    if (!rows) return;
    const gx = ox + i * (GLYPH_W + gap);
    rows.forEach((row, y) => {
      [...row].forEach((c, x) => {
        if (c === "#") cells.push([gx + x, oy + y]);
      });
    });
  });
  return cells;
}

export function textWidth(text: string, gap = 1) {
  return text.length * GLYPH_W + (text.length - 1) * gap;
}
