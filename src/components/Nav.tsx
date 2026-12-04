import { profile } from "@/content/site";

const links = [
  { href: "#work", label: "Work" },
  { href: "#practice", label: "Practice" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];

export function Nav() {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-md">
      <nav
        aria-label="Main"
        className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6"
      >
        <a href="#top" className="py-2.5 font-mono text-[15px] font-medium tracking-tight">
          {profile.domain.split(".")[0]}
          <span className="text-accent">.{profile.domain.split(".")[1]}</span>
        </a>
        <ul className="flex items-center gap-1 text-sm text-muted sm:gap-3">
          {links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="inline-block px-1.5 py-2.5 transition-colors hover:text-fg sm:px-2">
                {l.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}
