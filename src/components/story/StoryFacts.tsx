import { ArrowUpRight } from "@phosphor-icons/react/dist/ssr";
import type { ProjectLink } from "@/content/site";

/** What to know about a project, with its links and tools, at the end of its story. */
export function StoryFacts({ facts, links, stack }: { facts: { title: string; body: string }[]; links: ProjectLink[]; stack: string[] }) {
  return (
    <div className="story-facts">
      <dl className="mt-6 max-w-[44ch] space-y-4">
        {facts.map((f) => (
          <div key={f.title}>
            <dt className="font-semibold">{f.title}</dt>
            <dd className="mt-0.5 leading-relaxed text-ink-soft">{f.body}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {links.map((l) => (
          <a key={l.href} href={l.href} className="group inline-flex min-h-11 items-center gap-1.5 font-semibold text-pen-ink underline-offset-4 hover:underline">
            {l.label}
            <ArrowUpRight size={18} aria-hidden="true" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </a>
        ))}
        <span className="text-sm text-ink-soft">{stack.join(", ")}</span>
      </div>
    </div>
  );
}
