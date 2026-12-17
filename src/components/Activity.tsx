import { Suspense } from "react";
import { cacheLife } from "next/cache";
import { profile } from "@/content/site";

type Repo = { name: string; pushed_at: string; language: string | null };
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

async function latestPushes(): Promise<Repo[]> {
  "use cache";
  cacheLife("hours");
  try {
    const response = await fetch(
      "https://api.github.com/users/" + profile.githubHandle + "/repos?sort=pushed&per_page=12",
      { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(5000) },
    );
    if (!response.ok) return [];
    const repos: Repo[] = await response.json();
    return repos.filter(repo =>
      /^[a-z0-9_.-]+$/i.test(repo.name) && repo.name !== profile.githubHandle &&
      Number.isFinite(Date.parse(repo.pushed_at))
    ).slice(0, 3).map(({ name, pushed_at, language }) => ({ name, pushed_at, language }));
  } catch {
    return [];
  }
}

async function Pushes() {
  const repos = await latestPushes();
  if (!repos.length) {
    return <p className="text-ink-soft">Updates unavailable. <a className="underline" href={profile.github}>Browse my public repositories</a></p>;
  }
  return (
    <ul className="divide-y divide-grid border-y border-grid">
      {repos.map(repo => (
        <li key={repo.name}>
          <a href={profile.github + "/" + repo.name} className="group grid grid-cols-[1fr_auto] items-center gap-x-3 py-4 sm:grid-cols-[1fr_1fr_auto]">
            <strong className="min-w-0 break-words group-hover:text-pen-ink">{repo.name} <span aria-hidden="true" className="text-pen-ink">↗</span></strong>
            <span className="text-sm text-ink-soft max-sm:row-start-2">{repo.language}</span>
            <time className="font-mono text-sm tabular-nums" dateTime={repo.pushed_at}>{date.format(new Date(repo.pushed_at))}</time>
          </a>
        </li>
      ))}
    </ul>
  );
}

export function Activity() {
  return (
    <section id="activity" aria-labelledby="activity-title" className="scroll-mt-20 border-y border-grid bg-sheet">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[2fr_3fr]">
        <div>
          <h2 id="activity-title" className="font-display text-2xl font-light uppercase">GitHub activity</h2>
          <p className="mt-3 text-ink-soft">Latest public project pushes · UTC</p>
          <a className="mt-4 inline-block text-pen-ink hover:underline" href={profile.github}>@{profile.githubHandle} ↗</a>
        </div>
        <Suspense fallback={<p role="status">Loading GitHub updates…</p>}>
          <Pushes />
        </Suspense>
      </div>
    </section>
  );
}
