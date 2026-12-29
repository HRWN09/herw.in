import Link from "next/link";
import { FileText } from "@phosphor-icons/react/dist/ssr";
import { profile } from "@/content/site";
import { Title } from "@/components/Title";

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="bg-sheet">
      <div className="page grid gap-x-14 gap-y-8 pt-24 pb-20 sm:pt-32 lg:grid-cols-[1.3fr_1fr]">
        <div className="@container">
          {/* Sized by its column, so it always stays on two lines. */}
          <Title id="about-title" lines={["Models that", "see it coming"]} className="font-display text-[min(8.1cqi,5rem)] leading-[1.1] uppercase" />
          <p className="mt-6 text-lg text-ink-soft">B.Tech in AI &amp; Data Science at NMAM Institute of Technology, 2024 to 2028</p>
        </div>
        <div>
          <p className="max-w-[46ch] text-xl leading-relaxed sm:text-2xl sm:leading-relaxed">A heatwave in the Arabian Sea, four weeks out. A machine that is about to fail. An animal that can&apos;t say where it hurts. I like problems where an early warning helps someone.</p>
          <p className="mt-5 max-w-[50ch] text-lg leading-relaxed text-ink-soft">
            I build the model, then the app around it, so people can use it. In June and July 2026 I did that at CGI in Bengaluru as an intern. Now I&apos;m looking for my next AI or ML internship, and I take on freelance work.
          </p>
          <nav aria-label="Profile" className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-1">
            <Link href="/resume" className="glass-signal inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold max-[26rem]:px-4">
              <FileText size={19} weight="bold" aria-hidden="true" />
              See my résumé
            </Link>
            <a href={profile.linkedin} className="inline-flex min-h-12 items-center text-pen-ink underline-offset-4 hover:underline">LinkedIn</a>
            <a href={profile.github} className="inline-flex min-h-12 items-center text-pen-ink underline-offset-4 hover:underline">GitHub</a>
          </nav>
        </div>
      </div>
    </section>
  );
}
