import { SkillGraph } from "./SkillGraph";

export function Skills() {
  return (
    <section id="skills" aria-labelledby="skills-title" className="scroll-mt-16 py-20 sm:py-28">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-[0.9fr_1.1fr]">
        <div>
          <h2 id="skills-title" className="font-display text-[1.7rem] leading-[1.1] font-extralight tracking-[0.01em] uppercase sm:text-5xl">
            What I work with
          </h2>
          <div className="mt-5 max-w-[46ch] space-y-4 text-lg leading-relaxed text-ink-soft">
            <p>
              I like problems where an algorithm or a model does the interesting work, and then building everything around
              it: the data, the API and the interface people actually use.
            </p>
            <p>Drag the nodes. Each project pulls in the skills it used.</p>
            <p>
              <span className="font-semibold text-ink">Next up:</span> Bayesian belief states for NeuroPath, more DSA in
              Python, and my first hackathon.
            </p>
          </div>
        </div>
        <SkillGraph />
      </div>
    </section>
  );
}
