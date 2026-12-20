import assert from "node:assert/strict";
import { existsSync, rmSync, statSync } from "node:fs";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import { buildBundle } from "./temporary-builder.mjs";

const args = ["--platform", "linux/amd64", "--output", "type=local,dest=/tmp/fake bundle", "."];
function fixture(fail, cancel) {
  const calls = [];
  let directory;
  const launch = (binary, argv, opts) => {
    assert.equal(binary, "docker");
    assert.equal(argv[0], "buildx");
    assert.equal(opts.env.BUILDX_BUILDER, undefined);
    directory ??= opts.env.BUILDX_CONFIG;
    assert.equal(opts.env.BUILDX_CONFIG, directory);
    assert.notEqual(directory, process.env.BUILDX_CONFIG);
    assert.equal(opts.env.DOCKER_CONFIG, process.env.DOCKER_CONFIG);
    assert(statSync(directory).isDirectory());
    calls.push(argv.slice(1));
    const child = new EventEmitter();
    child.kill = signal => child.emit("close", null, signal);
    queueMicrotask(() => {
      if (argv[1] === cancel) process.emit("SIGTERM");
      child.emit("close", argv[1] === fail ? 1 : 0);
    });
    return child;
  };
  return { calls, get config() { return directory; }, run: () => buildBundle(args, { launch }) };
}

test("export is unchanged and only the newly created builder is removed", async () => {
  const a = fixture();
  const b = fixture();
  await Promise.all([a.run(), b.run()]);
  assert.notEqual(a.config, b.config);
  assert(!existsSync(a.config) && !existsSync(b.config));
  assert.notEqual(a.calls[0][2], b.calls[0][2]);
  for (const { calls } of [a, b]) {
    const name = calls[0][2];
    assert.match(name, /^bundle-[a-f0-9-]{36}$/);
    assert.deepEqual(calls, [
      ["create", "--name", name, "--driver", "docker-container", "--driver-opt", "restart-policy=no"],
      ["build", "--builder", name, ...args],
      ["rm", name],
    ]);
  }
});

test("failed creation gives no ownership and never falls back", async () => {
  const f = fixture("create");
  await assert.rejects(f.run(), /create failed/);
  assert.equal(f.calls.length, 1);
  assert(!existsSync(f.config));
});

test("failure, interruption and cleanup errors propagate", async () => {
  const listeners = process.listenerCount("SIGTERM");
  for (const f of [fixture("build"), fixture(null, "build"), fixture(null, "create")]) {
    await assert.rejects(f.run());
    assert(!existsSync(f.config));
    assert.deepEqual(f.calls.at(-1), ["rm", f.calls[0][2]]);
    assert.equal(process.listenerCount("SIGTERM"), listeners);
  }
});

test("a failed removal retains just the private config for recovery", async () => {
  const f = fixture("rm");
  try {
    await assert.rejects(f.run(), /rm failed/);
    assert(existsSync(f.config));
  } finally {
    if (f.config && f.config !== process.env.BUILDX_CONFIG) rmSync(f.config, {recursive:true, force:true});
  }
});
