import { ArrowUpRight, Code, GithubLogo, InstagramLogo, LinkedinLogo } from "@phosphor-icons/react/dist/ssr";
import { profile } from "@/content/site";
import { CopyEmail } from "./experience/CopyEmail";
import { Messenger } from "./contact/Messenger";

export function Contact({ as = "h2" }: { as?: "h1" | "h2" }) {
  const socials = [
    { href: profile.linkedin, label: "LinkedIn", detail: "Work and experience", Icon: LinkedinLogo },
    { href: profile.instagram, label: "Instagram", detail: "The less serious side", Icon: InstagramLogo },
    { href: profile.github, label: "GitHub", detail: profile.githubHandle, Icon: GithubLogo },
    { href: profile.leetcode, label: "LeetCode", detail: profile.leetcodeHandle, Icon: Code },
  ];

  return (
    <section id="contact" aria-labelledby="contact-title" className="border-t border-grid">
      <Messenger as={as} direct={Boolean(process.env.RESEND_API_KEY)} />
      <div className="page pt-10 pb-20">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <p className="text-2xl font-semibold tracking-[-0.01em] break-all sm:text-3xl">{profile.email}</p>
          <CopyEmail />
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
