import type { Metadata, Viewport } from "next";
import { Geist, Lexend_Peta } from "next/font/google";
import "./globals.css";
import { brand } from "@/lib/brand";
import { Experience } from "@/components/experience/Experience";

const geist = Geist({
  variable: "--font-geist",
  subsets: ["latin"],
});

// Thin, very wide display face for headlines.
const lexendPeta = Lexend_Peta({
  variable: "--font-lexend-peta",
  subsets: ["latin"],
  weight: ["200", "300"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://herw-in.vercel.app"),
  title: "Hrwn09: you can run, my A* will find you",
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
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: brand.dark.paper },
    { media: "(prefers-color-scheme: light)", color: brand.light.paper },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${lexendPeta.variable} antialiased`}>
      <body className="min-h-dvh bg-paper font-sans text-ink">
        <Experience>{children}</Experience>
      </body>
    </html>
  );
}
