import { ViewTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { Title } from "@/components/Title";
import { doors } from "./projects/doors";

/** The three projects, side by side across the page. The one you point at opens up. */
export function Doors() {
  return (
    <section id="work" aria-labelledby="work-title" className="pt-20 sm:pt-16">
      <div className="page">
        <Title id="work-title" lines={["Things I've built"]} className="font-display text-[1.7rem] leading-[1.1] tracking-[0.01em] uppercase sm:text-5xl" />
      </div>
      <div className="doors page">
        {doors.map((d) => (
          <Link key={d.id} href={`/${d.id}`} className="door group">
            <Image src={d.image} alt="" fill sizes="(min-width: 900px) 60vw, 100vw" style={{ objectPosition: d.focus }} className="door-image" />
            <span className="door-text">
              <ViewTransition name={`title-${d.id}`} share="morph" default="none">
                <span role="heading" aria-level={3} className="font-display block w-fit text-2xl leading-none font-light uppercase sm:text-3xl 2xl:text-4xl">
                  {d.name}
                </span>
              </ViewTransition>
              <span className="mt-3 block max-w-[30ch] leading-relaxed text-ink/80">{d.line}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
