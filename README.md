# herw.in

The portfolio of Herwin Ian Quadras: machine learning models, the apps around them, and a few things to play with.

**Live:** https://www.herw.in

**Built with:** Next.js 16 (App Router, Cache Components), React 19, TypeScript, Three.js, Tailwind CSS v4

## What's on it

- **Home.** Who I am, what I've built and what I work with. An orange light chases your cursor around the letters of HRWN09. Change the weather between snow, rain and clear.
- **A page for every project.** [KadalCast](https://www.herw.in/kadalcast), [NeuroPath](https://www.herw.in/neuropath) and [VetDiagno](https://www.herw.in/vetdiagno) each tell their story as you scroll, then say what was hard, what went wrong and what comes next.
- **KadalCast on a phone.** `/kadalcast/phone` is the real app: about 10 KB, in Kannada and English, and it opens with no signal. It reads the forecast that KadalCast publishes every day.
- **Lab.** A\*, Greedy best-first, Dijkstra and depth-first search race through the same maze. Or draw your own path and see if it's the shortest.
- **Résumé.** One A4 page, on screen and as a PDF.
- **Say hi.** Your message becomes a maze, and the orange light has to cross it to reach my inbox.
- **Six secrets.** Find them all and HRWN09 turns to gold, a gold glow rolls along the grid, and a metal card with your name on it waits in the Lab.
- **Extras.** A command bar (`/` or `Ctrl/Cmd + K`), and sound made with Web Audio, off by default.
- **Accessible.** Everything works from the keyboard, reduced motion is respected, and the pages still work without WebGL.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
npm run build && npm start
```

| Setting | What it does |
| --- | --- |
| `RESEND_API_KEY` | Optional. Lets the contact page send messages straight to my inbox through [Resend](https://resend.com). Without it, the page opens the visitor's own mail app. Rebuild after changing it. |

## Changing things

- Words, links and project facts: [`src/content/site.ts`](src/content/site.ts)
- The résumé: [`src/content/resume.ts`](src/content/resume.ts). Then, with the site running, `npm run resume` makes the PDF again. It stops if the text no longer fits one page.
