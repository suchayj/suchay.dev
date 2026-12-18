import test from "node:test";
import assert from "node:assert/strict";
import {
  candidates,
  project,
  repository,
  protectedSet,
} from "./asset-policy.mjs";
import { retain } from "./github-retention.mjs";

const sha = (n) => n.toString(16).padStart(40, "0");
function bundle(id) {
  const file = project + "-" + sha(id) + "-linux-x64.tar.gz";
  return {
    id,
    tag_name: "bundle-" + sha(id),
    draft: false,
    prerelease: false,
    body: "",
    immutable: false,
    published_at: new Date(1700000000000 + id * 1000).toISOString(),
    assets: [file, file + ".sha256"].map((name, i) => ({
      name,
      size: 55,
      id: id * 2 + i,
      state: "uploaded",
    })),
  };
}
const releases = Array.from({ length: 21 }, (_, i) => bundle(i + 1));
const expected = bundle(1);
const current = bundle(21).tag_name;
function mock() {
  const writes = [];
  const service = {
    protected: async () => new Set(),
    delay: async () => {},
    remove: async (path) => writes.push(path),
    get: async (path) => {
      if (path.startsWith("/releases?")) return releases;
      if (path === "/releases/1") return expected;
      if (path === "/git/ref/tags/" + expected.tag_name)
        return {
          ref: "refs/tags/" + expected.tag_name,
          object: { sha: sha(1), type: "commit" },
        };
      throw new Error("Unexpected request");
    },
  };
  return { service, writes };
}

test("keeps newest 20 plus pins and excludes foreign, semantic and incomplete releases", () => {
  assert.deepEqual(candidates(releases, current), [expected]);
  assert.deepEqual(candidates(releases, expected.tag_name), []);
  for (const changes of [
    { immutable: true },
    { draft: true },
    { prerelease: true },
    { body: "<!-- loom:retain -->" },
    { assets: [] },
    { tag_name: "v1.0.0" },
    { assets: [...expected.assets, { name: "personal" }] },
    { assets: expected.assets.map((a) => ({ ...a, name: "other-" + a.name })) },
  ]) {
    assert.deepEqual(
      candidates([{ ...expected, ...changes }, ...releases.slice(1)], current),
      [],
    );
  }
  assert.throws(() => candidates([...releases, expected], current));
  assert.throws(() => candidates(releases, "bundle-" + sha(55)));
});

test("requires a recent complete response for this exact repository", () => {
  const now = Date.now();
  const data = {
    repository,
    complete: true,
    generatedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 30000).toISOString(),
    protectedCommits: [sha(1)],
  };
  assert.ok(protectedSet(data, now).has(sha(1)));
  for (const bad of [
    { repository: "other" },
    { complete: false },
    { protectedCommits: ["main"] },
    { expiresAt: new Date(now).toISOString() },
    { generatedAt: "invalid" },
  ])
    assert.throws(() => protectedSet({ ...data, ...bad }, now));
});

test("preview never writes and applying removes only a matching release and tag", async () => {
  const { service, writes } = mock();
  assert.equal((await retain(service, undefined, true)).eligible, 1);
  assert.deepEqual(writes, []);
  await retain(service, current);
  assert.deepEqual(writes, [
    "/releases/1",
    "/git/refs/tags/" + expected.tag_name,
  ]);
});

test("preserves a newly protected commit and stops if protection is lost", async () => {
  for (const fail of [false, true]) {
    const { service, writes } = mock();
    let calls = 0;
    service.protected = async () => {
      if (!calls++) return new Set();
      if (fail) throw new Error("offline");
      return new Set([sha(1)]);
    };
    if (fail) await assert.rejects(retain(service, current));
    else await retain(service, current);
    assert.deepEqual(writes, []);
  }
});

test("rechecks every asset and the exact tag target before deleting", async () => {
  for (const path of ["/git/ref", "/releases/1"]) {
    const { service, writes } = mock();
    const get = service.get;
    service.get = async (key) =>
      key.startsWith(path) ? { ...expected, assets: [] } : get(key);
    await assert.rejects(retain(service, current));
    assert.deepEqual(writes, []);
  }
});
