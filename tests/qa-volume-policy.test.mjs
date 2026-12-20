// This test reads source only. It must also run in an offline checkout.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

function check(source, file) {
  const commands = source.replace(/^[ \t]*(?:#|\/\/).*$/gm, "");
  const text = commands.replace(/\\\r?\n/g, " ").replace(/["'\x60,[\]()]/g, " ").replace(/\s+/g, " ");
  assert.doesNotMatch(
    text,
    /\bdocker (?:system prune|volume (?:create|rm|prune))\b|\bcompose\b[^;]{0,120}\bdown [^;]{0,40}(?:-v|--volumes)\b/,
    file,
  );
  if (/\bpostgres:(?:\d|latest)/.test(commands)) {
    assert.match(text, /--rm\b/, file);
    assert.match(text, /qaPostgres |qa_volume_mount/, file);
    assert.match(text, /requireExtraPostgresApproval|postgres-approval\.mjs/, file);
  }
  for (const match of text.matchAll(/\bdocker (?:--context [\w.-]+ )?run /g)) {
    const flags = text.slice(match.index + match[0].length, match.index + 175).split(/;|&&|\bdocker run /)[0];
    assert.ok(/--rm\b/.test(flags ?? "") || file === "scripts/qa/owned-containers.mjs", file);
  }
}

function scan(dir) {
  if (!existsSync(dir)) return;
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, item.name);
    if (item.isDirectory() && item.name !== "node_modules") scan(path);
    if (item.isFile() && /\.(?:[cm]?[jt]s|sh|zsh|bash|py|ps1)$/.test(path) && !path.includes(".test.")) {
      check(readFileSync(path, "utf8"), path);
    }
  }
}

test("QA commands cannot silently create unmanaged Docker data", () => {
  for (const dir of ["scripts/qa", "qa", "tests/qa"]) scan(dir);
  const pkg = JSON.parse(readFileSync("package.json", "utf8"));
  for (const [key, value] of Object.entries(pkg.scripts)) {
    if (/^(qa|test|sit|smoke|visual|e2e|preview)(:|$)/.test(key)) check(value, key);
  }
  assert.throws(() => check("docker run -d postgres:17", "fixture"));
  assert.throws(() => check("docker compose down -v", "fixture"));
  assert.throws(() => check("docker volume create qa-db", "fixture"));
  assert.throws(() => check("docker volume prune", "fixture"));
  assert.throws(() => check("docker run -d minio/minio", "fixture"));
  check("# docker run postgres:17\n// docker volume prune", "comment");
  check("docker run --rm node:22", "fixture");
});
