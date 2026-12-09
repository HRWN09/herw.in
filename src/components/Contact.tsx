import { ArrowUpRight, Code, GithubLogo, InstagramLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";
import { profile } from "@/content/site";
import { CopyEmail } from "./experience/CopyEmail";

export function Contact() {
  const socials = [
    { href: profile.linkedin, label: "LinkedIn", detail: "Work and experience", Icon: LinkedinLogo },
    { href: profile.instagram, label: "Instagram", detail: "The less serious side", Icon: InstagramLogo },
    { href: profile.github, label: "GitHub", detail: profile.githubHandle, Icon: GithubLogo },
    { href: profile.leetcode, label: "LeetCode", detail: profile.leetcodeHandle, Icon: Code },
  ];

  return (
    <section id="contact" aria-labelledby="contact-title" className="graph-paper scroll-mt-16 border-t border-grid py-20 sm:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 id="contact-title" className="font-display text-4xl leading-[1.05] font-extralight tracking-[0.01em] uppercase sm:text-7xl">
          Your move
        </h2>
        <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink-soft">
          Looking for a hackathon teammate, want to talk about a project, or have a problem worth searching? Here&apos;s
          how to reach me.
        </p>

        <div className="mt-10 chamfer border border-grid bg-sheet p-6 sm:p-8">
          <p className="text-ink-soft">Email</p>
          <p className="mt-1 text-2xl font-bold tracking-[-0.02em] break-all sm:text-4xl">{profile.email}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <CopyEmail />
            <a
              href={`mailto:${profile.email}`}
              className="inline-flex min-h-12 items-center gap-2 rounded-full border border-ink/25 px-6 font-semibold transition-colors hover:border-ink/50"
            >
              Write an email
            </a>
          </div>
        </div>

        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {socials.map(({ href, label, detail, Icon }) => (
            <li key={label}>
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex h-full min-h-24 flex-col justify-between chamfer border border-grid bg-sheet p-5 transition-colors hover:border-pen"
              >
                <span className="flex items-center justify-between">
                  <Icon size={24} aria-hidden="true" />
                  <ArrowUpRight
                    size={18}
                    aria-hidden="true"
                    className="text-ink-soft transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-pen-ink"
                  />
                </span>
                <span className="mt-4">
                  <span className="block font-bold">{label}</span>
                  <span className="block text-sm text-ink-soft">{detail}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
