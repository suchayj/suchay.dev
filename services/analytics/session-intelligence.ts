import { trafficSql } from "./traffic-sql";
import { trafficReason, type Traffic, type TrafficFilter } from "@/lib/analytics/traffic";
import { navigationType } from "@/lib/analytics/navigation";
import { Prisma, type PageVisit, type VisitorEvent } from "@prisma/client";
import { prisma } from "@/lib/db";
import { VISITOR_PAGE_SIZE, getVisitorRetentionCutoff, resolveVisitorFilter, type VisitorFilterInput } from "@/lib/analytics/visitor-presentation";
import { anonymousSessionId, anonymousVisitorLabel, classifySource, observedDuration, parseUserAgent, readablePath, type DeviceKind, type SourceKind } from "@/lib/analytics/session-presentation";

export type SessionFilters = VisitorFilterInput & { ownership?: TrafficFilter; visitor?: "all" | "new" | "returning"; device?: "all" | DeviceKind; source?: "all" | SourceKind };
export type SessionRequest = { page?: number; filters?: SessionFilters; selectedSessionKey?: string; exportAll?: boolean };

type SessionRow = { sessionKey: string; visitorKey: string; startAt: Date; endAt: Date; pageCount: bigint; traffic: Traffic; automated: boolean | null; bot: boolean | null; prior: boolean };
type StatsRow = { sessions: bigint; visitors: bigint; pageViews: bigint; refreshes: bigint; navigations: bigint; newVisitors: bigint; returningVisitors: bigint; resumeViews: bigint; contactOpens: bigint; productOpens: bigint };

// Earlier Cloudflare-proxied requests could locate the edge rather than the visitor.
const trustedProxyLookupStart = new Date("2026-12-17T19:06:55Z");

const eventLabels: Record<string, string> = {
  RESUME_VIEWED: "Résumé viewed", CONTACT_OPENED: "Contact opened", EMAIL_CONTINUE_CLICKED: "Email draft continued",
  RENTORA_OPENED: "Rentora opened", EDVORA_OPENED: "Edvora opened", LOOM_OPENED: "Loom opened",
  GITHUB_OPENED: "GitHub opened", LINKEDIN_OPENED: "LinkedIn opened",
};

function baseSql(filters: SessionFilters, now: Date) {
  const retentionCutoff = getVisitorRetentionCutoff(now);
  const date = resolveVisitorFilter(filters, now);
  const start = date.startAt && date.startAt > retentionCutoff ? date.startAt : retentionCutoff;
  const conditions = [Prisma.sql`"visitedAt" >= ${start}`];
  if (date.endAt) conditions.push(Prisma.sql`"visitedAt" < ${date.endAt}`);
  return { date, start, retentionCutoff, where: Prisma.join(conditions, " AND ") };
}

function sessionFilterSql(filters: SessionFilters) {
  const conditions: Prisma.Sql[] = [];
  if (filters.visitor === "new") conditions.push(Prisma.sql`NOT s.prior`);
  if (filters.visitor === "returning") conditions.push(Prisma.sql`s.prior`);
  if (filters.device && filters.device !== "all") {
    const expression = filters.device === "Tablet" ? "%tablet%" : filters.device === "Mobile" ? "%mobile%" : filters.device === "Desktop" ? "%" : "__unknown__";
    if (filters.device === "Desktop") conditions.push(Prisma.sql`COALESCE(first_visit."userAgent", '') NOT ILIKE '%mobile%' AND COALESCE(first_visit."userAgent", '') NOT ILIKE '%tablet%'`);
    else if (filters.device === "Unknown") conditions.push(Prisma.sql`first_visit."userAgent" IS NULL`);
    else conditions.push(Prisma.sql`first_visit."userAgent" ILIKE ${expression}`);
  }
  if (filters.source && filters.source !== "all") {
    if (filters.source === "Direct") conditions.push(Prisma.sql`first_visit."utmSource" IS NULL AND first_visit."referrer" IS NULL`);
    else if (filters.source === "UTM/campaign") conditions.push(Prisma.sql`first_visit."utmSource" IS NOT NULL`);
    else if (filters.source === "Google") conditions.push(Prisma.sql`(LOWER(COALESCE(first_visit."utmSource", '')) = 'google' OR first_visit."referrer" ILIKE '%google.%')`);
    else if (filters.source === "LinkedIn") conditions.push(Prisma.sql`(LOWER(COALESCE(first_visit."utmSource", '')) = 'linkedin' OR first_visit."referrer" ILIKE '%linkedin.%')`);
    else conditions.push(Prisma.sql`first_visit."utmSource" IS NULL AND first_visit."referrer" IS NOT NULL AND first_visit."referrer" NOT ILIKE '%google.%' AND first_visit."referrer" NOT ILIKE '%linkedin.%'`);
  }
  return conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, " AND ")}` : Prisma.empty;
}

function sessionCte(where: Prisma.Sql, traffic: Prisma.Sql) {
  return Prisma.sql`${traffic}, counts AS (
    SELECT "sessionKey", "visitorKey", MIN("visitedAt") AS "startAt", MAX("visitedAt") AS "endAt", COUNT(*)::bigint AS "pageCount",
      COUNT(*) FILTER (WHERE "navigationType" = 'reload') AS refreshes,
      COUNT(*) FILTER (WHERE "navigationType" IN ('navigate', 'route', 'back_forward')) AS navigations,
      (ARRAY_AGG("id" ORDER BY "visitedAt" ASC, "id" ASC))[1] AS "firstVisitId"
    FROM "PageVisit" WHERE ${where} GROUP BY "sessionKey", "visitorKey"
  ), s AS (
    SELECT counts.*, eligible.traffic, eligible.automated, eligible.bot, eligible.prior
    FROM counts JOIN eligible USING ("visitorKey", "sessionKey")
  ), filtered AS (
    SELECT s.* FROM s JOIN "PageVisit" first_visit ON first_visit."id" = s."firstVisitId"
  `;
}

export async function getSessionIntelligence(request: SessionRequest = {}) {
  const now = new Date();
  const filters = request.filters ?? {};
  const { date, start, retentionCutoff, where } = baseSql(filters, now);
  const sessionWhere = sessionFilterSql(filters);
  const cte = sessionCte(where, trafficSql(retentionCutoff, filters.ownership));
  const eventWindow = date.endAt ? Prisma.sql`AND e."occurredAt" < ${date.endAt}` : Prisma.empty;
  const matchedEvents = Prisma.sql`FROM "VisitorEvent" e JOIN filtered f USING ("visitorKey", "sessionKey")
    WHERE e."occurredAt" >= ${start} ${eventWindow}`;
  // One classified snapshot for counts and pagination. A left join preserves zero totals on empty pages.
  const requested = Math.max(1, request.page ?? 1);
  const limit = request.exportAll ? Prisma.empty : Prisma.sql`
    LIMIT ${VISITOR_PAGE_SIZE}
    OFFSET LEAST(${requested - 1}::bigint, GREATEST(stats.sessions - 1, 0) / ${VISITOR_PAGE_SIZE}) * ${VISITOR_PAGE_SIZE}`;
  const result = await prisma.$queryRaw<(StatsRow & SessionRow)[]>(Prisma.sql`${cte} ${sessionWhere}), stats AS (SELECT
    COUNT(*)::bigint AS sessions,
    COUNT(DISTINCT "visitorKey")::bigint AS visitors,
    COALESCE(SUM("pageCount"), 0)::bigint AS "pageViews",
    COALESCE(SUM(refreshes), 0)::bigint AS refreshes,
    COALESCE(SUM(navigations), 0)::bigint AS navigations,
    COUNT(DISTINCT "visitorKey") FILTER (WHERE NOT prior) AS "newVisitors",
    COUNT(DISTINCT "visitorKey") FILTER (WHERE prior) AS "returningVisitors",
    (SELECT COUNT(*) ${matchedEvents} AND e."type" = 'RESUME_VIEWED')::bigint AS "resumeViews",
    (SELECT COUNT(*) ${matchedEvents} AND e."type" = 'CONTACT_OPENED')::bigint AS "contactOpens",
    (SELECT COUNT(*) ${matchedEvents} AND e."type" IN ('RENTORA_OPENED', 'EDVORA_OPENED', 'LOOM_OPENED'))::bigint AS "productOpens"
    FROM filtered)
    SELECT stats.*, page.* FROM stats LEFT JOIN LATERAL (
      SELECT "sessionKey", "visitorKey", "startAt", "endAt", "pageCount", traffic, automated, bot, prior
      FROM filtered ORDER BY "startAt" DESC, "sessionKey" DESC, "visitorKey" DESC ${limit}
    ) page ON true ORDER BY page."startAt" DESC, page."sessionKey" DESC, page."visitorKey" DESC`);
  const stats = result[0];
  const totalSessions = Number(stats?.sessions ?? 0);
  const pageSize = request.exportAll ? Math.max(1, totalSessions) : VISITOR_PAGE_SIZE;
  const totalPages = Math.max(1, Math.ceil(totalSessions / pageSize));
  const page = Math.min(requested, totalPages);
  const rows = totalSessions ? result : [];
  const sessionKeys = rows.map((row) => row.sessionKey);
  const visitorKeys = [...new Set(rows.map((row) => row.visitorKey))];
  const window = { gte: start, lt: date.endAt };
  const [pageVisits, events, visitorVisits, devices] = await Promise.all([
    sessionKeys.length ? prisma.pageVisit.findMany({ where: { sessionKey: { in: sessionKeys }, visitedAt: window }, orderBy: [{ visitedAt: "asc" }, { id: "asc" }] }) : [],
    sessionKeys.length ? prisma.visitorEvent.findMany({ where: { sessionKey: { in: sessionKeys }, occurredAt: window }, orderBy: [{ occurredAt: "asc" }, { id: "asc" }] }) : [],
    visitorKeys.length ? prisma.$queryRaw<HistoryVisit[]>(Prisma.sql`
      ${trafficSql(retentionCutoff, filters.ownership, visitorKeys)}
      SELECT "visitorKey", "sessionKey", "visitedAt", path, traffic, v."navigationType"
      FROM "PageVisit" v JOIN eligible USING ("visitorKey", "sessionKey")
      WHERE "visitedAt" >= ${retentionCutoff} ORDER BY "visitedAt", id`) : [],
    visitorKeys.length && (filters.ownership === "all" || filters.ownership === "own")
      ? prisma.ownerDevice.findMany({ where: { visitorKey: { in: visitorKeys } }, select: { visitorKey: true, name: true } }) : [],
  ]);
  const sessions = rows.map(row => {
    const matches = (item: { visitorKey: string; sessionKey: string }) =>
      item.visitorKey === row.visitorKey && item.sessionKey === row.sessionKey;
    const history = visitorVisits.filter(visit => visit.visitorKey === row.visitorKey && visit.traffic === row.traffic);
    return {
      ...buildSession(row, pageVisits.filter(matches), events.filter(matches), history),
      ownerDeviceName: devices.find(device => device.visitorKey === row.visitorKey)?.name ?? null,
    };
  });
  const metrics = {
    anonymousVisitors: Number(stats?.visitors ?? 0),
    sessions: totalSessions,
    pageViews: Number(stats?.pageViews ?? 0),
    refreshes: Number(stats.refreshes),
    navigations: Number(stats.navigations),
    unknownLoads: Number(stats.pageViews - stats.refreshes - stats.navigations),
    newVisitors: Number(stats?.newVisitors ?? 0),
    returningVisitors: Number(stats?.returningVisitors ?? 0),
    resumeViews: Number(stats?.resumeViews ?? 0),
    contactOpens: Number(stats?.contactOpens ?? 0),
    productOpens: Number(stats?.productOpens ?? 0),
  };
  return { sessions, metrics, pagination: { page, totalPages, totalSessions, pageSize }, filter: date, retentionCutoff };
}

type HistoryVisit = Pick<PageVisit, "visitorKey" | "sessionKey" | "visitedAt" | "path" | "navigationType"> & { traffic: Traffic };
function buildSession(row: SessionRow, visits: PageVisit[], events: VisitorEvent[], history: HistoryVisit[]) {
  const landing = visits[0];
  const located = visits.find(visit => visit.city || visit.region || visit.country);
  const allSessionKeys = new Set(history.map((visit) => visit.sessionKey));
  const previousSessionMap = new Map<string, HistoryVisit[]>();
  for (const visit of history) {
    if (visit.sessionKey === row.sessionKey) continue;
    const existing = previousSessionMap.get(visit.sessionKey) ?? [];
    existing.push(visit);
    previousSessionMap.set(visit.sessionKey, existing);
  }
  const previousSessions = [...previousSessionMap.entries()].map(([sessionKey, sessionVisits]) => ({
    sessionId: anonymousSessionId(sessionKey),
    startAt: sessionVisits[0].visitedAt,
    pageCount: sessionVisits.length,
    journey: sessionVisits.map(visit => readablePath(visit.path) + (visit.navigationType === "reload" ? " (refresh)" : "")),
  })).sort((a, b) => b.startAt.getTime() - a.startAt.getTime()).slice(0, 5);
  const source = classifySource({ utmSource: landing?.utmSource ?? null, utmMedium: landing?.utmMedium ?? null, utmCampaign: landing?.utmCampaign ?? null, referrer: landing?.referrer ?? null });
  const agent = parseUserAgent(landing?.userAgent ?? null);
  return {
    sessionId: anonymousSessionId(row.sessionKey),
    visitorLabel: anonymousVisitorLabel(row.visitorKey),
    traffic: row.traffic,
    trafficReason: trafficReason(row.traffic, Boolean(row.automated)),
    returning: row.prior,
    startAt: row.startAt,
    endAt: row.endAt,
    pageCount: Number(row.pageCount),
    duration: observedDuration(row.startAt, row.endAt, Number(row.pageCount)),
    journey: visits.map((visit, index) => ({ navigationType: navigationType(visit.navigationType), path: visit.path, label: readablePath(visit.path), visitedAt: visit.visitedAt, secondsToNext: visits[index + 1] ? Math.floor((visits[index + 1].visitedAt.getTime() - visit.visitedAt.getTime()) / 1000) : null })),
    device: { ...agent, crawler: Boolean(row.bot) },
    source,
    possibleProxy: Boolean(located && located.visitedAt < trustedProxyLookupStart),
    location: [located?.city, located?.region, located?.country].filter(Boolean).join(", ") || null,
    context: landing ? { viewportWidth: landing.viewportWidth, viewportHeight: landing.viewportHeight, browserLanguage: landing.browserLanguage, browserTimezone: landing.browserTimezone, referrer: landing.referrer, utmSource: landing.utmSource, utmMedium: landing.utmMedium, utmCampaign: landing.utmCampaign, utmContent: landing.utmContent, utmTerm: landing.utmTerm } : null,
    engagement: events.map((event) => ({ type: event.type, label: eventLabels[event.type], occurredAt: event.occurredAt })),
    visitor: { firstSeen: history[0]?.visitedAt ?? row.startAt, lastSeen: history.at(-1)?.visitedAt ?? row.endAt, sessions: allSessionKeys.size, pageViews: history.length, previousSessions },
  };
}
