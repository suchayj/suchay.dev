// Only immutable-source Linux bundles produced by this repository's publisher.
export const repository = "suchayj/suchay.dev";
export const project = "suchay-dev";
export const limit = 20;
const tag = /^bundle-[a-f0-9]{40}$/;

export function complete(release) {
  if (
    !Number.isSafeInteger(release?.id) ||
    release.id <= 0 ||
    typeof release.tag_name !== "string" ||
    !tag.test(release.tag_name) ||
    release.draft !== false ||
    release.prerelease !== false ||
    typeof release.published_at !== "string" ||
    !Number.isFinite(Date.parse(release.published_at)) ||
    !Array.isArray(release.assets) ||
    release.assets.length !== 2
  )
    return false;
  const archive =
    project + "-" + release.tag_name.slice(7) + "-linux-x64.tar.gz";
  return [archive, archive + ".sha256"].every((name) =>
    release.assets.some(
      (item) =>
        item.name === name &&
        item.state === "uploaded" &&
        Number.isSafeInteger(item.id) &&
        item.id > 0 &&
        Number.isSafeInteger(item.size) &&
        item.size > 0,
    ),
  );
}

export function removable(release) {
  return (
    complete(release) &&
    release.immutable === false &&
    (release.body === null ||
      (typeof release.body === "string" &&
        !release.body.includes("<!-- loom:retain -->")))
  );
}

export function candidates(releases, currentTag) {
  const builds = releases
    .filter(complete)
    .sort(
      (a, b) =>
        Date.parse(b.published_at) - Date.parse(a.published_at) || b.id - a.id,
    );
  if (
    new Set(builds.map((r) => r.tag_name)).size !== builds.length ||
    new Set(builds.map((r) => r.id)).size !== builds.length
  )
    throw new Error("GitHub inventory changed. Retry retention.");
  if (
    currentTag !== undefined &&
    !builds.some((r) => r.tag_name === currentTag)
  )
    throw new Error("This publication is incomplete. Retention stopped.");
  return builds
    .slice(limit)
    .filter((r) => r.tag_name !== currentTag && removable(r));
}

export function protectedSet(data, now = Date.now()) {
  const issued = Date.parse(data?.generatedAt);
  const expires = Date.parse(data?.expiresAt);
  if (
    data?.repository !== repository ||
    data.complete !== true ||
    !Number.isFinite(issued) ||
    !Number.isFinite(expires) ||
    issued > now + 5000 ||
    issued < now - 30000 ||
    expires <= now ||
    expires <= issued ||
    expires > issued + 30000 ||
    !Array.isArray(data.protectedCommits) ||
    data.protectedCommits.length > 10000 ||
    !data.protectedCommits.every(
      (sha) => typeof sha === "string" && /^[a-f0-9]{40}$/.test(sha),
    )
  )
    throw new Error("Fresh deployment protection could not be verified.");
  return new Set(data.protectedCommits);
}

export function unchanged(original, latest) {
  return (
    removable(latest) &&
    latest.tag_name === original.tag_name &&
    latest.id === original.id &&
    latest.published_at === original.published_at &&
    original.assets.every((a) =>
      latest.assets.some(
        (b) =>
          a.id === b.id &&
          a.name === b.name &&
          a.size === b.size &&
          a.digest === b.digest,
      ),
    )
  );
}
