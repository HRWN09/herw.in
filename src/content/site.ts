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

/** Every page, in menu order. */
export const pages = [
  { href: "/", label: "Home", hint: "Me, my work and my links" },
  { href: "/kadalcast", label: "KadalCast", hint: "The sea, 28 days ahead" },
  { href: "/neuropath", label: "NeuroPath", hint: "Teaching A* where to look" },
  { href: "/vetdiagno", label: "VetDiagno", hint: "431 animals, three models" },
  { href: "/lab", label: "Lab", hint: "Races, games and practice" },
] as const;

/** The timeline. Months are when each repository was created. */
export const milestones = [
  {
    date: "2024",
    title: "NMAM Institute",
    story: "Started a B.Tech in AI and Data Science.",
    points: ["At NMAM Institute of Technology until 2028", "117 LeetCode problems solved so far", "Practising trees, graphs and heaps"],
    href: "/lab#practice",
  },
  {
    date: "Feb 2026",
    title: "VetDiagno",
    story: "Disease prediction for animals, built with my college group.",
    points: ["Three scikit-learn models that vote", "8 species and 28 diseases, from 431 records", "Flask API, React app, Google sign-in", "Gemini reads symptoms written in plain words"],
    href: "/vetdiagno",
  },
  {
    date: "Sep 2026",
    title: "NeuroPath",
    story: "Can A* learn where to look?",
    points: ["Turned a network simulator into a graph to search", "Trained a small PyTorch model to guess the distance left", "137 states opened where Dijkstra needs 973", "FastAPI and Cytoscape.js demo"],
    href: "/neuropath",
  },
  {
    date: "Dec 2026",
    title: "herw.in",
    story: "A pathfinding experiment you can play.",
    points: ["An A* hunter that chases your cursor", "Four algorithms racing through one maze", "Rain, snow and glass written in shaders"],
    href: "/lab",
  },
  {
    date: "Dec 2026",
    title: "KadalCast",
    story: "Heatwave forecasts for the Arabian Sea.",
    points: ["45 years of satellite data, 28 days ahead", "Scores 0.44 where LightGBM scores 0.30", "10.6 KB on a phone, offline, in Kannada and English", "Updates itself every day"],
    href: "/kadalcast",
  },
];

// The skill graph: projects are hubs, skills attach to the projects that used them.
export const skillGraph: { projects: { id: string; short?: string; line: string; href: string; skills: string[] }[] } = {
  projects: [
    { id: "KadalCast", line: "Heatwave forecasts for the sea", href: "/kadalcast", skills: ["Python", "PyTorch", "ONNX", "FastAPI", "React", "Three.js"] },
    { id: "NeuroPath", line: "Learned A* for attack paths", href: "/neuropath", skills: ["Python", "PyTorch", "NASim", "FastAPI", "Cytoscape.js", "pytest"] },
    { id: "VetDiagno", line: "Disease prediction for animals", href: "/vetdiagno", skills: ["Python", "scikit-learn", "Flask", "React", "TypeScript", "Gemini API", "SQLite"] },
    { id: "herw.in", line: "This site, rain and all", href: "/lab", skills: ["Next.js", "React", "TypeScript", "Three.js", "Tailwind CSS"] },
    { id: "DSA practice", short: "DSA", line: "LeetCode in three languages", href: "/lab#practice", skills: ["Python", "C++", "Java"] },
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

export const kadalcast = {
  name: "KadalCast",
  intro:
    "Kadalu is the Kannada word for sea. KadalCast forecasts marine heatwaves in the Arabian Sea up to 28 days ahead, for the harbours along India's west coast that live off it.",
  // Heatwave days per year on the Karnataka shelf, 1982 to 18 Dec 2026 (artifacts/analysis_summary.json).
  firstYear: 1982,
  days: [
    27.3, 8.8, 7.4, 3.9, 2.8, 54.6, 9.9, 1.6, 4.4, 5.5, 2.7, 0.6, 0.2, 10.2, 15.8, 42.3, 86.3, 13.2, 3.3, 18, 30, 48,
    16.6, 13.5, 17.7, 18.1, 33.9, 18.8, 91.1, 15.1, 15.1, 7.7, 50.2, 113.9, 110.5, 48.6, 39.9, 80.1, 135.6, 116.2,
    53.6, 220, 248.8, 126.9, 261.6,
  ],
  facts: [
    { title: "It beats the benchmarks", body: "Two weeks out it scores 0.44 on Brier skill, on years it never trained on. LightGBM scores 0.30." },
    { title: "It works on a weak signal", body: "The phone version is 10.6 KB, in Kannada and English, and opens with no network at all." },
    { title: "It runs itself", body: "Every day it pulls new NOAA satellite data, makes a forecast and commits it to GitHub." },
  ],
  stack: ["Python", "PyTorch", "ONNX", "FastAPI", "React", "Three.js"],
  links: [{ label: "Code on GitHub", href: "https://github.com/HRWN09/kadalcast" }] as ProjectLink[],
  // Karnataka shelf forecast issued 20 Dec 2026; used when GitHub can't be reached.
  snapshot: {
    issued: "2026-12-20",
    dates: Array.from({ length: 28 }, (_, i) => new Date(Date.UTC(2026, 11, 21 + i)).toISOString().slice(0, 10)),
    chance: [
      0.905, 0.883, 0.863, 0.846, 0.827, 0.811, 0.799, 0.787, 0.773, 0.765, 0.757, 0.751, 0.742, 0.737, 0.731, 0.727,
      0.725, 0.722, 0.718, 0.714, 0.709, 0.704, 0.699, 0.694, 0.688, 0.683, 0.681, 0.677,
    ],
  },
};

export const neuropath = {
  name: "NeuroPath",
  tagline:
    "A* search with a learned heuristic, for planning attack paths through simulated networks.",
  intro:
    "A search that learned where to look. To plan an attack on a network, A* needs h(n): a guess at how far it still has to go. Here a small neural network makes that guess.",
  // The cheapest route on the test network, as found by all three planners.
  route: [
    "Break into the web server",
    "Scan from there: six more machines show up",
    "Get into the first target",
    "Become its administrator",
    "Get into a machine one network further in",
    "Scan again: the last nine show up",
    "Get into the second target",
    "Become its administrator",
  ],
  runs: [
    { title: "states opened by Dijkstra", body: "It has no guess to go on, so it works outwards in every direction until it reaches the goal. Each block is one situation it had to check." },
    { title: "opened by A*, with my guess", body: "I wrote a rule for how far is left. Now the search leans the right way and skips whole sides of the field." },
    { title: "opened by A*, with a learned guess", body: "The neural network guesses better than my rule, on a network it never saw while training." },
  ],
  facts: [
    { title: "It learned on toy networks", body: "Training used small generated networks. This one, with 16 machines, was kept back for the test." },
    { title: "Training is partly luck", body: "Retrained 104 times, it opened anywhere from 36 to 193 states. It beat my rule and found the cheapest route every time." },
    { title: "You can watch it think", body: "A FastAPI and Cytoscape.js demo replays each attack path on the network, move by move." },
  ],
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
  intro:
    "Tell it the animal, the symptoms and the vital signs, and it names the diseases that fit. A college group project from 2026.",
  // Records per species in dataset.csv.
  herd: [["Dog", 75], ["Cat", 72], ["Cow", 68], ["Horse", 66], ["Sheep", 39], ["Goat", 39], ["Pig", 38], ["Rabbit", 34]] as [string, number][],
  // The ensemble's first three answers for the patient below.
  belief: [["Canine parvovirus", "60%"], ["Gut disease", "17%"], ["Respiratory", "6%"]] as [string, string][],
  // The held-out record shown as the example patient.
  patient: { name: "A Labrador, four years old", signs: "Fever, lethargy, vomiting and no appetite", since: "three days", temperature: "39.5°C" },
  facts: [
    { title: "Close, even when it misses", body: "The right answer was among its first three guesses for 80 of the 86." },
    { title: "It needs more animals", body: "Nine of the 28 diseases have four records or fewer, so this is a study project and no replacement for a vet." },
    { title: "It understands plain sentences", body: "Gemini turns a written description into symptoms, and explains the result afterwards." },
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
