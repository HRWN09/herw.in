import Link from "next/link";
import { FileText } from "@phosphor-icons/react/dist/ssr";
import { profile } from "@/content/site";
import { Title } from "@/components/Title";

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="bg-sheet">
      <div className="page grid gap-x-14 gap-y-8 pt-24 pb-20 sm:pt-32 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <Title id="about-title" lines={["Herwin", "Ian Quadras"]} className="font-display text-[2rem] leading-[1.08] uppercase sm:text-6xl xl:text-7xl 2xl:text-[5.4rem]" />
          <p className="mt-6 text-lg text-ink-soft">B.Tech in AI &amp; Data Science at NMAM Institute of Technology, 2024 to 2028</p>
        </div>
        <div>
          <p className="max-w-[46ch] text-xl leading-relaxed sm:text-2xl sm:leading-relaxed">I like turning algorithms into things you can try. The orange dot above is one: it hunts your cursor with A*. Lately I&apos;ve been teaching models to forecast heatwaves in the Arabian Sea.</p>
          <p className="mt-5 max-w-[50ch] text-lg leading-relaxed text-ink-soft">
            In June and July 2026 I interned at CGI in Bengaluru, on models that flag failing equipment early. Now I&apos;m looking for my next AI or ML internship, and I take on freelance work.
          </p>
          <nav aria-label="Profile" className="mt-8 flex flex-wrap items-center gap-5">
            <Link href="/resume" className="glass-signal inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold">
              <FileText size={19} weight="bold" aria-hidden="true" />
              See my résumé
            </Link>
            <a href={profile.linkedin} className="text-pen-ink hover:underline">LinkedIn ↗</a>
            <a href={profile.github} className="text-pen-ink hover:underline">GitHub ↗</a>
          </nav>
        </div>
      </div>
    </section>
  );
}
