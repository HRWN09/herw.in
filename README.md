# herw.in

**You can run. My A\* will find you.** The portfolio of Hrwn09, built around the thing I like most: search algorithms.

**Live:** https://herw-in.vercel.app

**Built with:** Next.js 16 (App Router, Cache Components) · Tailwind CSS v4 · TypeScript · Canvas 2D · Phosphor icons

## What's on it

- **The hunter.** The hero is graph paper with **HRWN09** spelled in wall blocks. An A\* hunter chases your cursor in real time, re-planning about ten times a second around the letters. The text block is an invisible wall, so it never runs under the copy. On a phone, tap to send it.
- **Race the algorithms.** A\*, Greedy best-first, Dijkstra and depth-first race on the same maze at the same expansion speed, then a summary explains who won and why. Or draw your own path (mouse, touch or arrow keys) and see if it's optimal.
- **Skill graph.** A small force-directed physics simulation: projects pull in the skills they used. Drag the nodes.
- **Command bar.** Press `/` or `Ctrl/Cmd + K` to jump anywhere, copy the email, start the race or open a profile.
- **Six secrets.** Hidden achievements (escape the hunter for 10 seconds, draw an optimal path, type the handle...). Progress is saved in your browser.
- **Live LeetCode stats** and heatmap, cached hourly. **Contact** by email, LinkedIn, Instagram, GitHub or LeetCode.
- **Sound** is off by default and synthesized with Web Audio (no files).
- **Accessible:** every interaction has a keyboard path, reduced motion swaps the live chase for a still solved search, both themes pass WCAG AA contrast.

## Editing content

Everything a visitor reads is in [`src/content/site.ts`](src/content/site.ts): links, projects, the skill graph and the list of secrets.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

## Structure

```
src/app/                       layout, page, design tokens, icon, social preview image
src/components/sections/       HunterHero, AlgoRace, SkillGraph, Skills, PathRail
src/components/experience/     shared state: secrets, sound, toasts, command bar, copy email
src/components/                Nav, Projects, Practice, Contact
src/lib/                       pathfinding.ts (A*, Dijkstra, Greedy, DFS), pixelFont.ts, leetcode.ts
src/content/site.ts            all the content
```
