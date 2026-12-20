-- Body stats for the maintenance-calorie calculator. All optional, entered by the coach.

-- CreateEnum
CREATE TYPE "Sex" AS ENUM ('MALE', 'FEMALE');

-- CreateEnum
CREATE TYPE "ActivityLevel" AS ENUM ('SEDENTARY', 'LIGHT', 'MODERATE', 'VERY_ACTIVE', 'EXTRA_ACTIVE');

-- AlterTable
ALTER TABLE "ClientProfile" ADD COLUMN "activityLevel" "ActivityLevel",
ADD COLUMN "birthYear" INTEGER,
ADD COLUMN "bodyFatPct" DOUBLE PRECISION,
ADD COLUMN "heightCm" DOUBLE PRECISION,
ADD COLUMN "sex" "Sex";
