"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useExperience } from "@/components/experience/Experience";
import { Title } from "@/components/Title";
import { skillGraph } from "@/content/site";

const PROJECTS = skillGraph.projects;
// The same order as the scene: most used first.
const SKILLS = [...new Set(PROJECTS.flatMap((p) => p.skills))]
  .map((name) => ({ name, used: PROJECTS.filter((p) => p.skills.includes(name)).length }))
  .sort((a, b) => b.used - a.used);

type Scene = { pick: (p: number) => void; point: (k: number) => void; dispose: () => void };

export function SkillSpace() {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const labels = useRef<(HTMLElement | null)[]>([]);
  const scene = useRef<Scene | null>(null);
  const [show, setShow] = useState(0);
  const [gl, setGl] = useState(true);
  const { play } = useExperience();

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!section || !stage || !canvas) return;
    let gone = false;
    let asked = false;
    const open = () => {
      if (asked || gone) return;
      asked = true;
      io.disconnect();
      import("./scene")
        .then(({ createSkills }) => {
          if (gone) return;
          scene.current = createSkills(section, stage, canvas, { labels: labels.current, onShow: setShow });
          setGl(!!scene.current);
        })
        .catch(() => !gone && setGl(false));
    };
    const io = new IntersectionObserver(([e]) => e.isIntersecting && open(), { rootMargin: "80% 0px" });
    io.observe(section);
    // Opening a 3D canvas takes a moment. On computers do it while the page is quiet, not in the middle of a scroll.
    const early = window.matchMedia("(pointer: fine)").matches ? window.setTimeout(open, 1500) : 0;
    return () => {
      gone = true;
      window.clearTimeout(early);
      io.disconnect();
      scene.current?.dispose();
      scene.current = null;
    };
  }, []);

  const project = PROJECTS[show];

  return (
    <section ref={sectionRef} id="skills" aria-labelledby="skills-title" className="relative overflow-hidden pt-24 sm:pt-20">
      <div className="page grid items-end gap-x-14 gap-y-6 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <Title id="skills-title" lines={["What I work with"]} className="font-display text-[1.7rem] leading-[1.1] tracking-[0.01em] uppercase sm:text-5xl" />
          <p className="mt-4 max-w-[52ch] text-base leading-relaxed text-ink-soft sm:text-lg">
            Every stack is a tool. The more projects I&apos;ve used it in, the taller it stands.
            {gl && " Pick a project to see what it runs on."}
          </p>
        </div>
        {gl && (
          <p className="min-h-[3.5rem] text-lg leading-relaxed" aria-live="polite">
            <Link href={project.href} className="font-semibold underline-offset-4 hover:underline">
              {project.id}
            </Link>
            <span className="block text-ink-soft">{project.line}</span>
          </p>
        )}
      </div>

      <div ref={stageRef} className={`relative mt-4 h-[clamp(40rem,188vw,54rem)] min-[860px]:h-[clamp(28rem,calc(100dvh-14.5rem),60rem)] ${gl ? "" : "hidden"}`}>
        <div aria-hidden="true" className="melt-y absolute inset-0 [--melt:4.5rem]">
          <canvas ref={canvasRef} className="absolute inset-0 size-full" />
        </div>
        {PROJECTS.map((p, i) => (
          <button
            key={p.id}
            ref={(el) => void (labels.current[i] = el)}
            type="button"
            aria-pressed={i === show}
            onClick={() => {
              scene.current?.pick(i);
              play("tick");
            }}
            onPointerEnter={(e) => e.pointerType === "mouse" && scene.current?.pick(i)}
            className="skill-project font-display"
          >
            {p.short ?? p.id}
          </button>
        ))}
        {SKILLS.map((s, k) => (
          <button
            key={s.name}
            ref={(el) => void (labels.current[PROJECTS.length + k] = el)}
            type="button"
            aria-label={`${s.name}, used in ${PROJECTS.filter((p) => p.skills.includes(s.name)).map((p) => p.id).join(", ")}`}
            onFocus={() => scene.current?.point(k)}
            onBlur={() => scene.current?.point(-1)}
            onPointerEnter={(e) => e.pointerType === "mouse" && scene.current?.point(k)}
            onPointerLeave={() => scene.current?.point(-1)}
            className="skill-name"
          >
            {s.name}
          </button>
        ))}
      </div>

      {!gl && (
        <ul className="page mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {PROJECTS.map((p) => (
            <li key={p.id} className="glass-panel rounded-[14px] p-5">
              <p className="font-display uppercase">{p.id}</p>
              <p className="mt-2 text-ink-soft">{p.skills.join(", ")}</p>
            </li>
          ))}
        </ul>
      )}

      <p className="page pt-6 pb-16 leading-relaxed text-ink-soft">
        <span className="font-semibold text-ink">Next up:</span> Bayesian belief states for NeuroPath, and my first hackathon.
      </p>
    </section>
  );
}
