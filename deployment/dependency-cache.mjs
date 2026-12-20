import {
  existsSync, lstatSync, mkdirSync, readFileSync, renameSync, rmSync, rmdirSync, writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const root = join(homedir(), process.platform === "darwin" ? "Library/Caches" : ".cache", "suchayj-linux-deps-v1");

// Export only the install target. BuildKit checks base digest, platform, install
// commands and COPY checksums. A source change never enters that stage.
export async function withDependencyCache(app, args, build, directory = root) {
  const file = args.indexOf("--file");
  const platform = args.indexOf("--platform");
  if (!/^[a-z0-9][a-z0-9.-]*$/.test(app) || file < 0 || directory.includes(",")) {
    throw Error("Invalid dependency cache configuration.");
  }
  const dir = join(directory, app);
  const lock = join(dir, "building");
  const current = join(dir, "current");
  const previous = join(dir, "previous");
  const next = join(dir, "next");
  const marker = ".owned-by-" + app;
  function privateDirectory(path) {
    mkdirSync(path, { recursive: true, mode: 0o700 });
    const st = lstatSync(path);
    if (!st.isDirectory() || (process.getuid && (st.uid !== process.getuid() || (st.mode & 0o022)))) {
      throw Error("Unsafe cache directory " + path);
    }
  }
  function owned(path) {
    if (!existsSync(path)) return false;
    if (!lstatSync(path).isDirectory() || !lstatSync(join(path, marker)).isFile()) {
      throw Error("Unrecognized cache directory " + path);
    }
    return true;
  }
  privateDirectory(directory);
  privateDirectory(dir);
  try {
    mkdirSync(lock, { mode: 0o700 });
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    throw Error("Another build may be using " + lock + ". Check the active build before retrying.");
  }
  try {
    if (owned(previous)) {
      if (owned(current)) rmSync(previous, { recursive: true });
      else renameSync(previous, current);
    }
    if (owned(next)) rmSync(next, { recursive: true });
    mkdirSync(next, { mode: 0o700 });
    writeFileSync(join(next, marker), "", { flag: "wx" });
    const from = ["--cache-from", "type=local,src=" + current];
    const reuse = owned(current) && existsSync(join(current, "index.json"));
    console.log("Docker dependencies for " + app + (reuse ? " · checking cached layers" : " · initial install"));
    await build([
      ...(platform < 0 ? [] : ["--platform", args[platform + 1]]),
      "--file", args[file + 1], "--target", "dependencies", "--output", "type=cacheonly",
      ...(reuse ? from : []),
      "--cache-to", "type=local,mode=min,dest=" + next, args.at(-1),
    ]);
    const index = JSON.parse(readFileSync(join(next, "index.json"), "utf8"));
    if (!index.manifests?.length) throw Error("Incomplete dependency export.");
    // Replacing index.json alone leaves all old blobs on disk.
    if (owned(current)) renameSync(current, previous);
    try {
      renameSync(next, current);
    } catch (error) {
      if (owned(previous)) renameSync(previous, current);
      throw error;
    }
    if (owned(previous)) rmSync(previous, { recursive: true });
    await build([...from, ...args]);
  } finally {
    try {
      if (owned(next)) rmSync(next, { recursive: true });
    } finally {
      rmdirSync(lock);
    }
  }
}
