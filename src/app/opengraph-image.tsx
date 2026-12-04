import { ImageResponse } from "next/og";

export const alt = "Herwin Ian Quadras: search algorithms, ML models and the apps around them";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 80,
          background: "#0c0d0f",
          color: "#ebecee",
        }}
      >
        <div style={{ fontSize: 32, display: "flex" }}>
          herw<span style={{ color: "#3dd598" }}>.in</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 76, fontWeight: 600, letterSpacing: -2, lineHeight: 1.05 }}>
            Herwin Ian Quadras
          </div>
          <div style={{ fontSize: 36, color: "#9b9fa6", marginTop: 24 }}>
            Search algorithms, ML models and the apps around them.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
