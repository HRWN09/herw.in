/** The heat scale used by the 3D sea, as a CSS gradient for the legend. */
export const HEAT: [number, string][] = [
  [0, "#1f2f4d"],
  [0.35, "#36406b"],
  [0.55, "#6b3a55"],
  [0.7, "#b04437"],
  [0.85, "#f2603c"],
  [0.95, "#ff8154"],
  [1, "#ff9c70"],
];
export const HEAT_CSS = `linear-gradient(90deg, ${HEAT.map(([p, c]) => `${c} ${p * 100}%`).join(", ")})`;
