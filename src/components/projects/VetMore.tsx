import { VetWalkthrough } from "@/components/ProjectDemos";
import { Title } from "@/components/Title";
import { vetdiagno } from "@/content/site";
import { Shot } from "./Shot";

export function VetMore() {
  return (
    <section id="inside" aria-labelledby="inside-title" className="page scroll-mt-10 pt-20 sm:pt-28">
      <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
        <div className="lg:col-span-4">
          <Title id="inside-title" lines={["How it works"]} className="font-display text-2xl leading-[1.1] uppercase sm:text-3xl" />
          <ul className="mt-6 space-y-4">
            {vetdiagno.points.map((p) => (
              <li key={p} className="border-l-2 border-pen pl-4 leading-relaxed">
                {p}
              </li>
            ))}
          </ul>
          <div className="mt-8">
            <VetWalkthrough />
          </div>
        </div>
        <Shot src={vetdiagno.image} alt={vetdiagno.imageAlt} title="The app" className="lg:col-span-8" sizes="(min-width: 1024px) 60vw, 100vw">
          Start a diagnosis, describe the animal, and read the three likeliest answers with an explanation.
        </Shot>
      </div>
    </section>
  );
}
