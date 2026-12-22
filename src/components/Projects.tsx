import { KadalCast } from "./kadal/KadalCast";
import { VetWalkthrough } from "./ProjectDemos";
import { SearchField } from "./SearchField";
import Image from "next/image";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { neuropath, vetdiagno, type ProjectLink } from "@/content/site";
import { Title } from "@/components/Title";

function Stack({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Built with">
      {items.map((s) => (
        <li key={s} className="rounded-full border border-grid bg-sheet px-3 py-1 text-sm text-ink-soft">
          {s}
        </li>
      ))}
    </ul>
  );
}

function Links({ links }: { links: ProjectLink[] }) {
  return (
    <div className="flex flex-wrap gap-5">
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          className="group inline-flex min-h-11 items-center gap-1.5 font-semibold text-pen-ink underline-offset-4 hover:underline"
        >
          {l.label}
          <ArrowUpRight size={18} aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </a>
      ))}
    </div>
  );
}

export function Projects() {
  return (
    <section id="work" aria-labelledby="work-title" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <Title id="work-title" lines={["Things I've built"]} className="font-display text-[1.7rem] leading-[1.1] tracking-[0.01em] uppercase sm:text-5xl" />
      </div>

      <KadalCast />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <article id="neuropath" aria-labelledby="neuropath-title" className="mt-24 scroll-mt-24 sm:mt-32">
          <h3 id="neuropath-title" className="font-display text-2xl font-light tracking-[0.01em] uppercase sm:text-4xl">
            {neuropath.name}
          </h3>
          <p className="mt-4 max-w-[58ch] text-lg leading-relaxed text-ink-soft">{neuropath.tagline}</p>
          <div className="mt-10">
            <SearchField />
          </div>
          <div className="mt-14 grid items-center gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="overflow-hidden chamfer border border-grid bg-sheet lg:col-span-7">
              <Image
                src={neuropath.image}
                alt={neuropath.imageAlt}
                placeholder="blur"
                sizes="(min-width: 1152px) 640px, 100vw"
                className="h-auto w-full"
              />
            </div>
            <div className="lg:col-span-5">
              <ul className="space-y-4">
                {neuropath.points.map((p) => (
                  <li key={p} className="border-l-2 border-pen pl-4 leading-relaxed">
                    {p}
                  </li>
                ))}
              </ul>
              <div className="mt-8 space-y-6">
                <Stack items={neuropath.stack} />
                <Links links={neuropath.links} />
              </div>
            </div>
          </div>
        </article>

        <article id="vetdiagno" aria-labelledby="vetdiagno-title" className="scroll-mt-24 mt-24 grid items-center gap-10 sm:mt-32 lg:grid-cols-12 lg:gap-14">
          <div className="lg:col-span-5">
            <h3 id="vetdiagno-title" className="font-display text-2xl font-light tracking-[0.01em] uppercase sm:text-4xl">
              {vetdiagno.name}
            </h3>
            <p className="mt-3 text-lg leading-relaxed text-ink-soft">{vetdiagno.tagline}</p>
            <dl className="mt-8 grid grid-cols-3 gap-4">
              {vetdiagno.facts.map((f) => (
                <div key={f.label}>
                  <dt className="sr-only">{f.label}</dt>
                  <dd>
                    <span className="block text-4xl font-bold">{f.value}</span>
                    <span className="mt-1 block text-sm leading-snug text-ink-soft">{f.label}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="mt-8 space-y-3">
              {vetdiagno.points.map((p) => (
                <li key={p} className="border-l-2 border-pen pl-4 leading-relaxed">
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-8 space-y-6">
              <Stack items={vetdiagno.stack} />
              <Links links={vetdiagno.links} />
              <VetWalkthrough />
            </div>
          </div>
          <div className="overflow-hidden chamfer border border-grid bg-sheet lg:col-span-7">
            <Image
              src={vetdiagno.image}
              alt={vetdiagno.imageAlt}
              placeholder="blur"
              sizes="(min-width: 1152px) 640px, 100vw"
              className="h-auto w-full"
            />
          </div>
        </article>
      </div>
    </section>
  );
}
