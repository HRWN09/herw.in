import { Nav } from "@/components/Nav";
import { Hero } from "@/components/Hero";
import { Projects } from "@/components/Projects";
import { Practice } from "@/components/Practice";
import { About } from "@/components/About";
import { Contact } from "@/components/Contact";
import { profile } from "@/content/site";

export default function Home() {
  return (
    <>
      <a
        href="#main"
        className="sr-only z-50 rounded-full bg-fg px-4 py-2 text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Hero />
        <Projects />
        <Practice />
        <About />
        <Contact />
      </main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-sm text-muted sm:flex-row sm:justify-between sm:px-6">
          <p>{profile.name}</p>
          <p>
            Built with Next.js.{" "}
            <a href="https://github.com/HRWN09" className="underline-offset-4 hover:text-fg hover:underline">
              More on GitHub
            </a>
          </p>
        </div>
      </footer>
    </>
  );
}
