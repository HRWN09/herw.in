import type { Metadata, Viewport } from "next";
import { Geist, Lexend_Peta } from "next/font/google";
import "./globals.css";
import { brand } from "@/lib/brand";
import { Experience } from "@/components/experience/Experience";
import { SideRail } from "@/components/SideRail";
import { profile } from "@/content/site";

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
  metadataBase: new URL("https://www.herw.in"),
  title: { default: "Herwin Ian Quadras | AI & Data Science · HRWN09", template: "%s | Hrwn09" },
  description:
    "Hrwn09 builds search algorithms, ML models and the apps around them. Try to outrun the A* hunter.",
  openGraph: {
    title: "Hrwn09",
    description: "You can run. My A* will find you.",
    siteName: "herw.in",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: brand.dark.paper,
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
          <footer className="page flex flex-col gap-2 border-t border-grid py-8 text-ink-soft sm:flex-row sm:justify-between">
            <p>Built by {profile.shortName} with Next.js and a lot of A*</p>
            <a href="https://github.com/HRWN09/herw.in" className="underline-offset-4 hover:text-ink hover:underline">
              Source on GitHub
            </a>
          </footer>
        </Experience>
      </body>
    </html>
  );
}
