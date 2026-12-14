# PipelineParty — agent instructions

Before exploring the repo, read **`PIPELINEPARTY_IMPLEMENTATION_GUIDE.md`** (build plan) and, once it exists, **`PIPELINEPARTY_CODEBASE.md`** (as-built snapshot). Prefer the snapshot for “how it works now.”

**Stack (V1):** Next.js App Router + Firebase Anonymous Auth + Firestore rooms + Vercel Hobby. No Express, no Cloud Functions, no email/password accounts.

**Keep docs current.** If you change routes, room schema, env, or deploy setup, update `PIPELINEPARTY_CODEBASE.md` in the same commit when that file exists.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
