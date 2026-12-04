# herw.in

My portfolio: projects, live DSA stats and how to reach me.

**Built with:** Next.js 16 (App Router, Cache Components) · Tailwind CSS v4 · TypeScript · Phosphor icons

## What's on it

- **Hero:** a live A* pathfinding demo on a canvas. Switch to Dijkstra to see how many more cells it explores, click to move the goal, or generate a new maze.
- **Projects:** NeuroPath and VetDiagno with real screenshots and real results.
- **DSA practice:** solved counts and a submission heatmap fetched from LeetCode, cached for an hour.
- **About** and **Contact**.

## Editing content

Everything a visitor reads is in [`src/content/site.ts`](src/content/site.ts): profile links, project text, the tech stack and the topics I'm practising. Add an `email` or `linkedin` there and the contact section picks it up.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # production build
```

## Structure

```
src/app/            layout, page, global styles and design tokens, icon, social preview image
src/components/     Nav, Hero, PathfinderDemo, Projects, Practice, About, Contact
src/lib/            pathfinding.ts (A* and Dijkstra), leetcode.ts (live stats)
src/content/        site.ts, the site's content
src/assets/         project screenshots
```
