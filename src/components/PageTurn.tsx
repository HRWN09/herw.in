import { ViewTransition, type ReactNode } from "react";

/** Every page is wrapped in this: the next page wipes in from the menu's side. Styled in globals.css. */
export function PageTurn({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter="page-in" exit="page-out" default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
