import type { Metadata } from "next";
import { Contact } from "@/components/Contact";
import { PageTurn } from "@/components/PageTurn";

export const metadata: Metadata = {
  title: "Say hi",
  description: "Write to Herwin. Your message turns into a maze, and an A* search carries it through to the inbox.",
};

export default function Page() {
  return (
    <PageTurn>
      <Contact as="h1" />
    </PageTurn>
  );
}
