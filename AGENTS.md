<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## GitHub bundle retention

- All Codex tabs must publish Linux bundles using `npm run release`. The publisher checks retention after fresh and repeat publications. A local build alone does not publish.
- Keep the newest 20 complete bundles plus protected releases. Never remove builds manually to bypass protection. Use `npm run release:preview` for a read-only check and `npm run release:retain` after a direct upload or an interrupted cleanup.
- Report publication and cleanup separately. If the authenticated protection snapshot is unavailable or for another repository, preserve all remaining builds and retry after access is restored.
