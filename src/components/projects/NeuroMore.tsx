import { SearchField } from "@/components/SearchField";
import { Title } from "@/components/Title";
import { neuropath } from "@/content/site";
import { Shot } from "./Shot";

export function NeuroMore() {
  return (
    <>
      <section id="try" aria-labelledby="try-title" className="page scroll-mt-10 pt-20 sm:pt-28">
        <Title id="try-title" lines={["Run the search"]} className="font-display text-[1.7rem] leading-[1.1] tracking-[0.01em] uppercase sm:text-5xl" />
        <div className="mt-10">
          <SearchField />
        </div>
      </section>
      <section id="inside" aria-labelledby="inside-title" className="page scroll-mt-10 pt-24 sm:pt-32">
        <div className="grid items-start gap-10 lg:grid-cols-12 lg:gap-14">
          <Shot src={neuropath.image} alt={neuropath.imageAlt} title="The demo" className="lg:col-span-8" sizes="(min-width: 1024px) 60vw, 100vw">
            Pick a network and a planner, press run, and the attack path lights up on the graph.
          </Shot>
          <div className="lg:col-span-4">
            <Title id="inside-title" lines={["How it works"]} className="font-display text-2xl leading-[1.1] uppercase sm:text-3xl" />
            <ul className="mt-6 space-y-4">
              {neuropath.points.map((p) => (
                <li key={p} className="border-l-2 border-pen pl-4 leading-relaxed">
                  {p}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
