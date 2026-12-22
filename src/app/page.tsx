import { About } from "@/components/About";
import { Contact } from "@/components/Contact";
import { Doors } from "@/components/Doors";
import { Journey } from "@/components/Journey";
import { NightHero } from "@/components/night/NightHero";
import { OldLinks } from "@/components/OldLinks";
import { PageTurn } from "@/components/PageTurn";
import { ScrollPole } from "@/components/sections/ScrollPole";
import { SkillSpace } from "@/components/skills/SkillSpace";

const stops = [
  { id: "top", label: "Hunter" },
  { id: "about", label: "About" },
  { id: "journey", label: "Journey" },
  { id: "work", label: "Projects" },
  { id: "skills", label: "Skills" },
  { id: "contact", label: "Contact" },
];

export default function Home() {
  return (
    <PageTurn>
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
