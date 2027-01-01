import { ImageResponse } from "next/og";
import { anton } from "@/lib/brand-font";
import { SPLASH_SIZES } from "@/lib/splash";
import { GOLD, goldA } from "@/lib/brand";

// iPhone launch screens: what shows for a moment when the app is opened from the home screen,
// instead of a blank screen. Made once at build time, one per screen size.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return SPLASH_SIZES.map((s) => ({ size: `${s.w * s.dpr}x${s.h * s.dpr}` }));
}

export async function GET(_: Request, { params }: { params: Promise<{ size: string }> }) {
  const [width, height] = (await params).size.split("x").map(Number);
  const unit = width / 390; // scale everything from a typical phone width
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background: "#0b0a08",
          backgroundImage: `radial-gradient(circle at 50% 45%, ${goldA(0.16)}, transparent 55%)`,
          fontFamily: "Anton",
        }}
      >
        <div style={{ display: "flex", fontSize: 40 * unit, letterSpacing: 2 * unit, color: "#f4efe4" }}>
          COACHED BY&nbsp;<span style={{ color: GOLD }}>ABZ</span>
        </div>
        <div style={{ display: "flex", width: 44 * unit, height: 3 * unit, borderRadius: 2 * unit, background: GOLD, marginTop: 18 * unit }} />
      </div>
    ),
    { width, height, fonts: [{ name: "Anton", data: await anton(), weight: 400, style: "normal" }] },
  );
}
