-- Historical loads have no browser navigation evidence.
ALTER TABLE "PageVisit" ADD COLUMN "navigationType" TEXT;
