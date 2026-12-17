// Project months refer to public repository creation, not shipping dates.
const milestones = [
  ["2024", "NMAM Institute", "Started my B.Tech in AI and Data Science.", "#about"],
  ["Feb 2026", "VetDiagno", "Started VetDiagno to bring three ML models into one web app.", "#vetdiagno"],
  ["Sep 2026", "NeuroPath", "Started NeuroPath to test whether A* could explore fewer states.", "#neuropath"],
  ["Dec 2026", "herw.in", "Turned a pathfinding experiment into a playable portfolio.", "#lab"],
];

export function Journey() {
  return (
    <section aria-labelledby="journey-title" className="border-b border-grid bg-sheet">
      <div className="mx-auto max-w-6xl px-4 pb-14 sm:px-6">
        <h2 id="journey-title" className="mb-6 font-mono text-sm uppercase tracking-widest text-signal-ink">
          My journey
        </h2>
        <ol className="grid md:grid-cols-4">
          {milestones.map(([date, title, story, href]) => (
            <li key={title} className="relative ml-1 border-l border-grid last:border-transparent md:ml-0 md:border-t md:border-l-0">
              <a href={href} className="group block pb-6 pl-6 md:pt-6 md:pr-6 md:pb-0 md:pl-0">
                <span aria-hidden="true" className="absolute top-1 -left-1.5 size-3 rounded-full border-2 border-signal bg-sheet group-hover:bg-signal group-focus-visible:bg-signal md:-top-1.5 md:left-0" />
                <span className="font-mono text-sm text-pen-ink">{date}</span>
                <span className="mt-1 block text-xl font-semibold group-hover:underline">{title} <span aria-hidden="true" className="text-ink-soft">↗</span></span>
                <span className="mt-1 block max-w-[35ch] text-ink-soft">{story}</span>
              </a>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
