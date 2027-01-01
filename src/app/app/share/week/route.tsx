import { ImageResponse } from "next/og";
import { requireClient } from "@/lib/auth";
import { todayIn } from "@/lib/dates";
import { anton } from "@/lib/brand-font";
import { weekShareData, type WeekShare } from "@/lib/share-week";
import { social } from "@/content/site";
import { GOLD, goldA } from "@/lib/brand";

export const dynamic = "force-dynamic";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const dm = (d: string) => ({ day: Number(d.slice(8)), mon: MONTHS[Number(d.slice(5, 7)) - 1] });
function range(start: string, end: string) {
  const a = dm(start);
  const b = dm(end);
  return a.mon === b.mon ? `${a.day}–${b.day} ${b.mon}` : `${a.day} ${a.mon} – ${b.day} ${b.mon}`;
}
const n = (v: number) => v.toLocaleString("en-GB");
const kg = (v: number) => v.toLocaleString("en-GB", { maximumFractionDigits: 2 });

const BONE = "#f4efe4";
const MUTE = "#cfc9bd";

function Stat({ value, unit, label }: { value: string; unit?: string; label: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", marginTop: 30 }}>
      <div style={{ display: "flex", alignItems: "baseline", color: BONE, fontSize: 112, lineHeight: 1 }}>
        {value}
        {unit && <span style={{ fontSize: 46, color: MUTE, marginLeft: 12 }}>{unit}</span>}
      </div>
      <div style={{ display: "flex", color: MUTE, fontSize: 30, letterSpacing: 6, marginTop: 6 }}>{label}</div>
    </div>
  );
}

function Story({ d }: { d: WeekShare }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: "210px 96px 230px", // Instagram puts its own buttons over the top and bottom
        background: "#0b0a08",
        backgroundImage: `radial-gradient(circle at 88% 6%, ${goldA(0.32)}, transparent 42%), radial-gradient(circle at 0% 100%, ${goldA(0.14)}, transparent 40%)`,
        fontFamily: "Anton",
        color: BONE,
      }}
    >
      <div style={{ display: "flex", fontSize: 40, letterSpacing: 6 }}>
        COACHED BY&nbsp;<span style={{ color: GOLD }}>ABZ</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 64 }}>
        <div style={{ display: "flex", fontSize: 168, lineHeight: 1 }}>MY WEEK</div>
        <div style={{ display: "flex", fontSize: 46, color: GOLD, letterSpacing: 4, marginTop: 4 }}>{range(d.start, d.end)}</div>
        <div style={{ display: "flex", width: 130, height: 8, background: GOLD, marginTop: 32, borderRadius: 4 }} />
      </div>
      <div style={{ display: "flex", flexDirection: "column", marginTop: 12 }}>
        <Stat value={d.planned > 0 ? `${d.workouts}/${d.planned}` : String(d.workouts)} label={d.workouts === 1 ? "WORKOUT DONE" : "WORKOUTS DONE"} />
        {d.volumeKg > 0 && <Stat value={n(d.volumeKg)} unit="KG" label="LIFTED" />}
        {d.avgSteps !== null && <Stat value={n(d.avgSteps)} label="AVERAGE DAILY STEPS" />}
      </div>
      {d.bests.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 48 }}>
          <div style={{ display: "flex", fontSize: 32, color: GOLD, letterSpacing: 6 }}>{d.bests.length > 1 ? "NEW BESTS" : "NEW BEST"}</div>
          {d.bests.map((b) => (
            <div key={b.name} style={{ display: "flex", justifyContent: "space-between", fontSize: 42, marginTop: 10, borderBottom: "2px solid #312e28", paddingBottom: 12 }}>
              <span style={{ display: "flex", maxWidth: 640, overflow: "hidden" }}>{b.name.toUpperCase()}</span>
              <span style={{ display: "flex", color: GOLD }}>{kg(b.kg)} KG</span>
            </div>
          ))}
        </div>
      )}
      <div style={{ display: "flex", flex: 1, minHeight: 40 }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {social.instagram && <div style={{ display: "flex", fontSize: 42, color: GOLD }}>@{social.instagram.toUpperCase()}</div>}
          <div style={{ display: "flex", fontSize: 28, color: MUTE, letterSpacing: 6, marginTop: 6 }}>ONLINE COACHING</div>
        </div>
      </div>
    </div>
  );
}

/** The signed-in client's own "My week" image, story-sized (1080×1920). Made fresh each time, never stored. */
export async function GET() {
  const { user, profile } = await requireClient();
  const data = await weekShareData(profile.id, todayIn(user.timezone));
  return new ImageResponse(<Story d={data} />, {
    width: 1080,
    height: 1920,
    fonts: [{ name: "Anton", data: await anton(), weight: 400, style: "normal" }],
    headers: { "Cache-Control": "private, no-store" },
  });
}
