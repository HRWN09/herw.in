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

// Tells search engines what this site is called and who it is about.
const person = {
  "@type": "Person",
  "@id": `${site}/#person`,
  name: profile.fullName,
  givenName: "Herwin",
  familyName: "Quadras",
  alternateName: ["Herwin", "Herwin Quadras", profile.name],
  url: site,
  description: "AI and Data Science student who builds search algorithms and machine learning apps. Open to internships and freelance work.",
  affiliation: { "@type": "CollegeOrUniversity", name: "NMAM Institute of Technology" },
  knowsAbout: ["Machine learning", "Data science", "Search algorithms", "Web development"],
  sameAs: [profile.github, profile.linkedin, profile.instagram, profile.leetcode],
};
const about = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${site}/#website`,
      name: profile.domain,
      alternateName: ["Herwin", profile.fullName, profile.name],
      url: `${site}/`,
      publisher: { "@id": person["@id"] },
    },
    {
      "@type": "ProfilePage",
      "@id": `${site}/#page`,
      url: site,
      isPartOf: { "@id": `${site}/#website` },
      mainEntity: { "@id": person["@id"] },
    },
    person,
  ],
};

export default function Home() {
  return (
    <PageTurn>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(about).replace(/</g, "\\u003c") }} />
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
