import type { Metadata } from "next";
import { KadalCast } from "@/components/kadal/KadalCast";
import { NextDoor } from "@/components/NextDoor";
import { PageTurn } from "@/components/PageTurn";
import { KadalMore } from "@/components/projects/KadalMore";
import { ScrollPole } from "@/components/sections/ScrollPole";

export const metadata: Metadata = {
  title: "KadalCast",
  description: "Marine heatwave forecasts for the Arabian Sea, up to 28 days ahead, told by the forecast itself.",
};

const stops = [
  { id: "kadalcast", label: "The sea" },
  { id: "inside", label: "In the app" },
  { id: "next", label: "Next project" },
];

export default function Page() {
  return (
    <PageTurn>
      <ScrollPole stops={stops} />
      <KadalCast />
      <KadalMore />
      <NextDoor to="neuropath" />
    </PageTurn>
  );
}
