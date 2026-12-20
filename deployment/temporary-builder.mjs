import { withDependencyCache } from "./dependency-cache.mjs";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";

// Each bundle exports directly to the host. A private builder owns all the
// intermediate layers. Never select it globally or clean another builder.
export async function buildBundle(args, { cwd = process.cwd(), launch = spawn, dependencyCache, cacheRoot } = {}) {
  const name = "bundle-" + randomUUID();
  // Keep ephemeral builders out of Docker Desktop's persistent build-history
  // listeners. Leave DOCKER_CONFIG (contexts and credentials) unchanged.
  const config = mkdtempSync(join(tmpdir(), "buildx-" + name + "-"));
  const env = { ...process.env, BUILDX_CONFIG: config };
  delete env.BUILDX_BUILDER;
  delete env.BUILDKIT_HOST;
  let cancelled;
  let active;
  let owned = false;
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"];
  const handlers = new Map();
  for (const signal of signals) {
    const cancel = () => {
      cancelled ??= signal;
      active?.kill(signal);
    };
    process.on(signal, cancel);
    handlers.set(signal, cancel);
  }

  function run(command, options, building = false) {
    return new Promise((resolve, reject) => {
      const child = launch("docker", ["buildx", command, ...options], {
        cwd, env, stdio: "inherit", ...(building ? {} : { timeout: 60000 }),
      });
      if (building) active = child;
      child.once("error", reject);
      child.once("close", (code, signal) => {
        active = undefined;
        if (code === 0) resolve();
        else reject(new Error(`Docker buildx ${command} failed for ${name} (${signal ?? code})`));
      });
    });
  }

  let failure;
  try {
    await run("create", ["--name", name, "--driver", "docker-container", "--driver-opt", "restart-policy=no"]);
    owned = true;
    const build = async options => {
      if (cancelled) throw Error("Bundle cancelled by " + cancelled);
      await run("build", ["--builder", name, ...options], true);
    };
    if (dependencyCache) await withDependencyCache(dependencyCache, args, build, cacheRoot);
    else await build(args);
  } catch (error) {
    failure = error;
  } finally {
    try {
      if (owned) await run("rm", [name]);
      rmSync(config, { recursive: true, force: true });
    } catch (error) {
      console.error(`Cleanup failed for ${name}. Inspect with BUILDX_CONFIG="${config}" docker buildx ls`);
      failure = failure ? new AggregateError([failure, error], "Build and cleanup failed") : error;
    } finally {
      for (const [signal, handler] of handlers) process.off(signal, handler);
    }
  }
  if (failure) throw failure;
  if (cancelled) throw new Error(`Bundle cancelled by ${cancelled}`);
}
