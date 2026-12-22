import type { Metadata } from "next";
import { NextDoor } from "@/components/NextDoor";
import { PageTurn } from "@/components/PageTurn";
import { BuildNotes } from "@/components/projects/BuildNotes";
import { NeuroMore } from "@/components/projects/NeuroMore";
import { ScrollPole } from "@/components/sections/ScrollPole";
import { neuropath } from "@/content/site";
import { NeuroStory } from "@/components/story/NeuroStory";

export const metadata: Metadata = {
  title: "NeuroPath",
  description: "A* search with a learned heuristic: 137 states opened where Dijkstra needs 973, for the same cheapest route.",
};

const stops = [
  { id: "neuropath", label: "The search" },
  { id: "try", label: "Try it" },
  { id: "inside", label: "How it works" },
  { id: "built", label: "How I built it" },
  { id: "next", label: "Next project" },
];

export default function Page() {
  return (
    <PageTurn>
      <ScrollPole stops={stops} />
      <NeuroStory />
      <NeuroMore />
      <BuildNotes story={neuropath.built} />
      <NextDoor to="vetdiagno" />
    </PageTurn>
  );
}
