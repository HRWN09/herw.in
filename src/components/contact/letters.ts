// A small pixel alphabet, so anything a visitor types can be built out of blocks.
// Each letter is up to five columns; a column is one byte, top row in the lowest bit.

export const TALL = 7;

const COLUMNS: Record<string, string> = {
  A: "7e1111117e", B: "7f49494936", C: "3e41414122", D: "7f4141221c", E: "7f49494941", F: "7f09090901", G: "3e4149497a",
  H: "7f0808087f", I: "417f41", J: "2040413f01", K: "7f08142241", L: "7f40404040", M: "7f020c027f", N: "7f0408107f",
  O: "3e4141413e", P: "7f09090906", Q: "3e4151215e", R: "7f09192946", S: "4649494931", T: "01017f0101", U: "3f4040403f",
  V: "1f2040201f", W: "3f4038403f", X: "6314081463", Y: "0304780403", Z: "6151494543",
  0: "3e5149453e", 1: "427f40", 2: "4261514946", 3: "2141454b31", 4: "1814127f10", 5: "2745454539", 6: "3c4a494930",
  7: "0171090503", 8: "3649494936", 9: "064949291e",
  ".": "60", ",": "5030", "!": "5f", "?": "0201510906", "'": "07", '"': "070007", "-": "080808", "+": "08083e0808", ":": "36",
  ";": "5636", "/": "2010080402", "(": "1c2241", ")": "41221c", "@": "324979413e", "&": "3649552250", "#": "147f147f14",
  "*": "14083e0814", "=": "141414", "<": "08142241", ">": "41221408", _: "40404040", "%": "2313086462", $: "242a7f2a12",
};
const HEART = "0c1e3c1e0c";
const SMILE = "1026202610";
/** Letters from other alphabets still get a block of their own. */
const TILE = "7f4141417f";

export type Glyph = { key: string; w: number; cells: [number, number][] };

function glyph(key: string, hex: string): Glyph {
  const cells: [number, number][] = [];
  const w = hex.length / 2;
  for (let x = 0; x < w; x++) {
    const bits = parseInt(hex.slice(x * 2, x * 2 + 2), 16);
    for (let y = 0; y < TALL; y++) if (bits & (1 << y)) cells.push([x, y]);
  }
  return { key, w, cells };
}

export function toGlyphs(text: string): Glyph[] {
  const out: Glyph[] = [];
  const plain = text.replace(/<3/g, "\u2764").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, "-");
  for (const ch of plain.normalize("NFKD").toUpperCase()) {
    if (ch === "\n") out.push({ key: "\n", w: 0, cells: [] });
    else if (/\s/.test(ch)) out.push({ key: " ", w: 3, cells: [] });
    else if (COLUMNS[ch]) out.push(glyph(ch, COLUMNS[ch]));
    else if (/[\p{M}\u200d\ufe0e\ufe0f\u{1f3fb}-\u{1f3ff}]/u.test(ch)) continue;
    else if (/[\u2764\u2665\u{1f493}-\u{1f49f}\u{1f9e1}\u{1f90d}\u{1f90e}\u{1f5a4}]/u.test(ch)) out.push(glyph(ch, HEART));
    else out.push(glyph(ch, /\p{Extended_Pictographic}/u.test(ch) ? SMILE : TILE));
  }
  return out;
}

/** `cut` counts words that had to be split. */
export type Wrapped = { at: [number, number][]; wide: number; lines: number; cut: number };

/** Breaks the letters into lines no wider than `max` cells. Gives each a column and a line. */
export function wrap(gs: Glyph[], max: number): Wrapped {
  const at: [number, number][] = [];
  let x = 0;
  let line = 0;
  let wide = 1;
  let cut = 0;
  for (let i = 0; i < gs.length; ) {
    if (gs[i].key === "\n") {
      at[i++] = [x, line++];
      x = 0;
      continue;
    }
    if (gs[i].key === " ") {
      at[i] = [x, line];
      if (x) x += gs[i].w;
      i++;
      continue;
    }
    let j = i;
    let w = -1;
    while (j < gs.length && gs[j].key !== " " && gs[j].key !== "\n") w += gs[j++].w + 1;
    if (x && x + w > max) {
      x = 0;
      line++;
    }
    for (; i < j; i++) {
      if (x && x + gs[i].w > max) {
        x = 0;
        cut++;
        line++;
      }
      at[i] = [x, line];
      x += gs[i].w + 1;
      wide = Math.max(wide, x - 1);
    }
  }
  return { at, wide, lines: line + 1, cut };
}
