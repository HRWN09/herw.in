// Colors for places that can't read CSS variables: the browser theme-color
// meta tag and the server-rendered social preview image.
// Keep these in sync with the tokens in src/app/globals.css.
export const brand = {
  dark: { paper: "#0b1626", grid: "#1d2f49", ink: "#e6edf6", inkSoft: "#9fb2cb", pen: "#6f9bff", signal: "#ff6a45" },
  light: { paper: "#edf1f5" },
} as const;
