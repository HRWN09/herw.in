import type { Metadata } from "next";
import Link from "next/link";
import { DownloadSimple } from "@phosphor-icons/react/dist/ssr";
import { PageTurn } from "@/components/PageTurn";
import { PrintButton } from "@/components/PrintButton";
import { ResumeSheet } from "@/components/ResumeSheet";
import { Title } from "@/components/Title";
import { profile } from "@/content/site";
import { resume } from "@/content/resume";

export const metadata: Metadata = {
  title: "Résumé",
  description: "Résumé of Herwin Ian Quadras, AI and Data Science student at NMAM Institute of Technology. Open to AI/ML internships and freelance work.",
};

export default function Page() {
  return (
    <PageTurn>
      <section aria-labelledby="resume-title" className="cv-page page">
        <div className="cv-aside">
          <Title as="h1" id="resume-title" lines={["Résumé"]} className="font-display text-4xl leading-[1.05] tracking-[0.01em] uppercase sm:text-5xl" />
          <p className="mt-6 max-w-[38ch] text-lg leading-relaxed text-ink-soft">
            One page, up to date. I&apos;m looking for AI and ML internships, and I take on freelance work.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href={resume.file} download className="glass-signal inline-flex min-h-12 items-center gap-2 rounded-full px-5 font-semibold">
              <DownloadSimple size={19} weight="bold" aria-hidden="true" />
              Download PDF
            </a>
            <PrintButton />
          </div>
          <p className="mt-7 flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/contact" className="inline-flex min-h-11 items-center font-semibold text-pen-ink underline-offset-4 hover:underline">Write to me</Link>
            <a href={profile.linkedin} className="inline-flex min-h-11 items-center font-semibold text-pen-ink underline-offset-4 hover:underline">LinkedIn</a>
          </p>
        </div>
        <ResumeSheet />
      </section>
    </PageTurn>
  );
}
