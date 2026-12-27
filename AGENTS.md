# Exploding Kitten Club V2

Start with README.md. The development base is rahmancbe/explodingkitten at main-v2.
Read docs/HANDOFF.md for the release baseline. Target main-v2 for V2 pull requests. The archive is historical context only.
Leave production data and deployment settings alone during development.

## Setup and checks

- Use Node 24 and npm. In a fresh checkout run `npm run cloud:setup` from the repository root. This installs locked packages and applies local D1 migrations.
- Run `npm run check` for the Node test suite and Vinext build. Use `npm start` after a build for a local preview. Use fake players and a fresh browser session.
- For rule changes update game/engine.mjs, modes.mjs or recipes.mjs and mirror the corresponding file into public/practice/. Keep the browser adapter separate. Test both normal and timeout paths. Include a regression test for a bug fix.
- Keep server validation authoritative. Guard room actions by player, phase and revision. Preserve request idempotency, per-player private views, hidden hands, and one result per account per completed ranked round.
- Maintain Classic V2 and Social Tabletop as separate layout choices. Match the requested layout and breakpoint. For hand changes, check phone and desktop, crowded seats, a large hand, selection, reactions and touch inspection. Keep every card reachable and the action controls stable. Respect reduced motion.
- Append database migrations via Drizzle. Keep existing migrations immutable. Never commit credentials, PINs, exports, uploaded photos, local state or node_modules.
- Summarize tests and distinguish GitHub changes from a live release. See README.md for the separate Sites publishing path.
