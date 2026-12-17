import { Prisma } from "@prisma/client";
import { crawlerPattern } from "@/lib/analytics/session-presentation";
import type { TrafficFilter } from "@/lib/analytics/traffic";

// Evaluate whole retained sessions before cutting the journey to the requested dates.
// Only ask for a subset of browsers when loading history for the current page.
export function trafficSql(cutoff: Date, traffic: TrafficFilter = "external", keys?: string[]) {
  const browsers = keys ? Prisma.sql`AND "visitorKey" IN (${Prisma.join(keys)})` : Prisma.empty;
  return Prisma.sql`WITH retained AS (
    SELECT "visitorKey", "sessionKey", "visitedAt", id, path,
      ("visitedAt" + interval '330 minutes')::date AS day_ist,
      lower(trim("utmSource")) = 'suchay_release_qa' AS qa,
      "userAgent" ~* ${crawlerPattern} AS bot,
      "userAgent" ~* 'HeadlessChrome|Playwright|Puppeteer|Chrome-Lighthouse|PhantomJS' AS automated
    FROM "PageVisit" WHERE "visitedAt" >= ${cutoff} ${browsers}
  ), intervals AS (
    SELECT "visitorKey", day_ist, path,
      "visitedAt" - lag("visitedAt") OVER (PARTITION BY "visitorKey", day_ist ORDER BY "visitedAt", id) AS gap
    FROM retained
  ), periodic AS (
    SELECT "visitorKey", day_ist FROM intervals GROUP BY "visitorKey", day_ist
    HAVING count(*) >= 10 AND min(path) = max(path)
      AND 3 * count(*) FILTER (WHERE gap BETWEEN interval '29 minutes' AND interval '31 minutes') >= 2 * (count(*) - 1)
  ), signals AS (
    SELECT "visitorKey", "sessionKey", min("visitedAt") AS first_seen,
      bool_or(qa) AS qa, bool_or(bot) AS bot, bool_or(automated) AS automated,
      bool_or(p.day_ist IS NOT NULL) AS periodic
    FROM retained LEFT JOIN periodic p USING ("visitorKey", day_ist)
    GROUP BY "visitorKey", "sessionKey"
  ), classified AS (
    SELECT s.*, CASE
      WHEN d."visitorKey" IS NOT NULL THEN 'own'
      WHEN qa THEN 'qa'
      WHEN bot THEN 'bot'
      WHEN automated OR (periodic AND NOT EXISTS (
        SELECT 1 FROM "VisitorEvent" e WHERE e."visitorKey" = s."visitorKey" AND e."sessionKey" = s."sessionKey"
      )) THEN 'suspected'
      ELSE 'external' END AS traffic
    FROM signals s LEFT JOIN "OwnerDevice" d USING ("visitorKey")
  ), eligible AS (
    SELECT "visitorKey", "sessionKey", traffic, automated, bot,
      first_seen > min(first_seen) OVER (PARTITION BY "visitorKey", traffic) AS prior
    FROM classified ${traffic === "all" ? Prisma.empty : Prisma.sql`WHERE traffic = ${traffic}`}
  )`;
}
