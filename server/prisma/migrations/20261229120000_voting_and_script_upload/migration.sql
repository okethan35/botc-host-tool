-- CreateEnum
CREATE TYPE "NominationStatus" AS ENUM ('open', 'closed');

-- DropIndex
DROP INDEX "Role_name_key";

-- AlterTable
ALTER TABLE "Player" ADD COLUMN     "butlerMasterId" TEXT,
ADD COLUMN     "ghostVoteUsed" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Role" ADD COLUMN     "catalogKey" TEXT,
ADD COLUMN     "iconUrl" TEXT;

-- Correct the Boomdandy's spelling first (same approach as the Shugenja fix),
-- so the re-seed updates this row instead of orphaning it.
UPDATE "Role" SET "name" = 'Boomdandy' WHERE "name" = 'Boomdaddy';

-- Every role that exists at migration time belongs to the seeded catalog.
UPDATE "Role" SET "catalogKey" = "name";

-- CreateTable
CREATE TABLE "Nomination" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "dayNumber" INTEGER NOT NULL,
    "nominatorId" TEXT,
    "nomineeId" TEXT NOT NULL,
    "status" "NominationStatus" NOT NULL DEFAULT 'open',
    "voterIds" TEXT[],
    "ghostVoterIds" TEXT[],
    "votesNeeded" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Nomination_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Nomination_gameId_idx" ON "Nomination"("gameId");

-- CreateIndex
CREATE UNIQUE INDEX "Role_catalogKey_key" ON "Role"("catalogKey");

-- AddForeignKey
ALTER TABLE "Nomination" ADD CONSTRAINT "Nomination_gameId_fkey" FOREIGN KEY ("gameId") REFERENCES "Game"("id") ON DELETE CASCADE ON UPDATE CASCADE;

