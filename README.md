# Exploding Kittens — multiplayer POC

A hosted, server-authoritative game with Classic (2–5), Party Pack (2–10), Zombie Kittens (2–5), and Recipes for Disaster (recipe-dependent 2–5). The host chooses the mode and recipe in the lobby; changing either resets guest readiness. Create a room, share its invitation link/code, ready up, and start. The site is public; room codes are private invitation capabilities. No user accounts are required.

## Features

- Persistent rooms and private hands in Cloudflare D1. Browser player tokens are hashed on the server and never included in invitations or other players' responses.
- Automatic synchronization every 900 ms, separate player sessions, reload/reconnect, room chat, host controls, rematches, elimination and victory.
- Classic uses its 56-card collection, Zombie uses 61 cards with paw-based setup, and Recipes uses the 121-card collection through 13 official player-count-specific presets. Zombie supports optional death, retained hands, revival, NOW cards and Clone. Recipes supports Imploding, Streaking, Barking, Bury, Mark, shared futures and the other included expansion effects.
- Party Pack: safe starting hands (7 random cards + Defuse), player-count-dependent deck setup, all 17 card types across 120 cards, stacked Attacks, Skip, Favor, Shuffle, private See the Future, private Alter the Future reordering, Draw From the Bottom, Targeted Attack, Feral Cat wildcards, Nope chains, matching pairs and triples.
- Optimistic compare-and-swap database updates, request deduplication, server validation, consistent reads, and room expiry after 7 inactive days.
- Original card images downloaded from the user-supplied https://explodi.ng/ source. Exact source URLs are in `public/card-image-sources.json` and `public/mode-card-image-sources.json`; no remote hotlink dependency. Shared Zombie cards use original artwork from another printing where that edition’s scan was unavailable; the collection discloses this. Game/art © Exploding Kittens; this is an unofficial fan POC.

## Online adaptations

Ten-second Nope windows, resolvable early if every living player passes. Two-minute turns auto-draw on expiry. Favor and secret reinsertion allow 90 seconds, then choose randomly. Defuse is automatically used when available. Zombie Kitten survival is optional; dead Zombie players can participate with permitted NOW cards and Nope. These timers keep disconnected players from blocking the game and are disclosed in the UI. Alter the Future keeps the existing order on timeout. Older five-different-card combos are not part of this Party Pack ruleset. Setup uses paw cards for 2–3 players, no-paw cards for 4–7, and both sets for 8–10. Each player receives one guaranteed Defuse; remaining Defuses join the deck before the seven-card deal. Finally, players minus one Exploding Kittens are added. All 120 cards are used with 10 players.

Updates use short polling, not WebSockets. Rooms are advanced when a client next polls, so an entirely inactive room resumes on reconnect. Player recovery is browser-local: use the same browser, or an already-open tab; clearing browser storage loses that player's session. The “Another player on this device” control creates a separate tab-scoped player for testing. Friends should use separate devices/browsers to keep their cards private.

## Development

Node.js >=22.13 and npm. `npm run install:ci`, `npm run build`, and `npm start -- --port 4173`.

Database schema: `db/schema.ts`. Migrations: `drizzle/`. The Sites publishing workflow provisions D1 and applies migrations. For a new local preview, build first, then:

```
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_noisy_leopardon.sql
```

Run tests with `node --test tests/*.test.mjs`. The API tests use Node's built-in SQLite module. The 80 checks cover mode rules, all recipe/player-count combinations, randomized complete games, card conservation, private projections, duplicate requests, concurrent writes, room permissions and reconnect behavior. Browser QA exercised a ten-player table and new card actions, plus two independent sessions, ready/start, private future viewing, shared draws, chat and reload recovery.

Source: `game/modes.mjs`, `game/recipes.mjs`, `game/engine.mjs`, `game/api.mjs`, `app/`, and `public/`. `dist/` is generated. Preserve the Sites Vite plugin and hosting manifest when building/deploying.

Rules reference: https://dumekj556jp75.cloudfront.net/ek-party-pack/EK_Party_Pack-Rules_wAttack.pdf

Mode rules and official sources are linked in the in-app rules and `public/mode-config.json`. Recipe compositions follow the publisher’s recipe library with valid inventory corrections documented in `game/recipes.mjs`. Recipe hand size, guarantees, and hazard counts vary by preset.

## Player profiles and leaderboard

New players enter their display name and choose a four-digit PIN. A short username is suggested from the name and can be edited before signup. Automatic suggestions receive a numeric suffix when taken; manually chosen usernames must be unique. The final username is shown after signup and on the profile page. Sign in on another device with that username and PIN. Remembered sessions use a 30-day HttpOnly, SameSite=Strict cookie (Secure on HTTPS); PINs use PBKDF2-SHA256 with per-account random salts. Login attempts are limited per username and IP. This is lightweight protection for a casual friends-only POC, not a high-security account system. No PIN recovery is currently provided; players should retain their username and PIN.

The leaderboard is visible to signed-in profiles and covers this site's games. Each completed round records one game per participant, one win for the last survivor, and player-count-minus-one points for that winner. Results and the winning game state are saved in one D1 batch, guarded by the room version and unique round/account keys. Host-ended games do not count. All participants must have profiles linked before starting for a round to count. Existing anonymous games stay playable but unranked. Earlier rounds cannot be retroactively credited. Results survive room expiry.

`game/profiles.mjs` owns profile sessions and leaderboard queries. `drizzle/0001_player_profiles.sql` adds accounts, sessions and results without changing existing rooms. The test suite now includes profile/PIN validation, cross-device reconnect, account rate limits, duplicate requests, concurrent wins and unranked/aborted rounds.

## Source and publication

The canonical GitHub repository is https://github.com/rahmancbe/explodingkitten, branch `main`. CI runs the Node test suite on pushes and pull requests. Keep secrets, PINs, session cookies, local databases, dependencies and generated builds out of Git.

Publishing remains through Sites: open the existing project with the Sites source helper, make/test changes in this checkout, build and package through the helper, push the resulting commit to GitHub `main`, then save and deploy that same commit/archive through Sites. The helper also synchronizes the Sites source repository. A GitHub push alone does not deploy the site. Preserve `.openai/hosting.json` and its project ID so the URL and D1 data stay attached to the existing site.
