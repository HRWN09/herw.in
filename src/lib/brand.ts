// Colors for places that can't read CSS variables: the browser theme-color
// meta tag and the server-rendered social preview image.
// Keep these in sync with the tokens in src/app/globals.css.
export const brand = {
  dark: { bg: "#0c0d0f", fg: "#ebecee", muted: "#9b9fa6", accent: "#3dd598" },
  light: { bg: "#f3f4f5" },
} as const;
