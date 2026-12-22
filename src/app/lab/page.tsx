import type { Metadata } from "next";
import { Activity } from "@/components/Activity";
import { PageTurn } from "@/components/PageTurn";
import { Practice } from "@/components/Practice";
import { ReverseHunt } from "@/components/ReverseHunt";
import { AlgoRace } from "@/components/sections/AlgoRace";
import { ScrollPole } from "@/components/sections/ScrollPole";

export const metadata: Metadata = {
  title: "Lab",
  description: "Race four search algorithms, beat A* at its own maze, hunt the AI, and see my live LeetCode practice.",
};

const stops = [
  { id: "lab", label: "Race" },
  { id: "reverse", label: "Reverse Hunt" },
  { id: "practice", label: "Practice" },
  { id: "activity", label: "GitHub activity" },
];

export default function Page() {
  return (
    <PageTurn>
      <ScrollPole stops={stops} />
      <AlgoRace />
      <ReverseHunt />
      <Practice />
      <Activity />
    </PageTurn>
  );
}
