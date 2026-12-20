import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { withDependencyCache } from "./dependency-cache.mjs";

const args = ["--platform","linux/amd64","--file","deployment/Dockerfile","--build-arg","COMMIT_SHA=test","--target","bundle","--output","type=local,dest=/out","."];
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "deps-test-"));
  t.after(() => rmSync(root, {recursive:true,force:true}));
  const dir = join(root,"test");
  const calls = [];
  const run = fn => withDependencyCache("test",args,async opts => {
    calls.push(opts);
    if (opts.includes("--cache-to")) {
      const dest = opts[opts.indexOf("--cache-to")+1].split("dest=")[1];
      writeFileSync(join(dest, "index.json"), JSON.stringify({manifests:[{size:calls.length}]}));
    }
    await fn?.(opts);
  },root);
  return {run,dir,root,calls};
}

test("export only dependencies and import them on the next isolated builder", async t => {
  const {run,dir,calls} = fixture(t);
  await run();
  const [install, bundle] = calls;
  assert.equal(install[install.indexOf("--target")+1],"dependencies");
  assert.equal(install.includes("--cache-from"),false);
  assert.equal(install.includes("--build-arg"),false);
  assert.equal(install.includes("linux/amd64"),true);
  assert.equal(bundle.includes("--cache-to"),false);
  assert.deepEqual(bundle.slice(2),args);
  writeFileSync(join(dir,"current","obsolete"),"old layer");
  await run();
  assert.deepEqual(calls[2].slice(calls[2].indexOf("--cache-from"),calls[2].indexOf("--cache-from")+2),bundle.slice(0,2));
  assert.deepEqual(readdirSync(dir),["current"]);
  assert(!readdirSync(join(dir,"current")).includes("obsolete"));
});

test("failed install and overlapping builds cannot damage the last dependency export",async t=>{
  const {run,dir} = fixture(t);
  await run();
  const index = join(dir,"current","index.json");
  const before = readFileSync(index,"utf8");
  await assert.rejects(run(async () => {
    await assert.rejects(run(),/Another build/);
    throw Error("interrupted");
  }),/interrupted/);
  assert.equal(readFileSync(index,"utf8"),before);
  assert.deepEqual(readdirSync(dir),["current"]);
  await assert.rejects(run(opts=>{ if(opts.includes("bundle"))throw Error("compile failed"); }),/compile failed/);
  assert.deepEqual(readdirSync(dir),["current"]);
});

test("do not replace unowned cache folders or follow links",async t=>{
  const {run,root,dir}=fixture(t);
  mkdirSync(dir);
  mkdirSync(join(root,"other"));
  symlinkSync(join(root,"other"),join(dir,"current"),"dir");
  await assert.rejects(run(),/Unrecognized/);
  assert.deepEqual(readdirSync(join(root,"other")),[]);
  assert.deepEqual(readdirSync(dir),["current"]);
});

test("release install reads only dependency inputs and includes each workspace",()=>{
  const read = name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
  const dockerfile = read("deployment/Dockerfile");
  const [deps, rest] = dockerfile.split("FROM dependencies AS build");
  assert.match(deps,/ AS dependencies/);
  assert.match(deps,/COPY package.json package-lock.json/);
  assert.match(deps,/npm ci/);
  assert.doesNotMatch(deps,/COPY \. |COMMIT_SHA/);
  assert.match(rest,/COPY \. \./);
  for(const path of Object.keys(JSON.parse(read("package-lock.json")).packages)) {
    if(path && !path.includes("node_modules")) assert(deps.includes("COPY "+path+"/package.json "),path);
  }
});
