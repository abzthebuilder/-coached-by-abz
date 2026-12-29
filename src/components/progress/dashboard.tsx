import { db } from "@/lib/db";
import { activePlan, liftHistory, loadDayPoints, plannedPerWeek } from "@/lib/progress";
import { weekSummary } from "@/lib/metrics";
import { WeekSummary } from "./week-summary";
import { TrendChart } from "./trend-chart";
import { Lifts } from "./lifts";
import { MeasurementCompare, PhotoCompare } from "./compare";
import { Card, TabNav } from "@/components/ui";
import type { ReactNode } from "react";

export const PROGRESS_TABS = ["trends", "measurements", "photos", "lifts"] as const;
export type ProgressTab = (typeof PROGRESS_TABS)[number];

export function asTab(v: string | string[] | undefined): ProgressTab {
  return PROGRESS_TABS.includes(v as ProgressTab) ? (v as ProgressTab) : "trends";
}

/**
 * Progress for one client. Callers must have already checked access
 * (requireClient for the client's own page, requireCoachedClient for the coach).
 */
export async function ProgressDashboard({
  clientId,
  today,
  goal,
  tab,
  hrefFor,
  measurementForm,
  photoForm,
  photoDelete,
}: {
  clientId: string;
  today: string;
  goal: "FAT_LOSS" | "MUSCLE_GAIN" | "RECOMP" | "STRENGTH";
  tab: ProgressTab;
  hrefFor: (tab: ProgressTab) => string;
  measurementForm?: ReactNode;
  photoForm?: ReactNode;
  photoDelete?: (fd: FormData) => Promise<void>;
}) {
  const [points, plan, prof] = await Promise.all([
    loadDayPoints(clientId, today),
    activePlan(clientId),
    db.clientProfile.findUnique({ where: { id: clientId }, select: { goalWeightKg: true } }),
  ]);
  const week = weekSummary(points, today, plannedPerWeek(plan, today));

  let body: ReactNode = null;
  if (tab === "trends") {
    body = <TrendChart points={points.slice(-90)} goalWeightKg={prof?.goalWeightKg ?? null} />;
  } else if (tab === "lifts") {
    body = <Lifts lifts={await liftHistory(clientId)} />;
  } else if (tab === "measurements") {
    const items = await db.measurement.findMany({ where: { clientId }, orderBy: { day: "asc" } });
    body = (
      <div className="space-y-5">
        <MeasurementCompare items={items} />
        {measurementForm}
      </div>
    );
  } else if (tab === "photos") {
    const photos = await db.progressPhoto.findMany({ where: { clientId }, orderBy: { day: "asc" }, select: { id: true, day: true, pose: true } });
    body = (
      <div className="space-y-5">
        {photoForm}
        <PhotoCompare photos={photos} deleteAction={photoDelete} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <WeekSummary w={week} goal={goal} />
      <TabNav
        label="Progress sections"
        scroll={false}
        items={PROGRESS_TABS.map((t) => ({ href: hrefFor(t), label: t.charAt(0).toUpperCase() + t.slice(1), current: tab === t }))}
      />
      <Card>{body}</Card>
    </div>
  );
}
