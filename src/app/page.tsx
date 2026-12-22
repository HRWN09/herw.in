import { About } from "@/components/About";
import { Contact } from "@/components/Contact";
import { Doors } from "@/components/Doors";
import { Journey } from "@/components/Journey";
import { NightHero } from "@/components/night/NightHero";
import { OldLinks } from "@/components/OldLinks";
import { PageTurn } from "@/components/PageTurn";
import { ScrollPole } from "@/components/sections/ScrollPole";
import { SkillSpace } from "@/components/skills/SkillSpace";
import { profile, site } from "@/content/site";

const stops = [
  { id: "top", label: "Hunter" },
  { id: "about", label: "About" },
  { id: "journey", label: "Journey" },
  { id: "work", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "contact", label: "Contact" },
];

// Tells search engines who this site is about.
const person = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: "Herwin Ian Quadras",
  alternateName: profile.name,
  url: site,
  description: "AI and Data Science student who builds search algorithms and machine learning apps. Open to internships and freelance work.",
  affiliation: { "@type": "CollegeOrUniversity", name: "NMAM Institute of Technology" },
  knowsAbout: ["Machine learning", "Data science", "Search algorithms", "Web development"],
  sameAs: [profile.github, profile.linkedin, profile.instagram, profile.leetcode],
};

export default function Home() {
  return (
    <PageTurn>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(person).replace(/</g, "\\u003c") }} />
      <OldLinks />
      <ScrollPole stops={stops} />
      <NightHero />
      <About />
      <Journey />
      <Doors />
      <SkillSpace />
      <Contact />
    </PageTurn>
  );
}
