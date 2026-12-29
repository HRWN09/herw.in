import type { Metadata, Viewport } from "next";
import { Geist, Lexend_Peta } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { Experience } from "@/components/experience/Experience";
import { SideRail } from "@/components/SideRail";
import { profile, site } from "@/content/site";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

// Thin, very wide display face for headlines.
const lexendPeta = Lexend_Peta({
  variable: "--font-lexend-peta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: `${profile.fullName} | AI & Data Science | ${profile.domain}`, template: `%s | ${profile.fullName}` },
  description:
    "herw.in is the portfolio of Herwin Ian Quadras (HRWN09), who builds machine learning models and the apps around them. Open to AI/ML internships and freelance work.",
  alternates: { canonical: "./" },
  openGraph: {
    siteName: profile.domain,
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#0e1115", // --paper in globals.css
  colorScheme: "dark",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${geist.variable} ${lexendPeta.variable} antialiased`}>
      <body className="min-h-dvh bg-paper font-sans text-ink">
        <Experience>
          <a
            href="#main"
            className="sr-only z-50 rounded-full bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
          >
            Skip to content
          </a>
          <SideRail />
          <main id="main">{children}</main>
          <footer className="page flex flex-col gap-2 border-t border-grid py-8 text-ink-soft sm:flex-row sm:items-center sm:justify-between">
            <p>{profile.domain} is built by {profile.fullName} with Next.js and Three.js</p>
            <a href="https://github.com/HRWN09/herw.in" className="inline-flex min-h-11 items-center self-start underline-offset-4 hover:text-ink hover:underline">
              Source on GitHub
            </a>
          </footer>
        </Experience>
        {process.env.VERCEL && <Analytics />}
      </body>
    </html>
  );
}
