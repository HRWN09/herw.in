"use client";

import { useRef, useState } from "react";
import still from "@/assets/projects/neuropath-story.webp";
import { neuropath } from "@/content/site";
import { Story, StoryTitle, storyHeading, storyText, Track, type StoryLabel } from "./Story";
import { StoryFacts } from "./StoryFacts";

const RUNS = neuropath.result.bars;
const LABELS: StoryLabel[] = [
  { name: "Internet", className: "-ml-6 text-sm font-medium" },
  { name: "Target 1", className: "-ml-6 text-sm font-medium text-signal-ink" },
  { name: "Target 2", className: "-ml-6 text-sm font-medium text-signal-ink" },
  ...RUNS.map((r) => ({ name: String(r.value), className: "-ml-6 font-display text-2xl font-light max-sm:text-lg" })),
];

export function NeuroStory() {
  const [step, setStep] = useState(0);
  const [run, setRun] = useState(0);
  const countRef = useRef<HTMLSpanElement>(null);

  return (
    <Story
      id="neuropath"
      labels={LABELS}
      still={still}
      stillAlt="Three towers of blocks: 973 for Dijkstra, 312 for hand-written A*, and 137 for the learned version."
      open="120dvh"
      load={({ section, stage, canvas, ui }) =>
        import("./neuropath").then(({ createNeuroPath }) =>
          createNeuroPath(section, stage, canvas, ui, { count: countRef.current, step: setStep, run: setRun }),
        )
      }
      title={
        <StoryTitle id="neuropath" name={neuropath.name}>
          {neuropath.intro}
        </StoryTitle>
      }
    >
      <Track len="180dvh">
        <h2 className={storyHeading}>16 machines, one way in</h2>
        <p className={storyText}>
          A simulated company network. The orange light is an attacker taking the cheapest route from the internet to the two
          machines that matter.
        </p>
        <ol className="mt-6 space-y-1.5 max-md:hidden short:hidden">
          {neuropath.route.map((move, i) => (
            <li
              key={move}
              className={`flex gap-3 transition-colors duration-300 ${i + 1 === step ? "text-ink" : i + 1 < step ? "text-signal-ink" : "text-ink-soft/60"}`}
            >
              <span className="w-4 text-right tabular-nums">{i + 1}</span>
              {move}
            </li>
          ))}
        </ol>
        <p className="mt-5 min-h-[3.2em] font-medium md:hidden short:block" aria-hidden="true">
          {step ? `${step} of 8. ${neuropath.route[step - 1]}` : "Eight moves, starting at the internet"}
        </p>
      </Track>

      <Track len="270dvh">
        <p className="sr-only">
          {RUNS.map((r) => `${r.label} opened ${r.value} states.`).join(" ")} {neuropath.result.note}.
        </p>
        <div aria-hidden="true">
          <p className="font-display text-[5.2rem] leading-none font-extralight tabular-nums sm:text-[9rem]">
            <span ref={countRef}>0</span>
          </p>
          <div className="mt-5 grid">
            {neuropath.runs.map((r, i) => (
              <div key={r.title} className={`col-start-1 row-start-1 transition-opacity duration-300 ${i === run ? "opacity-100" : "opacity-0"}`}>
                <p className="max-w-[24ch] text-lg leading-snug sm:text-2xl">{r.title}</p>
                <p className="mt-3 max-w-[40ch] leading-relaxed text-ink-soft">{r.body}</p>
              </div>
            ))}
          </div>
        </div>
      </Track>

      <Track len="160dvh" end>
        <div className="story-lead">
          <h2 className={storyHeading}>Same answer, a seventh of the work</h2>
          <p className={storyText}>
            All three found the same cheapest route, at a cost of 15. Dijkstra opened {RUNS[0].value} states to be sure of it. The
            learned version needed {RUNS[2].value}.
          </p>
        </div>
        <StoryFacts facts={neuropath.facts} links={neuropath.links} stack={neuropath.stack} />
      </Track>
    </Story>
  );
}
