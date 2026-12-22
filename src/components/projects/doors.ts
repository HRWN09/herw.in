import kadal from "@/assets/projects/kadalcast-door.webp";
import neuro from "@/assets/projects/neuropath-door.webp";
import vet from "@/assets/projects/vetdiagno-door.webp";

/** How each project introduces itself on the way in. */
export const doors = [
  { id: "kadalcast", name: "KadalCast", line: "Forecasting heatwaves in the Arabian Sea, 28 days ahead", image: kadal, focus: "50% 50%" },
  { id: "neuropath", name: "NeuroPath", line: "Teaching A* to guess, so it can search a seventh as much", image: neuro, focus: "50% 50%" },
  { id: "vetdiagno", name: "VetDiagno", line: "431 animals teach three models to spot what is wrong", image: vet, focus: "50% 50%" },
] as const;

export type DoorId = (typeof doors)[number]["id"];
