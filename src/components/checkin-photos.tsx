"use client";
import { useState } from "react";
import { cx } from "@/components/ui";

type Photo = { id: string; day: string; kg: number | null };
type Pose = "FRONT" | "SIDE" | "BACK" | "OTHER";
const POSE_LABEL: Record<Pose, string> = { FRONT: "Front", SIDE: "Side", BACK: "Back", OTHER: "Other" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const short = (day: string) => `${Number(day.slice(8, 10))} ${MONTHS[Number(day.slice(5, 7)) - 1]}`;
const full = (day: string) => `${short(day)} ${day.slice(0, 4)}`;
const kg = (v: number) => `${v.toLocaleString("en-GB", { maximumFractionDigits: 1 })} kg`;

/** Their first photo next to the latest one by this check-in, one pose at a time, same size, same crop. */
export function CheckInPhotos({ photos, nowLabel }: { photos: Partial<Record<Pose, { start: Photo; now: Photo | null }>>; nowLabel: string }) {
  const poses = (Object.keys(POSE_LABEL) as Pose[]).filter((p) => photos[p]);
  const [pose, setPose] = useState<Pose>(poses[0]);
  const pair = photos[pose];
  if (!pair) return null;
  const tile = (p: Photo | null, tag: string, label: string) => (
    <div className="min-w-0">
      <div className="relative overflow-hidden rounded-xl bg-char-2">
        {p ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/photos/${p.id}`} alt={`${POSE_LABEL[pose]} photo, ${label}, ${full(p.day)}${p.kg != null ? `, ${kg(p.kg)}` : ""}`} className="aspect-[3/4] w-full object-cover" />
        ) : (
          <div className="flex aspect-[3/4] items-center justify-center p-3 text-center text-sm text-mute">No newer {POSE_LABEL[pose].toLowerCase()} photo yet</div>
        )}
        <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-bone backdrop-blur">{tag}</span>
        {p && (
          <span aria-hidden className="absolute inset-x-2 bottom-2 flex flex-wrap items-end justify-between gap-1 text-xs font-semibold">
            <span className="whitespace-nowrap rounded-full bg-ink/80 px-2 py-1 text-bone backdrop-blur">{short(p.day)}</span>
            {p.kg != null && <span className="whitespace-nowrap rounded-full bg-gold px-2 py-1 text-ink tabular-nums">{kg(p.kg)}</span>}
          </span>
        )}
      </div>
    </div>
  );
  return (
    <div className="space-y-3">
      {poses.length > 1 && (
        <div role="group" aria-label="Pose" className="flex flex-wrap gap-2">
          {poses.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={pose === p}
              onClick={() => setPose(p)}
              className={cx("press min-h-11 rounded-lg px-4 text-sm font-semibold", pose === p ? "bg-gold text-ink" : "bg-char-2 text-mute hover:text-bone")}
            >
              {POSE_LABEL[p]}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {tile(pair.start, "Start", "start")}
        {tile(pair.now, nowLabel, nowLabel.toLowerCase())}
      </div>
    </div>
  );
}
