import Image from "next/image";
import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import { neuropath, vetdiagno, type ProjectLink } from "@/content/site";

function Stack({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-2" aria-label="Built with">
      {items.map((s) => (
        <li
          key={s}
          className="rounded-md border border-line px-2.5 py-1 font-mono text-xs text-muted"
        >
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
          className="group inline-flex min-h-11 items-center gap-1.5 text-[15px] font-medium text-fg underline-offset-4 hover:underline"
        >
          {l.label}
          <ArrowUpRight
            size={18}
           
            aria-hidden="true"
            className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
          />
        </a>
      ))}
    </div>
  );
}

function ResultBars() {
  const { title, note, bars } = neuropath.result;
  const max = Math.max(...bars.map((b) => b.value));
  return (
    <div>
      <h4 className="text-sm font-medium">{title}</h4>
      <ul className="mt-5 space-y-4">
        {bars.map((b) => (
          <li key={b.label}>
            <div className="flex items-baseline justify-between gap-4 text-sm">
              <span className={b.highlight ? "text-fg" : "text-muted"}>{b.label}</span>
              <span className={`font-mono ${b.highlight ? "text-accent" : "text-muted"}`}>
                {b.value}
              </span>
            </div>
            <div
              aria-hidden="true"
              className={`mt-2 h-2 rounded-full ${b.highlight ? "bg-accent" : "bg-muted/35"}`}
              style={{ width: `${(b.value / max) * 100}%` }}
            />
          </li>
        ))}
      </ul>
      <p className="mt-5 text-sm text-muted">{note}</p>
    </div>
  );
}

export function Projects() {
  return (
    <section id="work" aria-labelledby="work-title" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="work-title" className="reveal text-3xl font-medium tracking-tight sm:text-4xl">
          Projects
        </h2>

        {/* NeuroPath: the flagship gets the full width */}
        <article aria-labelledby="neuropath-title" className="mt-12">
          <div className="reveal overflow-hidden rounded-2xl border border-line bg-surface">
            <Image
              src={neuropath.image}
              alt={neuropath.imageAlt}
              placeholder="blur"
              sizes="(min-width: 1152px) 1104px, 100vw"
              className="h-auto w-full"
            />
          </div>
          <div className="mt-10 grid gap-12 lg:grid-cols-12">
            <div className="reveal lg:col-span-7">
              <h3 id="neuropath-title" className="text-2xl font-medium tracking-tight">
                {neuropath.name}
              </h3>
              <p className="mt-3 max-w-[60ch] text-lg leading-relaxed text-muted">
                {neuropath.tagline}
              </p>
              <ul className="mt-7 grid gap-x-8 gap-y-4 sm:grid-cols-2">
                {neuropath.points.map((p) => (
                  <li key={p} className="border-l-2 border-muted/40 pl-4 text-[15px] leading-relaxed">
                    {p}
                  </li>
                ))}
              </ul>
              <div className="mt-8 space-y-6">
                <Stack items={neuropath.stack} />
                <Links links={neuropath.links} />
              </div>
            </div>
            <div className="reveal rounded-2xl border border-line bg-surface p-6 lg:col-span-5 lg:self-start">
              <ResultBars />
            </div>
          </div>
        </article>

        {/* VetDiagno: text beside the screenshot */}
        <article
          aria-labelledby="vetdiagno-title"
          className="mt-24 grid items-center gap-10 sm:mt-32 lg:grid-cols-12 lg:gap-14"
        >
          <div className="reveal lg:col-span-5">
            <h3 id="vetdiagno-title" className="text-2xl font-medium tracking-tight">
              {vetdiagno.name}
            </h3>
            <p className="mt-3 text-lg leading-relaxed text-muted">{vetdiagno.tagline}</p>
            <dl className="mt-8 grid grid-cols-3 gap-4">
              {vetdiagno.facts.map((f) => (
                <div key={f.label}>
                  <dt className="sr-only">{f.label}</dt>
                  <dd>
                    <span className="block font-mono text-3xl font-medium">{f.value}</span>
                    <span className="mt-1 block text-sm leading-snug text-muted">{f.label}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="mt-8 space-y-3">
              {vetdiagno.points.map((p) => (
                <li key={p} className="border-l-2 border-muted/40 pl-4 text-[15px] leading-relaxed">
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-8 space-y-6">
              <Stack items={vetdiagno.stack} />
              <Links links={vetdiagno.links} />
            </div>
          </div>
          <div className="reveal overflow-hidden rounded-2xl border border-line bg-surface lg:col-span-7">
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
