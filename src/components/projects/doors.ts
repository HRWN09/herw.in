import kadal from "@/assets/projects/kadalcast-door.webp";
import neuro from "@/assets/projects/neuropath-door.webp";
import vet from "@/assets/projects/vetdiagno-door.webp";
import kadalPoster from "@/assets/projects/kadalcast-trailer.webp";
import neuroPoster from "@/assets/projects/neuropath-trailer.webp";
import vetPoster from "@/assets/projects/vetdiagno-trailer.webp";

/** How each project introduces itself on the way in. */
export const doors = [
  { id: "kadalcast", name: "KadalCast", line: "Forecasting heatwaves in the Arabian Sea, 28 days ahead", image: kadal, poster: kadalPoster, focus: "50% 50%" },
  { id: "neuropath", name: "NeuroPath", line: "A search that learned where to look, and checks a seventh as much", image: neuro, poster: neuroPoster, focus: "50% 50%" },
  { id: "vetdiagno", name: "VetDiagno", line: "431 animals teach three models to spot what is wrong", image: vet, poster: vetPoster, focus: "50% 50%" },
] as const;

export type DoorId = (typeof doors)[number]["id"];
