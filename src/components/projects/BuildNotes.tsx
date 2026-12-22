import { Title } from "@/components/Title";
import type { BuildStory } from "@/content/site";

/** The honest version of how a project got made. */
export function BuildNotes({ story }: { story: BuildStory }) {
  const { title, unit = "", bars } = story.chart;
  const most = Math.max(...bars.map((b) => b.value));
  const parts = [
    ["The hard part", story.hard],
    ["What went wrong", story.wrong],
    ["What I'd do next", story.next],
  ];
  return (
    <section id="built" aria-labelledby="built-title" className="page scroll-mt-10 pt-24 sm:pt-32">
      <Title id="built-title" lines={["How I built it"]} className="font-display text-[1.7rem] leading-[1.1] tracking-[0.01em] uppercase sm:text-5xl" />
      <div className="mt-10 grid gap-x-14 gap-y-12 lg:mt-14 lg:grid-cols-12">
        <dl className="lg:col-span-7">
          {parts.map(([name, text]) => (
            <div key={name} className="build-part">
              <dt className="text-xl font-semibold">{name}</dt>
              <dd className="mt-2 max-w-[62ch] text-lg leading-relaxed text-ink-soft">{text}</dd>
            </div>
          ))}
        </dl>
        <figure className="self-start lg:sticky lg:top-24 lg:col-span-5">
          <figcaption className="text-lg font-semibold">{title}</figcaption>
          <ul className="mt-6 space-y-5">
            {bars.map((b) => (
              <li key={b.label}>
                <span className="flex items-baseline justify-between gap-4">
                  <span className={b.highlight ? "" : "text-ink-soft"}>{b.label}</span>
                  <span className={`text-3xl font-semibold tabular-nums ${b.highlight ? "text-signal-ink" : ""}`}>
                    {b.value}
                    {unit}
                  </span>
                </span>
                <span aria-hidden="true" className="mt-2 block h-2.5 overflow-hidden rounded-full bg-grid">
                  <span className={`block h-full rounded-full ${b.highlight ? "bg-signal" : "bg-ink-soft"}`} style={{ width: `${(100 * b.value) / most}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </figure>
      </div>
    </section>
  );
}
