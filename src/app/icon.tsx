import { ImageResponse } from "next/og";
import { anton } from "@/lib/brand-font";
import { GOLD } from "@/lib/brand";

// App icons (browser tab, Android home screen). Generated at build time.
export function generateImageMetadata() {
  return [192, 512].map((s) => ({ id: String(s), size: { width: s, height: s }, contentType: "image/png" }));
}

export default async function Icon({ id }: { id: Promise<string> | string }) {
  const size = Number(await id) || 192;
  return new ImageResponse(<Mark size={size} />, {
    width: size,
    height: size,
    fonts: [{ name: "Anton", data: await anton(), weight: 400, style: "normal" }],
  });
}

export function Mark({ size }: { size: number }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#0b0a08",
        color: GOLD,
        fontFamily: "Anton",
        fontSize: size * 0.36,
        letterSpacing: size * 0.01,
      }}
    >
      ABZ
    </div>
  );
}
