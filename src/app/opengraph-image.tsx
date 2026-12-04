import { ImageResponse } from "next/og";
import { brand } from "@/lib/brand";

export const alt = "Hrwn09: you can run, my A* will find you";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const c = brand.dark;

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
          backgroundColor: c.paper,
          backgroundImage: `linear-gradient(${c.grid} 1px, transparent 1px), linear-gradient(90deg, ${c.grid} 1px, transparent 1px)`,
          backgroundSize: "40px 40px",
          color: c.ink,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 34 }}>
          <div style={{ width: 22, height: 22, borderRadius: 11, background: c.signal }} />
          hrwn09
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02 }}>
            You can run.
          </div>
          <div style={{ fontSize: 84, fontWeight: 700, letterSpacing: -3, lineHeight: 1.02, color: c.pen }}>
            My A* will find you.
          </div>
          <div style={{ fontSize: 32, color: c.inkSoft, marginTop: 28 }}>
            Search algorithms, ML models and the apps around them
          </div>
        </div>
      </div>
    ),
    size,
  );
}
