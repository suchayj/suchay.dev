# Prebuilt production release

Commit all changes on `main`, start Docker Desktop, then run `npm run release`.
The command validates the app, builds a Linux x64 standalone package, includes
the generated Prisma client and migrations, pushes the exact commit, and publishes
the archive plus checksum on GitHub. Loom injects the production `.env`, runs
`prisma migrate deploy`, activates the release, restarts PM2, and verifies health.

## Local disk retention

`npm run release` and `npm run release:build` keep only the newest two local Linux
bundles per application. Exports are staged and checksummed before installation.
Failed builds preserve the previous bundles and remove temporary output. Each run removes its temporary Buildx builder and leaves shared cache intact.
Containers, images and database volumes are preserved. GitHub and deployed releases
are unchanged. Test safeguards with `npm run test:release-retention`.

## Local Docker dependencies

The release script keeps one compressed BuildKit export for the dependencies
stage in `~/Library/Caches/suchayj-linux-deps-v1/suchay-dev` on macOS
(`~/.cache/suchayj-linux-deps-v1/suchay-dev` on Linux). BuildKit checks the
base image, platform, install command and copied install inputs on each run.
Source edits reuse compatible installs. Keep new workspace manifests and
install-time files in the dependencies stage, before the full source copy.
The next complete dependency export replaces the old one. Compilation,
tests and packaging run on the disposable builder. No scheduled cleanup or
global prune is needed. After a hard kill, verify no build owns the project
before removing an abandoned empty `building` lock directory.
