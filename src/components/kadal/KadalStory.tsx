"use client";

import { useState } from "react";
import still from "@/assets/kadalcast.webp";
import { Story, StoryTitle, storyHeading, storyText, Track, type StoryLabel } from "@/components/story/Story";
import { StoryFacts } from "@/components/story/StoryFacts";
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

const LABELS: StoryLabel[] = [
  ...PLACES.map((name) => ({ name, className: "pl-2.5 text-[13px] font-medium max-sm:text-xs" })),
  { name: CHART[0], className: "-ml-4 text-sm tabular-nums text-ink-soft" },
  { name: CHART[1], className: "-ml-4 text-sm tabular-nums text-ink-soft" },
  { name: CHART[2], className: "-ml-10 text-base font-semibold text-signal-ink" },
];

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
  const [day, setDay] = useState(13);
  const chance = Math.round(summary.chance[day] * 100);
  const at = (d: number) => `${Math.round(summary.chance[d] * 100)}%`;

  return (
    <Story
      id="kadalcast"
      labels={LABELS}
      still={still}
      stillAlt="The Arabian Sea built from thousands of blocks, glowing orange where a marine heatwave is likely. Muscat, Mumbai, Malpe and Kochi are marked along the coast."
      load={({ section, stage, canvas, ui, signal }) =>
        import("./engine").then(({ createSea }) => createSea(section, stage, canvas, { ...ui, onDay: setDay }, kadalcast.days, signal))
      }
      title={
        <StoryTitle id="kadalcast" name={kadalcast.name}>
          {kadalcast.intro}
        </StoryTitle>
      }
    >
      <div className="story-panel">
        <div>
          <h2 className={storyHeading}>9,145 squares of sea</h2>
          <p className={storyText}>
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

      <Track len="200dvh" gap="20dvh">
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
      </Track>

      <Track len="170dvh" end>
        <div className="story-lead">
          <h2 className={storyHeading}>
            {before} days a year became {now}
          </h2>
          <p className={storyText}>
            The same blocks, stacked by year: every heatwave day off Karnataka since {kadalcast.firstYear}. The first ten years
            averaged {before}, the last ten {now}.
          </p>
        </div>
        <StoryFacts facts={kadalcast.facts} links={kadalcast.links} stack={kadalcast.stack} />
      </Track>
    </Story>
  );
}
