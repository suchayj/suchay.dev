import { execFileSync } from "node:child_process";
import { setTimeout as pause } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import {
  candidates,
  project,
  protectedSet,
  repository,
  unchanged,
} from "./asset-policy.mjs";

const api = "https://api.github.com/repos/" + repository;
const protection =
  "https://loom.techkaps.com/api/releases/protected-builds?project=" + project;

function client() {
  const token = execFileSync(
    "gh",
    ["auth", "token", "--hostname", "github.com"],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    },
  ).trim();
  if (!/^[a-zA-Z0-9_]{20,255}$/.test(token))
    throw new Error("GitHub login required.");
  async function request(url, method = "GET") {
    const response = await fetch(url, {
      method,
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
      headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    });
    if (response.status !== (method === "DELETE" ? 204 : 200)) {
      await response.body?.cancel();
      throw new Error(
        "Retention request failed (HTTP " + response.status + ").",
      );
    }
    if (method === "GET") return response.json();
  }
  return {
    get: (path) => request(api + path),
    remove: (path) => request(api + path, "DELETE"),
    protected: async () => protectedSet(await request(protection)),
    delay: () => pause(1000),
  };
}

async function inventory(service) {
  const releases = [];
  for (let page = 1; page <= 100; page++) {
    const data = await service.get("/releases?per_page=100&page=" + page);
    if (!Array.isArray(data)) throw new Error("Unexpected GitHub inventory.");
    releases.push(...data);
    if (data.length < 100) return releases;
  }
  throw new Error("Incomplete GitHub inventory.");
}

async function verifyTag(service, tag) {
  const ref = await service.get("/git/ref/tags/" + tag);
  if (
    ref.ref !== "refs/tags/" + tag ||
    ref.object?.type !== "commit" ||
    ref.object.sha !== tag.slice(7)
  )
    throw new Error("Unexpected build tag target.");
}

// Build the entire plan before writing. Only exact generated release IDs and
// their direct commit tags may be deleted. Revalidate every candidate in turn.
export async function retain(service, currentTag, preview = false) {
  const older = candidates(await inventory(service), currentTag);
  const pinned = older.length ? await service.protected() : new Set();
  const eligible = older.filter((r) => !pinned.has(r.tag_name.slice(7)));
  const result = {
    repository,
    protectedOlder: older.length - eligible.length,
    eligible: eligible.length,
    removed: 0,
    bytes: 0,
  };
  for (const release of eligible) {
    const tag = release.tag_name;
    const path = "/releases/" + release.id;
    if (!preview) {
      const latest = await service.get(path);
      if (!unchanged(release, latest))
        throw new Error("Build changed during retention.");
      await verifyTag(service, tag);
      if ((await service.protected()).has(tag.slice(7))) continue;
      await service.remove(path);
      await service.delay();
      await verifyTag(service, tag);
      await service.remove("/git/refs/tags/" + tag);
      result.removed++;
      console.log("Removed", repository, tag);
      await service.delay();
    }
    result.bytes += release.assets.reduce((sum, item) => sum + item.size, 0);
  }
  return result;
}

export async function checkPublishedBuilds(tag, preview = false) {
  try {
    const result = await retain(client(), tag, preview);
    console.log(preview ? "Retention preview" : "Retention complete", result);
  } catch (error) {
    const status =
      error.message?.match(/HTTP \d{3}/)?.[0] ?? "check GitHub and Loom access";
    throw new Error(
      "Retention incomplete (" + status + "). Retry npm run release:retain.",
    );
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const args = process.argv.slice(2);
  if (args.length !== 1 || !["--preview", "--apply"].includes(args[0]))
    throw new Error("Choose --preview or --apply.");
  await checkPublishedBuilds(undefined, args[0] === "--preview");
}
