import { profile } from "./site";

// The résumé, shown on /resume and printed to public/Herwin-Ian-Quadras-Resume.pdf.
// After changing anything here, run `npm run resume` to make the PDF again.

export type Entry = { title: string; note?: string; date: string; tools?: string; link?: { label: string; href: string }; points: string[] };

export const resume = {
  file: "/Herwin-Ian-Quadras-Resume.pdf",
  name: "Herwin Ian Quadras",
  role: "AI and Data Science student, open to internships and freelance work",
  place: "Udupi, Karnataka, India",
  contact: [
    { label: profile.email, href: `mailto:${profile.email}` },
    { label: "herw.in", href: "https://www.herw.in" },
    { label: "github.com/HRWN09", href: profile.github },
    { label: "linkedin.com/in/hrwn09", href: profile.linkedin },
  ],
  summary:
    "Third-year B.Tech student in AI and Data Science who interned at CGI on predictive maintenance. Builds machine learning systems end to end, from raw data to a working app, and measures each one against a baseline. Looking for AI/ML internships, and for freelance work in machine learning, data and web apps.",
  experience: [
    {
      title: "AI & Data Science Intern",
      note: "CGI, Bengaluru",
      date: "Jun 2026 – Jul 2026",
      points: [
        "Developed machine learning models on equipment and fleet data to flag early failure risk before breakdowns.",
        "Built data pipelines that clean, validate and transform raw operational data into model-ready datasets.",
        "Created dashboards and reports that turned model outputs into maintenance insights for the project team.",
        "Deployed models and supporting services on Microsoft Azure.",
      ],
    },
  ] as Entry[],
  projects: [
    {
      title: "KadalCast",
      note: "marine heatwave forecasts for the Arabian Sea",
      date: "Dec 2026",
      tools: "Python, PyTorch, ONNX, LightGBM, FastAPI, React, Three.js, GitHub Actions",
      link: { label: "herw.in/kadalcast", href: "https://www.herw.in/kadalcast" },
      points: [
        "Built a probabilistic U-Net ensemble on 45 years of NOAA satellite data that forecasts heatwave risk for 9,145 ocean cells, 1 to 28 days ahead.",
        "Scored 0.44 on 14-day Brier skill, against 0.30 for LightGBM, on 2019–2026 data the model never saw.",
        "Shipped an offline-first phone app in Kannada and English: 10.6 KB, ready in 3 seconds on emulated 2G.",
        "Automated the daily run: new satellite data in, a fresh forecast and a public archive out.",
      ],
    },
    {
      title: "NeuroPath",
      note: "A* search with a learned heuristic",
      date: "Sep 2026",
      tools: "Python, PyTorch, NASim, FastAPI, Cytoscape.js, pytest",
      link: { label: "herw.in/neuropath", href: "https://www.herw.in/neuropath" },
      points: [
        "Trained a small neural network to estimate the remaining cost of an attack path in a simulated network.",
        "On a 16-machine network kept out of training, it opened 137 states, against 312 for a hand-written heuristic and 973 for Dijkstra, and found the same cheapest path.",
      ],
    },
    {
      title: "VetDiagno",
      note: "disease prediction for animals, college group project",
      date: "Feb 2026",
      tools: "Python, scikit-learn, Flask, React, TypeScript, SQLite, Gemini API",
      link: { label: "herw.in/vetdiagno", href: "https://www.herw.in/vetdiagno" },
      points: [
        "Combined Random Forest, Extra Trees and Gradient Boosting to tell 28 disease groups apart in 8 species. The right answer was in its top three for 80 of 86 unseen animals.",
        "Served it through a Flask API and a React app, with Google sign-in, rate limiting and Gemini reading symptoms from plain text.",
      ],
    },
    {
      title: "herw.in",
      note: "personal site with interactive 3D scenes",
      date: "Dec 2026",
      tools: "Next.js, TypeScript, Three.js, GLSL, Tailwind CSS",
      link: { label: "herw.in", href: "https://www.herw.in" },
      points: ["Designed and built the site, its 3D scenes and shaders, and a maze where four search algorithms race."],
    },
  ] as Entry[],
  education: [
    { title: "B.Tech, Artificial Intelligence & Data Science", note: "NMAM Institute of Technology, Nitte", date: "2024 – 2028 (expected)" },
    { title: "Pre-University, PCMCs", note: "St. John's Pre-University College", date: "2022 – 2024" },
  ],
  skills: [
    { group: "Languages", items: "Python, TypeScript, JavaScript, SQL, Java, C++, C" },
    { group: "Machine learning", items: "PyTorch, scikit-learn, LightGBM, pandas, NumPy, ONNX Runtime" },
    { group: "Web and APIs", items: "React, Next.js, Three.js, FastAPI, Flask, REST and LLM APIs" },
    { group: "Cloud and tools", items: "Microsoft Azure, GitHub Actions, Docker, Vercel, Git, SQLite, pytest" },
  ],
  certificates: [
    { title: "Explore Machine Learning using Python", by: "Infosys Springboard", date: "Sep 2025" },
    { title: "AINNOVATION 2025: AI, Applied AI and Azure challenges", by: "Microsoft", date: "Aug 2025" },
    { title: "Programming for Everybody (Python)", by: "University of Michigan, Coursera", date: "Mar 2025" },
    { title: "Job simulations: GenAI, and Data Analytics", by: "BCG, and Deloitte Australia" },
  ] as { title: string; by: string; date?: string }[],
  activities: [{ title: "Core Member, IDEA NMAMIT", date: "2024 – 2026" }],
  spoken: "English, Hindi, Kannada, Tulu, Konkani",
};
