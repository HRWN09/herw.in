"use client";

import { profile, kadalcast, neuropath, vetdiagno } from "@/content/site";
import { Title } from "@/components/Title";

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="cv bg-sheet">
      <div className="page grid gap-x-14 gap-y-8 pt-24 pb-20 sm:pt-32 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <Title id="about-title" lines={["Herwin", "Ian Quadras"]} className="font-display text-[2rem] leading-[1.08] uppercase sm:text-6xl xl:text-7xl 2xl:text-[5.4rem]" />
          <p className="mt-6 text-lg text-ink-soft">B.Tech in AI &amp; Data Science at NMAM Institute of Technology, 2024 to 2028</p>
        </div>
        <div>
          <p className="max-w-[46ch] text-xl leading-relaxed sm:text-2xl sm:leading-relaxed print:hidden">I like turning algorithms into things you can try. The orange dot above is one: it hunts your cursor with A*. Lately I&apos;ve been teaching models to forecast heatwaves in the Arabian Sea.</p>
          <nav aria-label="Profile" className="mt-8 flex flex-wrap items-center gap-5">
            <button className="glass-signal min-h-12 rounded-full px-5 font-semibold" onClick={() => window.print()}>Print / save résumé</button>
            <a href={profile.linkedin} className="text-pen-ink hover:underline">LinkedIn ↗</a>
            <a href={profile.github} className="text-pen-ink hover:underline">GitHub ↗</a>
          </nav>
        </div>
        <div className="hidden print:block">
          <p className="mb-3">I build interactive web applications and machine learning tools with Python and TypeScript.</p>
          <p>{profile.email} · github.com/{profile.githubHandle} · herw.in</p>
          <h3 className="mt-6 text-xl font-bold">Selected projects</h3>
          <article className="mt-4">
            <h4 className="font-bold">{kadalcast.name}</h4>
            <p>Forecasts marine heatwaves in the Arabian Sea up to 28 days ahead from 45 years of NOAA satellite data.</p>
            <p>Two weeks out it scores 0.44 on Brier skill, versus 0.30 for LightGBM. Runs daily on GitHub Actions.</p>
            <p>{kadalcast.stack.join(" · ")}</p>
            <p>{kadalcast.links[0].href}</p>
          </article>
          <article className="mt-4">
            <h4 className="font-bold">herw.in</h4>
            <p>Built a real-time A* chase and an interactive comparison of four pathfinding algorithms.</p>
            <p>Next.js · TypeScript · Three.js · Tailwind CSS</p>
            <p>https://github.com/HRWN09/herw.in</p>
          </article>
          {[neuropath, vetdiagno].map(project => (
            <article key={project.name} className="mt-4">
              <h4 className="font-bold">{project.name}</h4>
              <p>{project.tagline}</p>
              {project.name === neuropath.name && <p>On an unseen benchmark, learned A* expanded 137 nodes versus 973 for Dijkstra at equal path cost.</p>}
              <p>{project.stack.join(" · ")}</p>
              <p>{project.links[0].href}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
