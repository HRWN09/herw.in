import { gzipSync, inflateRawSync } from "node:zlib";
import { cacheLife } from "next/cache";
import { kadalcast } from "@/content/site";

// KadalCast commits a fresh forecast to its public repo every day. The site reads
// that file, so the 3D sea shows the current forecast without a redeploy.
const RAW = "https://raw.githubusercontent.com/HRWN09/kadalcast/main/forecast_out/";
const SIZE = 112; // the forecast grid is 112 x 112 cells of 0.25 degrees

/** Forecast leads (days ahead) sent to the browser; it blends between them. */
const LEADS = [1, 4, 7, 10, 13, 16, 19, 22, 25, 28];

export type SeaSummary = { issued: string; dates: string[]; chance: number[] };

/** The Karnataka shelf numbers behind the counter. Falls back to the saved forecast. */
export async function getSeaSummary(): Promise<SeaSummary> {
  "use cache";
  try {
    const res = await fetch(RAW + "latest.json", { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    const chance: unknown = d.regions?.karnataka_coast?.mean_prob_mhw;
    const dates: unknown = d.target_dates;
    const ok =
      typeof d.issued === "string" &&
      /^\d{4}-\d\d-\d\d$/.test(d.issued) &&
      Array.isArray(chance) &&
      Array.isArray(dates) &&
      chance.length === 28 &&
      dates.length === 28 &&
      chance.every((v) => typeof v === "number" && v >= 0 && v <= 1) &&
      dates.every((v) => typeof v === "string" && Number.isFinite(Date.parse(v)));
    if (!ok) throw new Error("unexpected forecast format");
    cacheLife("hours");
    return { issued: d.issued, dates: dates as string[], chance: chance as number[] };
  } catch {
    cacheLife("minutes");
    return kadalcast.snapshot;
  }
}

/** Reads the named arrays out of a NumPy .npz (a zip of .npy files). */
function readNpz(file: Buffer, wanted: string[]) {
  let end = file.length - 22;
  while (end >= 0 && file.readUInt32LE(end) !== 0x06054b50) end--;
  if (end < 0) throw new Error("not a zip");
  const out = new Map<string, Buffer>();
  let p = file.readUInt32LE(end + 16);
  for (let n = file.readUInt16LE(end + 10); n > 0; n--) {
    const method = file.readUInt16LE(p + 10);
    const packed = file.readUInt32LE(p + 20);
    const nameLen = file.readUInt16LE(p + 28);
    const name = file.toString("latin1", p + 46, p + 46 + nameLen).replace(/\.npy$/, "");
    if (wanted.includes(name)) {
      const local = file.readUInt32LE(p + 42);
      const from = local + 30 + file.readUInt16LE(local + 26) + file.readUInt16LE(local + 28);
      const raw = file.subarray(from, from + packed);
      const npy = method === 8 ? inflateRawSync(raw, { maxOutputLength: 8_000_000 }) : raw;
      out.set(name, npy.subarray(10 + npy.readUInt16LE(8))); // skip the v1 .npy header
    }
    p += 46 + nameLen + file.readUInt16LE(p + 30) + file.readUInt16LE(p + 32);
  }
  return out;
}

function half(h: number) {
  const s = h & 0x8000 ? -1 : 1;
  const e = (h >> 10) & 31;
  const m = h & 1023;
  if (e === 0) return s * m * 2 ** -24;
  if (e === 31) return NaN;
  return s * (1 + m / 1024) * 2 ** (e - 15);
}

/**
 * The forecast grid packed for the browser (gzip):
 *   10 bytes issue date, land mask (1 byte per cell, row 0 = south), then per lead the
 *   heatwave chance and the temperature anomaly of every sea cell as bytes, each stored
 *   as the change since the previous lead (which compresses far better).
 */
export async function getSeaField(): Promise<Uint8Array | null> {
  "use cache";
  try {
    const res = await fetch(RAW + "latest_grids.npz", { signal: AbortSignal.timeout(12000) });
    if (!res.ok) throw new Error(String(res.status));
    const z = readNpz(Buffer.from(await res.arrayBuffer()), ["p_mhw", "mu", "land", "issued"]);
    const p = z.get("p_mhw");
    const mu = z.get("mu");
    const land = z.get("land");
    const issued = z.get("issued");
    const cells = SIZE * SIZE;
    if (!p || !mu || !land || !issued || land.length < cells || p.length < 28 * cells * 2) throw new Error("missing arrays");

    const sea: number[] = [];
    for (let i = 0; i < cells; i++) if (!land[i]) sea.push(i);
    const body = new Uint8Array(10 + cells + sea.length * LEADS.length * 2);
    for (let i = 0; i < 10; i++) body[i] = issued[i * 4]; // NumPy unicode: 4 bytes per letter
    body.set(land.subarray(0, cells), 10);
    let o = 10 + cells;
    for (const [grid, toByte] of [
      [p, (v: number) => v * 255],
      [mu, (v: number) => ((v + 2) / 5) * 255],
    ] as const) {
      const before = new Uint8Array(sea.length);
      for (const lead of LEADS)
        sea.forEach((cell, k) => {
          const v = half(grid.readUInt16LE(((lead - 1) * cells + cell) * 2));
          const b = Math.max(0, Math.min(255, Math.round(toByte(Number.isFinite(v) ? v : 0))));
          body[o++] = b - before[k];
          before[k] = b;
        });
    }
    cacheLife("hours");
    return new Uint8Array(gzipSync(body, { level: 9 }));
  } catch {
    cacheLife("minutes");
    return null;
  }
}
