import { ArrowDown, GithubLogo } from "@phosphor-icons/react/dist/ssr";
import { profile } from "@/content/site";
import { PathfinderDemo } from "./PathfinderDemo";

export function Hero() {
  return (
    <section
      id="top"
      className="mx-auto grid max-w-6xl items-center gap-12 px-4 pt-12 pb-20 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:gap-14 lg:pt-20 lg:pb-10"
    >
      <div className="min-w-0 max-w-xl">
        <h1 className="rise text-4xl font-medium leading-[1.08] tracking-tight sm:text-5xl">
          I build AI from the algorithm up
        </h1>
        <p
          className="rise mt-6 max-w-[46ch] text-lg leading-relaxed text-muted"
          style={{ "--delay": "80ms" } as React.CSSProperties}
        >
          I&apos;m {profile.shortName}, a developer from {profile.location}. I write search
          algorithms, train ML models and ship the apps around them.
        </p>
        <div
          className="rise mt-9 flex flex-wrap items-center gap-3"
          style={{ "--delay": "160ms" } as React.CSSProperties}
        >
          <a
            href="#work"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-6 text-[15px] font-medium text-accent-fg transition-transform hover:-translate-y-px active:translate-y-0 active:scale-[0.98]"
          >
            See my work
            <ArrowDown size={18} aria-hidden="true" />
          </a>
          <a
            href={profile.github}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line px-6 text-[15px] font-medium transition-colors hover:bg-surface-2"
          >
            <GithubLogo size={18} aria-hidden="true" />
            GitHub
          </a>
        </div>
      </div>

      <div className="rise min-w-0" style={{ "--delay": "240ms" } as React.CSSProperties}>
        <PathfinderDemo />
      </div>
    </section>
  );
}
