# Exploding Kitten Club · V2

A browser card table for private games with friends. Classic V2 and Social Tabletop share the same rules. Players choose rebuilt original or illustrated artwork independently of the table layout. Supported modes are Classic, Party Pack, Zombie Kittens and Recipes for Disaster.

[Live V2](https://exploding-kitten-2.developer516928.chatgpt.site) · [V2 branch](https://github.com/rahmancbe/explodingkitten/tree/main-v2)

[Developer handoff](docs/HANDOFF.md) · [Project conversation archive](docs/conversation/README.md)

## Codex Cloud setup

Choose **rahmancbe/explodingkitten** and **main-v2**. Select the branch explicitly when starting tasks. The older main branch belongs to V1. If the environment opens a parent folder, change into the repository before running commands. Check the revision with `git log -1 --oneline`.

Start a fresh task from the current main-v2 branch. If a saved environment references an older commit, refresh the checkout before editing. Open pull requests against main-v2 and verify the base branch before merging.

Use Node 24 with npm and allow access to the npm registry during setup. No production credentials are needed. Run this from a clean checkout.

```sh
npm run cloud:setup
npm run check
npm start
```

The setup installs dev and optional dependencies from package-lock.json. It initializes a local-only SQLite database through Wrangler at .wrangler/state. Run setup again after lockfile changes. For schema changes alone run `npm run db:local`. The local config uses the same placeholder DB identifier as vite.config.ts. Keep the database local.

The checks run `npm test` and `npm run build`. Tests use Node's built-in runner and SQLite. For a faster rules check run `node --test tests/game.test.mjs`. To run a hot-reloading preview use `npm run dev` on port 5173. The built preview uses Wrangler on port 8787 by default. For a Cloud preview on port 3000 run `npm start -- --ip 0.0.0.0 --port 3000` in the isolated environment after building.

## Project map

| Path | Responsibility |
| --- | --- |
| app/game.tsx, public/app.js | App shell, lobby, profile, cards, table rendering, input, room polling and local settings |
| public/club.css | Account screens, lobby and compact phone overrides |
| public/classic-layout.css, public/classic-v2.css | Shared Classic foundation and V2 layout |
| public/tabletop.css, public/tabletop-ui.mjs | Social layout, chat and unread state |
| public/classic-motion.mjs | Cosmetic action animations driven by game events |
| app/api/, game/api.mjs | Worker endpoints, room persistence, request receipts, revisions and retries |
| game/engine.mjs | Authoritative actions, timers, private views, reactions, elimination and wins |
| game/modes.mjs, game/recipes.mjs | Deck definitions and recipe-specific setup |
| public/practice/ | Browser copies of rules plus the local bot adapter |
| game/profiles.mjs | Profile sessions, PIN changes, portraits, history and leaderboard |
| db/schema.ts, drizzle/ | D1 schema and ordered SQL migrations |
| scripts/, vite.config.ts, worker/ | Framework setup, Vinext build and Cloudflare Worker integration |

Artwork uses public/rebuilt-cards.json and public/tinted-cards.json with their matching sheets. Catalogs supply full rule text. Preserve both sets and update the coverage tests when adding a card type.

## Test a change

1. Open practice from the sign-in screen. Confirm bot turns, reload recovery and exit. Practice uses session storage and never awards leaderboard points.
2. Use two separate browser profiles with synthetic accounts to create and join a local room. Check readiness, host-selected or random first turn, rematch seating and invitations.
3. Check that the same player cannot counter their own Nope twice in succession. Another player can restore the action. Check explicit passes, timeouts, stacked attacks and private choices.
4. On Classic V2 check 390 × 844 and 320 × 568 portrait screens, landscape and a 1440 × 900 desktop. Verify 8, 10 and larger hands stay visible, turn arrows and active seat are clear, chat dismisses and the timer bar stays in place. Check Social Tabletop separately.
5. Check sign-in, PIN boxes, avatar changes and photo cropping with synthetic accounts. Verify only completed ranked multiplayer games affect scores.

## Release handover

The V2 baseline is ChatGPT Sites version 49 (Sites commit `d922e0c7c36cc976524579ec31f0e617f8ca03d8`). It includes placement scoring, achievements, the seasonal leaderboard, cycling comic portraits, continuously animated rebuilt cards and clickable player avatars. V1 is separate. GitHub holds development source and the live site still runs on ChatGPT Sites with its own source repository and D1 database.

Review V2 changes against main-v2 and run checks before merging. A GitHub push does not publish the site. For an approved release, open the current V2 Sites checkout, compare against the last shared source, reconcile any newer live changes, and apply the reviewed changes there. Verify the V2 project identity in .openai/hosting.json, test in isolation, and publish through the Sites workflow. Keep the live audience and bindings intact. Record the published version and corresponding GitHub revision. Never point development at production DB credentials.
