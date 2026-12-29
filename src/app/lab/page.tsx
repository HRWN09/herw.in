import type { Metadata } from "next";
import { Activity } from "@/components/Activity";
import { PageTurn } from "@/components/PageTurn";
import { ReverseHunt } from "@/components/ReverseHunt";
import { AlgoRace } from "@/components/sections/AlgoRace";
import { ScrollPole } from "@/components/sections/ScrollPole";

export const metadata: Metadata = {
  title: "Lab",
  description: "Race four search algorithms, draw the shortest path yourself, and hunt the AI.",
};

const stops = [
  { id: "lab", label: "Race" },
  { id: "reverse", label: "Reverse Hunt" },
  { id: "activity", label: "GitHub activity" },
];

export default function Page() {
  return (
    <PageTurn>
      <ScrollPole stops={stops} />
      <AlgoRace />
      <ReverseHunt />
      <Activity />
    </PageTurn>
  );
}
