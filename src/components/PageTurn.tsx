import { ViewTransition, type ReactNode } from "react";

/** Every page is wrapped in this: the next page wipes in from the menu's side, or opens out of what was touched. It is solid, so the old page can't show through. Styled in globals.css. */
export function PageTurn({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <div className="min-h-dvh bg-paper">{children}</div>
    </ViewTransition>
  );
}
