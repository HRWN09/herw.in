import { ViewTransition } from "react";
import Link from "next/link";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { doors, type DoorId } from "./projects/doors";
import { Trailer } from "./projects/Trailer";

/** The end of a project page: a trailer of the next project, and a button to open it. */
export function NextDoor({ to }: { to: DoorId }) {
  const d = doors.find((x) => x.id === to)!;
  return (
    <section id="next" aria-label="Next project" className="page mt-24 mb-16 sm:mt-32">
      <Link href={`/${d.id}`} className="next-card group">
        <span className="next-words">
          <span className="text-lg text-ink-soft">Next project</span>
          <ViewTransition name={`title-${d.id}`} share="morph" default="none">
            <span role="heading" aria-level={2} className="next-title font-display block w-fit leading-none font-extralight whitespace-nowrap uppercase">
              {d.name}
            </span>
          </ViewTransition>
          <span className="block max-w-[32ch] text-lg leading-relaxed text-ink/80">{d.line}</span>
          <span className="next-go glass-signal">
            Open {d.name}
            <span className="grid size-10 place-items-center rounded-full bg-white text-[#0b0f14]">
              <ArrowUpRight size={20} aria-hidden="true" />
            </span>
          </span>
        </span>
        <Trailer src={`/trailers/${d.id}.mp4`} poster={d.poster} />
      </Link>
    </section>
  );
}
