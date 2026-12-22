"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import Image from "next/image";
import still from "@/assets/kadalcast.webp";
import { kadalcast } from "@/content/site";
import type { SeaSummary } from "@/lib/sea";
import { HEAT_CSS } from "./legend";

const PLACES = ["Malpe", "Mumbai", "Kochi", "Muscat"];
const lastYear = kadalcast.firstYear + kadalcast.days.length - 1;
const CHART = [String(kadalcast.firstYear), String(lastYear), `${Math.round(kadalcast.days.at(-1)!)} days`];
const mean = (list: number[]) => Math.round(list.reduce((a, b) => a + b, 0) / list.length);
const before = mean(kadalcast.days.slice(0, 10));
const now = mean(kadalcast.days.slice(-10));

const longDate = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

/** One digit on a drum that rolls to its value. */
function Drum({ digit }: { digit: number }) {
  return (
    <span className="relative inline-block h-[1em] overflow-hidden align-top leading-none">
      <span className="invisible">0</span>
      <span
        className="absolute inset-x-0 top-0 motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]"
        style={{ transform: `translateY(${-digit}em)` }}
      >
        {Array.from({ length: 10 }, (_, d) => (
          <span key={d} className="block h-[1em] text-center leading-none">
            {d}
          </span>
        ))}
      </span>
    </span>
  );
}

export function KadalStory({ summary }: { summary: SeaSummary }) {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labelRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const readoutRef = useRef<HTMLSpanElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const introRef = useRef<HTMLDivElement>(null);
  const [day, setDay] = useState(13);
  const [state, setState] = useState<"idle" | "ready" | "off">("idle");

  // The scene is heavy, so it is only fetched and built once the visitor gets close.
  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    const abort = new AbortController();
    let dispose: (() => void) | undefined;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        import("./engine")
          .then(({ createSea }) =>
            createSea(
              section,
              stage,
              canvas,
              {
                labels: labelRefs.current,
                readout: readoutRef.current,
                veil: veilRef.current,
                intro: introRef.current,
                onDay: setDay,
              },
              kadalcast.days,
              abort.signal,
            ),
          )
          .then((d) => {
            if (abort.signal.aborted) return d?.();
            if (d) dispose = d;
            setState(d ? "ready" : "off");
          })
          .catch(() => !abort.signal.aborted && setState("off"));
      },
      { rootMargin: "120% 0px" },
    );
    io.observe(section);
    return () => {
      abort.abort();
      io.disconnect();
      dispose?.();
    };
  }, []);

  const chance = Math.round(summary.chance[day] * 100);
  const at = (d: number) => `${Math.round(summary.chance[d] * 100)}%`;

  return (
    <article ref={sectionRef} id="kadalcast" aria-labelledby="kadalcast-title" data-state={state} className="kadal">
      <div
        ref={stageRef}
        className={`kadal-stage transition-opacity duration-700 ${state === "ready" ? "opacity-100" : "opacity-0"}`}
        aria-hidden="true"
      >
        <canvas ref={canvasRef} className="absolute inset-0 size-full" />
        <div ref={veilRef} className="kadal-veil" />
        {[...PLACES, ...CHART].map((name, i) => (
          <span
            key={name}
            ref={(el) => void (labelRefs.current[i] = el)}
            className={`pointer-events-none absolute top-0 left-0 whitespace-nowrap text-ink opacity-0 [text-shadow:0_0_8px_var(--paper),0_0_3px_var(--paper)] ${
              i < PLACES.length
                ? "pl-2.5 text-[13px] font-medium max-sm:text-xs"
                : i === PLACES.length + 2
                  ? "-ml-10 text-base font-semibold text-signal-ink"
                  : "-ml-4 text-sm tabular-nums text-ink-soft"
            }`}
          >
            {name}
          </span>
        ))}
        <span
          ref={readoutRef}
          className="glass-panel pointer-events-none absolute top-0 left-0 rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap tabular-nums opacity-0"
        />
      </div>

      {state === "off" && (
        <Image
          src={still}
          alt="The Arabian Sea built from thousands of blocks, glowing orange where a marine heatwave is likely. Muscat, Mumbai, Malpe and Kochi are marked along the coast."
          sizes="(min-width: 1152px) 1104px, 100vw"
          className="mx-auto mt-10 h-auto w-full max-w-[69rem]"
        />
      )}

      <div className="kadal-copy">
        <div className="kadal-panel kadal-open">
          <div ref={introRef}>
            <h3 id="kadalcast-title" className="font-display text-[2rem] leading-none font-extralight uppercase sm:text-6xl">
              {kadalcast.name}
            </h3>
            <p className="mt-5 max-w-[50ch] text-base leading-relaxed text-ink-soft sm:text-lg">{kadalcast.intro}</p>
          </div>
        </div>

        <div className="kadal-panel">
          <div>
            <h4 className="font-display text-2xl leading-tight font-light uppercase sm:text-4xl">9,145 squares of sea</h4>
            <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-ink-soft sm:text-lg">
              Each block is 25 km of water. The higher it stands, the further the sea is above its normal temperature. The hotter
              its colour, the likelier a heatwave. This is the forecast from{" "}
              <time dateTime={summary.issued}>{shortDate.format(new Date(summary.issued))}</time>.
            </p>
            <div className="mt-6 max-w-72">
              <div className="h-2 rounded-full" style={{ background: HEAT_CSS }} />
              <div className="mt-2 flex justify-between text-sm text-ink-soft">
                <span>0%</span>
                <span>Chance of a heatwave</span>
                <span>100%</span>
              </div>
            </div>
          </div>
        </div>

        <div className="kadal-track kadal-days">
          <div className="kadal-panel">
            <div>
              <p className="sr-only">
                Chance of heatwave conditions on the Karnataka shelf: {at(0)} tomorrow, {at(13)} in two weeks, {at(27)} in four
                weeks.
              </p>
              <div aria-hidden="true">
                <p className="font-display flex text-[5.2rem] leading-none font-extralight tabular-nums sm:text-[9.5rem]">
                  <Drum digit={Math.floor(chance / 10) % 10} />
                  <Drum digit={chance % 10} />
                  <span className="text-[0.55em] leading-none">%</span>
                </p>
                <p className="mt-5 max-w-[34ch] text-lg leading-snug sm:text-2xl">chance of a heatwave off the Karnataka coast</p>
                <p className="mt-3 text-ink-soft tabular-nums">{longDate.format(new Date(summary.dates[day]))}</p>
                <div className="mt-6 flex h-12 max-w-80 items-end gap-[3px]">
                  {summary.chance.map((c, i) => (
                    <span
                      key={i}
                      className={`flex-1 origin-bottom rounded-[2px] motion-safe:transition-[transform,background-color] motion-safe:duration-300 ${i === day ? "scale-y-110 bg-ink" : i < day ? "bg-signal" : "bg-grid"}`}
                      style={{ height: `${c * 92}%` }}
                    />
                  ))}
                </div>
                <div className="mt-2 flex max-w-80 justify-between text-sm text-ink-soft">
                  <span>Tomorrow</span>
                  <span>4 weeks</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="kadal-track kadal-chart">
          <div className="kadal-panel">
            <div>
              <div className="kadal-lead">
                <h4 className="font-display text-2xl leading-tight font-light uppercase sm:text-4xl">
                  {before} days a year became {now}
                </h4>
                <p className="mt-5 max-w-[42ch] text-base leading-relaxed text-ink-soft sm:text-lg">
                  The same blocks, stacked by year: every heatwave day off Karnataka since {kadalcast.firstYear}. The first ten
                  years averaged {before}, the last ten {now}.
                </p>
              </div>
              <div className="kadal-facts">
                <dl className="mt-6 max-w-[44ch] space-y-4">
                  {kadalcast.facts.map((f) => (
                    <div key={f.title}>
                      <dt className="font-semibold">{f.title}</dt>
                      <dd className="mt-0.5 leading-relaxed text-ink-soft">{f.body}</dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                  {kadalcast.links.map((l) => (
                    <a
                      key={l.href}
                      href={l.href}
                      className="group inline-flex min-h-11 items-center gap-1.5 font-semibold text-pen-ink underline-offset-4 hover:underline"
                    >
                      {l.label}
                      <ArrowUpRight
                        size={18}
                        aria-hidden="true"
                        className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      />
                    </a>
                  ))}
                  <span className="text-sm text-ink-soft">{kadalcast.stack.join(", ")}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
