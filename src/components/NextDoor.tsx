import { ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { doors, type DoorId } from "./projects/doors";

/** The end of a project page opens onto the next project. */
export function NextDoor({ to }: { to: DoorId }) {
  const d = doors.find((x) => x.id === to)!;
  return (
    <section id="next" aria-label="Next project" className="mt-24 sm:mt-32">
      <Link href={`/${d.id}`} className="door next-door group">
        <Image src={d.image} alt="" fill sizes="100vw" style={{ objectPosition: d.focus }} className="door-image" />
        <span className="door-text page !pb-14">
          <span className="block text-ink-soft">Next project</span>
          <ViewTransition name={`title-${d.id}`} share="morph" default="none">
            <span role="heading" aria-level={2} className="font-display mt-3 block w-fit text-[2rem] leading-none font-extralight uppercase sm:text-6xl">
              {d.name}
            </span>
          </ViewTransition>
          <span className="mt-4 block max-w-[40ch] text-lg leading-relaxed text-ink/80">{d.line}</span>
        </span>
      </Link>
    </section>
  );
}
