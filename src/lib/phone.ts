import { cacheLife } from "next/cache";
import saved from "@/assets/phone/forecast.json";

// KadalCast's phone version reads one small file. It is made here from the forecast
// that KadalCast commits to its public repo every day.
const LATEST = "https://raw.githubusercontent.com/HRWN09/kadalcast/main/forecast_out/latest.json";
const LEVELS = ["none", "watch", "alert", "warning"];

type Site = { id: string; n: string; k: string; st: string; sst: number; a: number; thr: number; lvl: string; p: number[]; pa: number[] };
export type PhoneForecast = { v: number; issued: string; gen?: string; sites: Site[]; b: Record<string, { en: string; kn: string }> };

function text(v: unknown): string {
  if (typeof v !== "string" || v.length > 400) throw new Error("unexpected text");
  return v;
}
function number(v: unknown): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new Error("unexpected number");
  return v;
}
function percents(v: unknown): number[] {
  if (!Array.isArray(v) || v.length !== 28) throw new Error("expected 28 days");
  return v.map((x) => Math.round(100 * Math.min(1, Math.max(0, number(x)))));
}

/** Today's forecast for all harbours, or the copy saved with the site when GitHub can't be reached. */
export async function getPhoneForecast(): Promise<PhoneForecast> {
  "use cache";
  try {
    const res = await fetch(LATEST, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error(String(res.status));
    const d = await res.json();
    if (!/^\d{4}-\d\d-\d\d$/.test(d.issued)) throw new Error("unexpected date");
    const b: PhoneForecast["b"] = {};
    const sites = Object.entries(d.sites as Record<string, Record<string, unknown>>).map(([id, s]): Site => {
      if (!/^[a-z]+$/.test(id) || !LEVELS.includes(s.now_level as string)) throw new Error("unexpected harbour");
      b[id] = { en: text(d.bulletins[id].en), kn: text(d.bulletins[id].kn) };
      return {
        id,
        n: text(s.name),
        k: text(s.name_kn),
        st: text(s.state),
        sst: number(s.now_sst),
        a: number(s.now_ssta),
        thr: number(s.now_threshold_sst),
        lvl: s.now_level as string,
        p: percents(s.prob_mhw),
        pa: percents(s.prob_alert),
      };
    });
    if (!sites.length) throw new Error("no harbours");
    cacheLife("hours");
    return { v: 1, issued: d.issued, gen: text(d.generated_utc), sites, b };
  } catch {
    cacheLife("minutes");
    return saved;
  }
}

const NAMES: Record<string, string> = { none: "Normal / ಸಾಮಾನ್ಯ", watch: "Watch / ನಿಗಾ", alert: "Alert / ಎಚ್ಚರ", warning: "Warning / ಎಚ್ಚರಿಕೆ" };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** The Karnataka harbours as a plain table, for phones and browsers without JavaScript. */
export function phoneTable(d: PhoneForecast) {
  const rows = d.sites
    .filter((s) => s.st === "Karnataka")
    .map((s) => {
      const weeks = [0, 1, 2, 3].map((w) => Math.round(s.p.slice(7 * w, 7 * w + 7).reduce((a, x) => a + x, 0) / 7));
      return `<tr><td>${esc(s.n)}<br><small>${esc(s.k)}</small></td><td>${NAMES[s.lvl]}</td>${weeks.map((w) => `<td>${w}%</td>`).join("")}</tr>`;
    });
  return `<section class="card"><h2>Karnataka coast · ಕರ್ನಾಟಕ ಕರಾವಳಿ</h2><p class="k">Satellite data up to ${d.issued} · chance of heatwave conditions by week</p><table class="pre"><tr><th>Harbour</th><th>Now</th><th>W1</th><th>W2</th><th>W3</th><th>W4</th></tr>${rows.join("")}</table></section>`;
}
