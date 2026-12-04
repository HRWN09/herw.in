import { ArrowUpRight, Code, EnvelopeSimple, GithubLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";
import { profile } from "@/content/site";

export function Contact() {
  const links = [
    profile.email && {
      href: `mailto:${profile.email}`,
      label: profile.email,
      Icon: EnvelopeSimple,
    },
    profile.linkedin && { href: profile.linkedin, label: "LinkedIn", Icon: LinkedinLogo },
    { href: profile.github, label: `GitHub, ${profile.githubHandle}`, Icon: GithubLogo },
    { href: profile.leetcode, label: `LeetCode, ${profile.leetcodeHandle}`, Icon: Code },
  ].filter(Boolean) as { href: string; label: string; Icon: typeof GithubLogo }[];

  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="scroll-mt-16 border-t border-line py-20 sm:py-28"
    >
      <div className="reveal mx-auto max-w-6xl px-4 sm:px-6">
        <h2
          id="contact-title"
          className="max-w-[16ch] text-4xl font-medium leading-[1.05] tracking-tight sm:text-6xl"
        >
          Let&apos;s build something
        </h2>
        <p className="mt-6 max-w-[50ch] text-lg leading-relaxed text-muted">
          Looking for a hackathon teammate or want to talk about a project? Here&apos;s where to
          find me.
        </p>
        <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:max-w-3xl">
          {links.map(({ href, label, Icon }) => (
            <li key={href}>
              <a
                href={href}
                className="group flex min-h-16 items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-5 transition-colors hover:border-muted/40"
              >
                <span className="flex items-center gap-3 font-medium">
                  <Icon size={18} aria-hidden="true" className="text-muted" />
                  {label}
                </span>
                <ArrowUpRight
                  size={18}
                 
                  aria-hidden="true"
                  className="text-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-fg"
                />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
