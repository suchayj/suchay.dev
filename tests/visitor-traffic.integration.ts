import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test, after } from "node:test";
import { prisma } from "@/lib/db";
import { startOfIndiaDay, todayDateInput } from "@/lib/analytics/visitor-presentation";
import { getSessionIntelligence } from "@/services/analytics/session-intelligence";
import { registerOwnerDevice } from "@/services/analytics/register-owner-device";

const url = new URL(process.env.DATABASE_URL!);
assert.equal(url.host, "localhost:5436");
assert.equal(url.pathname, "/careeros");
assert.equal(url.searchParams.get("schema"), "careeros_ui_qa");
after(() => prisma.$disconnect());

test("traffic is separated before filters, pagination, browser history and actions", async () => {
  const [target] = await prisma.$queryRaw<{ schema: string }[]>`SELECT current_schema() AS schema`;
  assert.equal(target.schema, "careeros_ui_qa");
  const time = startOfIndiaDay().getTime() - 3 * 86400000;
  const at = (minutes: number) => new Date(time + minutes * 60000);
  const filters = { preset: "custom", start: todayDateInput(at(0)) };
  const keys = () => ({ visitorKey: randomUUID(), sessionKey: randomUUID() });
  const browser = keys(), normal = { ...keys(), visitorKey: browser.visitorKey };
  const owner = keys(), bot = keys(), cadence = keys(), mixed = keys();
  const account = await prisma.user.create({ data: { email: randomUUID() + "@example.invalid", passwordHash: "fixture" } });
  await prisma.$transaction(tx => registerOwnerDevice(tx, account.id, owner.visitorKey, "Chrome"));
  const periodic = Array.from({ length: 12 }, (_, i) => ({
    ...cadence, sessionKey: randomUUID(), path: "/", visitedAt: at(i * 30),
  }));
  await prisma.pageVisit.createMany({ data: [
    { ...browser, visitedAt: at(-1), path: "/", utmSource: "suchay_release_qa", userAgent: "HeadlessChrome" },
    { ...browser, visitedAt: at(1), path: "/resume", navigationType: "route" },
    { ...normal, visitedAt: at(50), path: "/", city: "Singapore", utmSource: "qa_news", navigationType: "navigate" },
    { ...normal, visitedAt: at(51), path: "/", navigationType: "reload" },
    { ...normal, visitedAt: at(52), path: "/about", navigationType: "route" },
    { ...owner, visitedAt: at(4), path: "/" },
    { ...bot, visitedAt: at(13), path: "/" },
    { ...bot, visitedAt: at(14), path: "/timeline", userAgent: "Meta-ExternalCrawler/1.1" },
    { ...keys(), visitedAt: at(15), path: "/", userAgent: "HeadlessChrome/130.0" },
    ...periodic,
    ...periodic.map((visit, i) => ({ ...visit, ...mixed, path: i ? "/" : "/timeline" })),
    ...Array.from({ length: 25 }, () => ({ ...keys(), path: "/", visitedAt: at(8) })),
  ] });
  await prisma.visitorEvent.createMany({ data: [
    { ...browser, type: "RESUME_VIEWED", path: "/resume", occurredAt: at(1) },
    { ...cadence, sessionKey: periodic[0].sessionKey, type: "CONTACT_OPENED", path: "/", occurredAt: at(0) },
  ] });

  const visitors = await getSessionIntelligence({ filters });
  const older = await getSessionIntelligence({ filters, page: 2 });
  const pastEnd = await getSessionIntelligence({ filters, page: 100 });
  assert.equal(pastEnd.pagination.page, 2);
  assert.deepEqual(pastEnd.sessions, older.sessions);
  const empty = await getSessionIntelligence({ filters: { ...filters, source: "LinkedIn" } });
  assert.deepEqual(empty.sessions, []);
  assert.equal(empty.pagination.page, 1);
  assert.ok(Object.values(empty.metrics).every(count => count === 0));
  const combined = visitors.sessions.concat(older.sessions);
  assert.equal(visitors.sessions.length, 25);
  assert.equal(older.sessions.length, 3);
  assert.equal(new Set(combined.map(s => s.sessionId)).size, 28);
  assert.equal(visitors.metrics.refreshes, 1);
  assert.equal(visitors.metrics.navigations, 2);
  assert.equal(visitors.metrics.unknownLoads, 38);
  assert.equal(visitors.metrics.resumeViews, 0);
  assert.equal(visitors.metrics.contactOpens, 1);
  const real = combined.find(s => s.location === "Singapore")!;
  assert.deepEqual(real.journey.map(step => step.navigationType), ["navigate", "reload", "route"]);
  assert.equal(real.returning, false);
  assert.equal(real.visitor.sessions, 1);
  assert.equal(real.visitor.previousSessions.length, 0);
  assert.equal((await getSessionIntelligence({ filters: { ...filters, visitor: "returning" } })).metrics.sessions, 0);

  for (const [ownership, count] of [["bot", 1], ["qa", 1], ["suspected", 12], ["own", 1], ["all", 43]] as const) {
    const result = await getSessionIntelligence({ filters: { ...filters, ownership }, exportAll: true });
    assert.equal(result.metrics.sessions, count, ownership);
    assert.equal(result.sessions.length, count);
    if (ownership !== "all") assert.ok(result.sessions.every(s => s.traffic === ownership));
    if (ownership === "qa") {
      assert.equal(result.metrics.resumeViews, 1);
      assert.equal(result.metrics.pageViews, 1);
      assert.equal(result.sessions[0].visitor.pageViews, 2);
    }
    if (ownership === "bot") assert.equal(result.sessions[0].device.crawler, true);
    if (ownership === "all") {
      assert.equal(result.metrics.pageViews, 57);
      assert.equal(result.sessions.find(s => s.location === "Singapore")?.visitor.sessions, 1);
    }
  }
  assert.equal(await prisma.pageVisit.count({ where: { visitedAt: { gte: at(-1), lt: at(1440) } } }), 58);
});
