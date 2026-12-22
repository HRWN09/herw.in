import { achievements } from "@/content/site";
import { textCells, textWidth, GLYPH_H } from "@/lib/pixelFont";
import { boxWall, type Point } from "@/lib/walls";

// What is cut into the card's metal. Each face is drawn three times: its colour, how polished it is, and its height.

export const W = 1712; // a bank card's proportions
export const H = 1080;
export type CardInfo = { name: string; score: number; found: readonly string[]; gold: boolean };

/** Where HRWN09 sits, in cells and pixels. The light on the card uses the same numbers. */
export const CELL = 33;
export const LETTERS = textCells("HRWN09", 0, 0) as Point[];
export const LETTER_BOX: [number, number, number, number] = [0, 0, textWidth("HRWN09"), GLYPH_H];
export const ORIGIN = { x: (W - LETTER_BOX[2] * CELL) / 2, y: 384 };
export const RINGS = [[1, 0], [3, 1], [4, 2], [6, 3]] as const;

type Layer = "color" | "polish" | "height";
type Metal = { color: string; rough: number; height: number };
const STEEL: Metal = { color: "#7d848e", rough: 0.42, height: 0.5 };
const BLACK = "#33363c"; // the gold card is darker steel, so the gold stands out
const RAISED: Metal = { color: "#aab1bb", rough: 0.26, height: 0.85 };
const CUT: Metal = { color: "#14161a", rough: 0.5, height: 0.3 }; // etched dark into the steel
const HOLE: Metal = { color: "#17191d", rough: 0.6, height: 0.15 };
const GOLD: Metal = { color: "#ffc53d", rough: 0.2, height: 0.88 };
const GOLD_CUT: Metal = { color: "#ffd272", rough: 0.3, height: 0.32 };

/** A repeatable random number, so the brushing is the same on every layer. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

export type Fonts = { display: string; text: string };

function pen(c: CanvasRenderingContext2D, layer: Layer) {
  const ink = (m: Metal, lift = 1) => {
    if (layer === "color") return m.color;
    // Three reads how rough a spot is from green and how metallic it is from blue.
    if (layer === "polish") return `rgb(0 ${Math.round(m.rough * 255)} 255)`;
    const h = Math.round((STEEL.height + (m.height - STEEL.height) * lift) * 255);
    return `rgb(${h} ${h} ${h})`;
  };
  return {
    ink,
    /** A raised or sunk shape with sloping sides, so each one catches the light like a cut stone. */
    block(x: number, y: number, w: number, h: number, r: number, m: Metal) {
      const steps = layer === "height" ? 9 : 1;
      for (let i = 0; i < steps; i++) {
        c.fillStyle = ink(m, (i + 1) / steps);
        c.beginPath();
        c.roundRect(x + i, y + i, w - 2 * i, h - 2 * i, Math.max(1, r - i));
        c.fill();
      }
    },
    write(text: string, x: number, y: number, m: Metal, most?: number) {
      if (layer === "height") {
        c.strokeStyle = ink(m, 0.45);
        c.lineWidth = 2.5;
        c.lineJoin = "round";
        c.strokeText(text, x, y, most);
      }
      c.fillStyle = ink(m);
      c.fillText(text, x, y, most);
    },
    groove(points: Point[], width: number, m: Metal) {
      for (const [wide, lift] of layer === "height" ? [[width + 3, 0.4], [width, 1]] : [[width, 1]]) {
        c.strokeStyle = ink(m, lift);
        c.lineWidth = wide;
        c.lineJoin = "miter";
        c.beginPath();
        points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        c.stroke();
      }
    },
  };
}

/** Bare metal, brushed from side to side. Drawn once for each layer, then copied. */
const sheets = new Map<string, HTMLCanvasElement>();
function brushed(to: CanvasRenderingContext2D, layer: Layer, gold: boolean) {
  const key = layer + (layer === "color" && gold);
  const ready = sheets.get(key);
  if (ready) return to.drawImage(ready, 0, 0);
  const sheet = document.createElement("canvas");
  sheet.width = W;
  sheet.height = H;
  const c = sheet.getContext("2d")!;
  c.fillStyle = pen(c, layer).ink(gold ? { ...STEEL, color: BLACK } : STEEL);
  c.fillRect(0, 0, W, H);
  const rnd = seeded(layer === "color" ? 7 : 9);
  for (let i = 0; i < 5200; i++) {
    const long = 160 + rnd() * 900;
    const y = rnd() * H;
    const x = rnd() * (W + long) - long;
    const light = rnd() > 0.5;
    const a = rnd() * (layer === "height" ? 0.035 : layer === "polish" ? 0.09 : 0.055);
    c.fillStyle = layer === "polish" ? `rgb(0 ${light ? 255 : 0} 255 / ${a})` : light ? `rgb(255 255 255 / ${a})` : `rgb(0 0 0 / ${a})`;
    c.fillRect(x, y, long, 1);
  }
  sheets.set(key, sheet);
  to.drawImage(sheet, 0, 0);
}

const toPixels = (p: Point[]) => p.map(([x, y]): Point => [ORIGIN.x + x * CELL, ORIGIN.y + y * CELL]);

export function drawFront(c: CanvasRenderingContext2D, layer: Layer, info: CardInfo, fonts: Fonts) {
  brushed(c, layer, info.gold);
  const p = pen(c, layer);
  const cut = info.gold ? GOLD_CUT : CUT;
  p.groove([[34, 34], [W - 34, 34], [W - 34, H - 34], [34, H - 34]], 2.5, cut);
  RINGS.forEach(([d, notch]) => p.groove(toPixels(boxWall(LETTER_BOX, d, notch)), 4, info.gold ? { ...GOLD_CUT, color: "#a87a30" } : { ...HOLE, color: "#3a3f47" }));
  for (const [x, y] of LETTERS) p.block(ORIGIN.x + x * CELL + 1.5, ORIGIN.y + y * CELL + 1.5, CELL - 3, CELL - 3, 5, info.gold ? GOLD : RAISED);

  c.textBaseline = "alphabetic";
  c.textAlign = "left";
  c.font = `300 42px ${fonts.display}`;
  p.write("After Dark", 92, 122, cut);
  // One stud for each secret: a hole until it is found, then gold.
  achievements.forEach((a, i) => {
    const x = W - 92 - 30 - (achievements.length - 1 - i) * 52;
    p.block(x - 4, 84, 38, 38, 19, HOLE);
    if (info.found.includes(a.id)) p.block(x, 88, 30, 30, 15, GOLD);
  });

  const quiet = info.gold ? { ...GOLD_CUT, color: "#d3ab66" } : { ...CUT, color: "#2b2f35" };
  c.font = `400 36px ${fonts.text}`;
  p.write("Player", 92, 900, quiet);
  c.textAlign = "right";
  p.write("Best reverse hunt", W - 92, 900, quiet);
  c.font = `500 60px ${fonts.text}`;
  p.write(`${info.score.toLocaleString("en-IN")} points`, W - 92, 974, cut);
  c.textAlign = "left";
  p.write(info.name.trim() || "Anonymous hunter", 92, 974, cut, 900);
}

export function drawBack(c: CanvasRenderingContext2D, layer: Layer, info: CardInfo, fonts: Fonts) {
  brushed(c, layer, info.gold);
  const p = pen(c, layer);
  const cut = info.gold ? GOLD_CUT : CUT;
  p.groove([[34, 34], [W - 34, 34], [W - 34, H - 34], [34, H - 34]], 2.5, cut);
  c.textBaseline = "alphabetic";
  c.textAlign = "left";
  c.font = `300 42px ${fonts.display}`;
  p.write("Six secrets", 92, 150, cut);
  achievements.forEach((a, i) => {
    const got = info.found.includes(a.id);
    const x = i % 2 ? W / 2 + 26 : 92;
    const y = 270 + Math.floor(i / 2) * 226;
    p.block(x, y - 41, 40, 40, 20, HOLE);
    if (got) p.block(x + 4, y - 37, 32, 32, 16, GOLD);
    c.font = `500 60px ${fonts.text}`;
    p.write(got ? a.title : "Not found yet", x + 68, y, got ? cut : { ...CUT, color: "#2b2f35" });
    c.font = `400 41px ${fonts.text}`;
    wrap(c, a.hint, W / 2 - 186).forEach((row, k) => p.write(row, x + 68, y + 58 + k * 50, info.gold ? { ...GOLD_CUT, color: "#d9dde3" } : { ...CUT, color: "#2b2f35" }));
  });
  c.font = `400 42px ${fonts.text}`;
  p.write("herw.in", 92, H - 92, cut);
  c.textAlign = "right";
  p.write(`${info.found.length} of ${achievements.length} found`, W - 92, H - 92, cut);
  c.textAlign = "left";
}

function wrap(c: CanvasRenderingContext2D, text: string, most: number) {
  const rows = [""];
  for (const word of text.split(" ")) {
    const next = `${rows[rows.length - 1]} ${word}`.trim();
    if (c.measureText(next).width > most) rows.push(word);
    else rows[rows.length - 1] = next;
  }
  return rows;
}
