<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Release checks

Keep the `image` workflow's `build` check on PRs, merge queue commits and `main`. Run `tests/verify-image.sh` against the final image with disposable SQLite volumes. Keep coverage for synthetic login, read and write permissions, debt creation, the prior schema, container replacement and restore into a fresh volume. Keep the prior schema fixture available when changing SQLite initialization.

Permanent staging currently follows `:main`. Temporary previews are planned for after cutover. Follow the [README](README.md#releases) and the [infra operator guide](https://github.com/optidigi/infra).
