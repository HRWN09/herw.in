import { getSeaSummary } from "@/lib/sea";
import { KadalStory } from "./KadalStory";

/** KadalCast, told by its own data: the numbers and the 3D sea both come from the project's daily forecast. */
export async function KadalCast() {
  return <KadalStory summary={await getSeaSummary()} />;
}
