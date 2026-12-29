import type { Metadata } from "next";
import Link from "next/link";
import { House } from "@phosphor-icons/react/dist/ssr";
import { PageTurn } from "@/components/PageTurn";
import { Title } from "@/components/Title";

export const metadata: Metadata = { title: "Page not found" };

// A corner of maze: the walls, and the orange light's walk into the dead end.
const WALLS = "M1 1H319V199H81M1 1V199H41M41 41V159M41 41H121M81 81V199M81 81H161M161 1V121M121 121V159H241M201 41V121H279M201 41H279M279 41V199";

export default function NotFound() {
  return (
    <PageTurn>
      <section aria-labelledby="lost-title" className="page grid min-h-[88dvh] items-center gap-x-16 gap-y-12 pt-28 pb-16 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Title as="h1" id="lost-title" lines={["Dead end"]} className="font-display text-4xl leading-[1.05] tracking-[0.01em] uppercase sm:text-7xl" />
          <p className="mt-6 max-w-[40ch] text-lg leading-relaxed text-ink-soft">This page doesn&apos;t exist, or it has moved. Everything else is one step from the home page.</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/" className="glass-signal inline-flex min-h-12 items-center gap-2 rounded-full px-6 font-semibold">
              <House size={19} weight="bold" aria-hidden="true" />
              Go home
            </Link>
            <Link href="/#work" className="inline-flex min-h-12 items-center text-pen-ink hover:underline">See my projects</Link>
          </div>
        </div>
        <svg viewBox="0 0 320 200" aria-hidden="true" className="w-full max-w-2xl overflow-visible">
          <path d={WALLS} fill="none" stroke="var(--grid)" strokeWidth="2" />
          <path className="lost-path" pathLength="1" d="M61 219V61H141" fill="none" stroke="var(--signal)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle className="lost-dot" r="6" fill="var(--signal)" />
        </svg>
      </section>
    </PageTurn>
  );
}
