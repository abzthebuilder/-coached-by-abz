-- CreateTable
CREATE TABLE "FoodPhotoScan" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FoodPhotoScan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FoodPhotoScan_clientId_createdAt_idx" ON "FoodPhotoScan"("clientId", "createdAt");

-- AddForeignKey
ALTER TABLE "FoodPhotoScan" ADD CONSTRAINT "FoodPhotoScan_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "ClientProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
