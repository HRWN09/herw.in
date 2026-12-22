"use client";

import { useRef } from "react";
import still from "@/assets/projects/vetdiagno-story.webp";
import { vetdiagno } from "@/content/site";
import { Story, StoryTitle, storyHeading, storyText, Track, type StoryLabel } from "./Story";
import { StoryFacts } from "./StoryFacts";

const LABELS: StoryLabel[] = [
  ...vetdiagno.herd.map(([name, n]) => ({ name: `${name} ${n}`, className: "-ml-7 text-sm font-medium tabular-nums max-sm:text-xs" })),
  ...vetdiagno.belief.map(([name, share], i) => ({
    name: `${share} ${name}`,
    className: i ? "-ml-12 text-sm text-ink-soft max-sm:text-xs" : "-ml-16 text-lg font-semibold text-[#8ff0d6] max-sm:text-sm",
  })),
];

export function VetStory() {
  const rightRef = useRef<HTMLSpanElement>(null);
  const { patient } = vetdiagno;

  return (
    <Story
      id="vetdiagno"
      labels={LABELS}
      still={still}
      stillAlt="A building made of blocks. Of its 86 front windows, the 62 that VetDiagno diagnosed correctly are lit."
      open="120dvh"
      load={({ section, stage, canvas, ui }) =>
        import("./vetdiagno").then(({ createVetDiagno }) => createVetDiagno(section, stage, canvas, ui, { right: rightRef.current }))
      }
      title={
        <StoryTitle id="vetdiagno" name={vetdiagno.name}>
          {vetdiagno.intro}
        </StoryTitle>
      }
    >
      <Track len="170dvh">
        <h2 className={storyHeading}>431 animals, one block each</h2>
        <p className={storyText}>
          These are the records behind it. Each species is built from its own: 75 blocks of dog, 34 blocks of rabbit. That is not
          many, and it shows later.
        </p>
      </Track>

      <Track len="150dvh">
        <h2 className={storyHeading}>{patient.name}</h2>
        <p className={storyText}>
          {patient.signs} for {patient.since}, at {patient.temperature}. Three models vote on 28 diseases, and
          the blocks pile up where they agree. They say parvovirus, and they are right.
        </p>
      </Track>

      <Track len="180dvh" end>
        <div className="story-lead">
          <h2 className={storyHeading}>
            <span ref={rightRef} className="inline-block min-w-[2ch] tabular-nums">
              62
            </span>{" "}
            right out of 86
          </h2>
          <p className={storyText}>
            The exam: 86 animals it had never seen. A window lights up for every correct diagnosis and stays dark for every miss.
          </p>
        </div>
        <StoryFacts facts={vetdiagno.facts} links={vetdiagno.links} stack={vetdiagno.stack} />
      </Track>
    </Story>
  );
}
