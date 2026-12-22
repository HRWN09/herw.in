import { ReverseHunt } from "@/components/ReverseHunt";
import { Journey } from "@/components/Journey";
import { Activity } from "@/components/Activity";
import { About } from "@/components/About";
import { Nav } from "@/components/Nav";
import { NightHero } from "@/components/night/NightHero";
import { Projects } from "@/components/Projects";
import { AlgoRace } from "@/components/sections/AlgoRace";
import { Skills } from "@/components/sections/Skills";
import { Practice } from "@/components/Practice";
import { Contact } from "@/components/Contact";
import { ScrollPole } from "@/components/sections/ScrollPole";
import { profile } from "@/content/site";

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Nav />
      <ScrollPole />
      <main id="main">
        <NightHero />
        <About />
        <Journey />
        <Projects />
        <AlgoRace />
        <ReverseHunt />
        <Skills />
        <Practice />
        <Activity />
        <Contact />
      </main>
      <footer className="border-t border-grid">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-ink-soft sm:flex-row sm:justify-between sm:px-6">
          <p>Built by {profile.shortName} with Next.js and a lot of A*</p>
          <a href="https://github.com/HRWN09/herw.in" className="underline-offset-4 hover:text-ink hover:underline">
            Source on GitHub
          </a>
        </div>
      </footer>
    </>
  );
}
