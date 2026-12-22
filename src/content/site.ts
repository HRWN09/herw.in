// Everything a visitor reads on herw.in lives here, so updating the site
// means editing this file, not hunting through components.

import neuropathShot from "@/assets/projects/neuropath.png";
import vetdiagnoShot from "@/assets/projects/vetdiagno.png";

export const profile = {
  name: "Hrwn09",
  shortName: "Hrwn09",
  domain: "herw.in",
  location: "India",
  github: "https://github.com/HRWN09",
  githubHandle: "HRWN09",
  leetcode: "https://leetcode.com/u/Hrwn09/",
  leetcodeHandle: "Hrwn09",
  email: "HRWN.09@gmail.com",
  instagram: "https://www.instagram.com/herwin.__09/",
  linkedin: "https://www.linkedin.com/in/herwin-ian-quadras-7a248a371/",
};

// The skill graph: projects are hubs, skills attach to the projects that used them.
export const skillGraph = {
  projects: [
    { id: "NeuroPath", line: "Learned A* for attack paths", skills: ["Python", "PyTorch", "NASim", "FastAPI", "Cytoscape.js", "pytest"] },
    { id: "VetDiagno", line: "Disease prediction for animals", skills: ["Python", "scikit-learn", "Flask", "React", "TypeScript", "Gemini API", "SQLite"] },
    { id: "herw.in", line: "This site, rain and all", skills: ["Next.js", "React", "TypeScript", "Tailwind CSS", "Vercel"] },
    { id: "DSA practice", line: "LeetCode in three languages", skills: ["Python", "C++", "Java"] },
  ],
};

export const achievements = [
  { id: "caught", title: "Found", hint: "Let the hunter catch you" },
  { id: "escape", title: "Escape artist", hint: "Stay ahead of the hunter for 10 seconds" },
  { id: "race", title: "Race fan", hint: "Run the algorithm race" },
  { id: "optimal", title: "Human A*", hint: "Draw a path as short as the optimal one" },
  { id: "palette", title: "Power user", hint: "Open the command bar" },
  { id: "secret", title: "Magic word", hint: "Type the six characters on the skyline in the command bar" },
] as const;

export type AchievementId = (typeof achievements)[number]["id"];

export type ProjectLink = { label: string; href: string };

export const neuropath = {
  name: "NeuroPath",
  tagline:
    "A* search with a learned heuristic, for planning attack paths through simulated networks.",
  image: neuropathShot,
  imageAlt:
    "NeuroPath demo: a network graph with the attack path found by learned A*, next to a bar chart comparing planners.",
  points: [
    "Bridged the NASim network simulator into a graph-search state space",
    "Implemented Dijkstra and A* with a hand-written heuristic",
    "Trained a small PyTorch model to predict the heuristic from search states",
    "Built a FastAPI and Cytoscape.js demo that animates each attack path",
  ],
  stack: ["Python", "PyTorch", "NASim", "FastAPI", "Cytoscape.js", "pytest"],
  // Real numbers from results/metrics.csv: the "medium" network was never seen in training.
  result: {
    title: "Nodes expanded on an unseen 16-host network",
    note: "All three find the same optimal path, with cost 15",
    bars: [
      { label: "Dijkstra", value: 973 },
      { label: "A*, hand-written heuristic", value: 312 },
      { label: "A*, learned heuristic", value: 137, highlight: true },
    ],
  },
  links: [{ label: "Code on GitHub", href: "https://github.com/HRWN09/neuropath" }] as ProjectLink[],
};

export const vetdiagno = {
  name: "VetDiagno",
  tagline: "Disease prediction for animals from their symptoms and vital signs.",
  image: vetdiagnoShot,
  imageAlt: "VetDiagno home screen with a Start Diagnosis button and live prediction stats.",
  facts: [
    { value: "8", label: "species, from dogs and cats to cows and horses" },
    { value: "28", label: "disease classes predicted" },
    { value: "3", label: "models voting in the ensemble" },
  ],
  points: [
    "scikit-learn ensemble of Random Forest, Extra Trees and Gradient Boosting",
    "Flask API with Google sign-in and rate limiting",
    "Gemini turns a plain-text description into symptoms and explains results",
  ],
  stack: ["React", "TypeScript", "Flask", "scikit-learn", "Gemini API", "SQLite"],
  links: [{ label: "Code on GitHub", href: "https://github.com/HRWN09/VetDiagno" }] as ProjectLink[],
};

export const practiceFocus = ["Trees", "Graphs", "Heaps"];

export const stack = [
  { group: "Languages", items: ["Python", "TypeScript", "JavaScript", "C++", "Java"] },
  { group: "Web", items: ["React", "Next.js", "Tailwind CSS", "FastAPI", "Flask"] },
  { group: "ML", items: ["PyTorch", "scikit-learn", "pandas", "NumPy"] },
  { group: "Tools", items: ["Git", "Vercel", "SQLite", "pytest"] },
];
