import type { Metadata } from "next";
import { NextDoor } from "@/components/NextDoor";
import { PageTurn } from "@/components/PageTurn";
import { BuildNotes } from "@/components/projects/BuildNotes";
import { VetMore } from "@/components/projects/VetMore";
import { ScrollPole } from "@/components/sections/ScrollPole";
import { vetdiagno } from "@/content/site";
import { VetStory } from "@/components/story/VetStory";

export const metadata: Metadata = {
  title: "VetDiagno",
  description: "Disease prediction for animals: three models, 28 diseases, and an exam of 86 animals they had never seen.",
};

const stops = [
  { id: "vetdiagno", label: "The animals" },
  { id: "inside", label: "How it works" },
  { id: "built", label: "How I built it" },
  { id: "next", label: "Next project" },
];

export default function Page() {
  return (
    <PageTurn>
      <ScrollPole stops={stops} />
      <VetStory />
      <VetMore />
      <BuildNotes story={vetdiagno.built} />
      <NextDoor to="kadalcast" />
    </PageTurn>
  );
}
