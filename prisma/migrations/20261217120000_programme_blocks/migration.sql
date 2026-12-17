-- Programme structure: a plan has a start day and blocks of weeks; each workout has days of the week and a focus.

-- AlterTable
ALTER TABLE "WorkoutTemplate" ADD COLUMN "focus" TEXT NOT NULL DEFAULT '';

-- Week 1 of an existing plan starts on the day the plan was created (UK time).
ALTER TABLE "TrainingPlan" ADD COLUMN "startDay" TEXT;
UPDATE "TrainingPlan" SET "startDay" = to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Europe/London', 'YYYY-MM-DD');
ALTER TABLE "TrainingPlan" ALTER COLUMN "startDay" SET NOT NULL;

-- CreateTable
CREATE TABLE "PlanBlock" (
    "id" TEXT NOT NULL,
    "planId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL DEFAULT '',
    "weeks" INTEGER NOT NULL DEFAULT 4,

    CONSTRAINT "PlanBlock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PlanBlock_planId_idx" ON "PlanBlock"("planId");

-- AddForeignKey
ALTER TABLE "PlanBlock" ADD CONSTRAINT "PlanBlock_planId_fkey" FOREIGN KEY ("planId") REFERENCES "TrainingPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Every existing plan becomes a single block that runs at least four weeks past today,
-- so no current client suddenly sees their plan as finished.
INSERT INTO "PlanBlock" ("id", "planId", "order", "name", "weeks")
SELECT 'blk_' || "id", "id", 0, '', LEAST(52, GREATEST(4, FLOOR(EXTRACT(EPOCH FROM (now() - "createdAt")) / 604800)::INTEGER + 5))
FROM "TrainingPlan";

-- AlterTable
ALTER TABLE "PlanWorkout" ADD COLUMN "blockId" TEXT,
ADD COLUMN "days" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
ADD COLUMN "focus" TEXT NOT NULL DEFAULT '';

UPDATE "PlanWorkout" SET "blockId" = 'blk_' || "planId";

-- Spread each plan's workouts over the week in their current order, using its workouts-per-week
-- (e.g. Upper + Lower at 4 a week -> Upper on days 1 and 4, Lower on days 2 and 5).
WITH spread(p, slot, day) AS (VALUES
  (1, 0, 1),
  (2, 0, 1), (2, 1, 4),
  (3, 0, 1), (3, 1, 3), (3, 2, 5),
  (4, 0, 1), (4, 1, 2), (4, 2, 4), (4, 3, 5),
  (5, 0, 1), (5, 1, 2), (5, 2, 3), (5, 3, 5), (5, 4, 6),
  (6, 0, 1), (6, 1, 2), (6, 2, 3), (6, 3, 4), (6, 4, 5), (6, 5, 6),
  (7, 0, 1), (7, 1, 2), (7, 2, 3), (7, 3, 4), (7, 4, 5), (7, 5, 6), (7, 6, 7)
),
ranked AS (
  SELECT w."id",
         (ROW_NUMBER() OVER (PARTITION BY w."planId" ORDER BY w."order", w."id") - 1)::INTEGER AS r,
         (COUNT(*) OVER (PARTITION BY w."planId"))::INTEGER AS n,
         p."workoutsPerWeek" AS wpw
  FROM "PlanWorkout" w
  JOIN "TrainingPlan" p ON p."id" = w."planId"
),
assigned AS (
  SELECT ranked."id", ARRAY_AGG(s.day ORDER BY s.day) AS days
  FROM ranked
  JOIN spread s ON s.p = LEAST(7, GREATEST(ranked.wpw, ranked.n)) AND s.slot % ranked.n = ranked.r
  GROUP BY ranked."id"
)
UPDATE "PlanWorkout" w SET "days" = assigned.days FROM assigned WHERE assigned."id" = w."id";

ALTER TABLE "PlanWorkout" ALTER COLUMN "blockId" SET NOT NULL;

-- CreateIndex
CREATE INDEX "PlanWorkout_blockId_idx" ON "PlanWorkout"("blockId");

-- AddForeignKey
ALTER TABLE "PlanWorkout" ADD CONSTRAINT "PlanWorkout_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "PlanBlock"("id") ON DELETE CASCADE ON UPDATE CASCADE;
