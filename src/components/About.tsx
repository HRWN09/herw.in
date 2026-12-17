"use client";

import { profile, neuropath, vetdiagno } from "@/content/site";

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="cv bg-sheet">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-2">
        <div>
          <p className="mb-4 font-mono text-sm uppercase tracking-widest text-signal-ink">About me / HRWN09</p>
          <h2 id="about-title" className="font-display text-2xl font-light uppercase sm:text-4xl">Herwin Ian Quadras</h2>
          <p className="mt-4 text-ink-soft">B.Tech in AI & Data Science · NMAM Institute of Technology · 2024–2028</p>
        </div>
        <div>
          <p className="max-w-[52ch] text-lg leading-relaxed print:hidden">I like turning algorithms into things you can try. The orange dot above is one example. In NeuroPath, I explored whether a model could help a search algorithm visit fewer states.</p>
          <nav aria-label="Profile" className="mt-6 flex flex-wrap items-center gap-5">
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
