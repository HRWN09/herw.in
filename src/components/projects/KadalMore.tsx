import harbour from "@/assets/projects/kadal-harbour.webp";
import harbours from "@/assets/projects/kadal-harbours.webp";
import month from "@/assets/projects/kadal-month.webp";
import phoneEn from "@/assets/projects/kadal-phone-en.webp";
import phoneKn from "@/assets/projects/kadal-phone-kn.webp";
import { Title } from "@/components/Title";
import { Shot } from "./Shot";

export function KadalMore() {
  return (
    <section id="inside" aria-labelledby="inside-title" className="page scroll-mt-10 pt-20 sm:pt-28">
      <Title id="inside-title" lines={["Two apps,", "one forecast"]} className="font-display text-[1.7rem] leading-[1.1] tracking-[0.01em] uppercase sm:text-5xl" />
      <div className="mt-12 grid gap-x-8 gap-y-12 lg:grid-cols-12">
        <div className="grid gap-x-8 gap-y-12 lg:col-span-8 lg:grid-cols-2">
          <Shot src={harbour} title="Fly to your harbour" alt="KadalCast showing the coast at Malpe in 3D with four weekly chances: 85, 74, 70 and 69 percent." className="lg:col-span-2" sizes="(min-width: 1024px) 60vw, 100vw">
            The full version is a 3D sea you can move through. Every harbour gets its own four-week outlook.
          </Shot>
          <Shot src={month} title="Scrub through the month" alt="KadalCast showing a 76 percent chance of heatwave conditions on 2 January 2027.">
            Drag the bar and the sea changes with it, day by day.
          </Shot>
          <Shot src={harbours} title="Compare the coast" alt="A list of Karnataka harbours with weekly heatwave chances, all above fifty percent by week four.">
            Karwar to Gangolli and beyond, side by side, with a bulletin ready to send by SMS.
          </Shot>
        </div>
        <div className="lg:col-span-4">
          <div className="grid grid-cols-2 gap-4 lg:sticky lg:top-10">
            <Shot src={phoneKn} title="ಕನ್ನಡ" alt="The light version of KadalCast in Kannada for Malpe harbour." sizes="(min-width: 1024px) 18vw, 50vw">
              The light version, for the people at the harbour.
            </Shot>
            <Shot src={phoneEn} title="English" alt="The light version of KadalCast in English for Malpe harbour." sizes="(min-width: 1024px) 18vw, 50vw" className="mt-10">
              10.6 KB in all, and it opens with no signal.
            </Shot>
          </div>
        </div>
      </div>
    </section>
  );
}
