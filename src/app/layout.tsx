import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { brand } from "@/lib/brand";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://herw.in"),
  title: "Herwin Ian Quadras",
  description:
    "Developer from India building AI projects end to end: search algorithms, ML models and the apps around them.",
  openGraph: {
    title: "Herwin Ian Quadras",
    description: "Search algorithms, ML models and the apps around them.",
    url: "https://herw.in",
    siteName: "herw.in",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: brand.dark.bg },
    { media: "(prefers-color-scheme: light)", color: brand.light.bg },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} antialiased`}>
      <body className="min-h-dvh bg-bg font-sans text-fg">{children}</body>
    </html>
  );
}
