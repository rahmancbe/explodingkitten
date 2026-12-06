# Exploding Kittens — multiplayer POC

A hosted, server-authoritative Party Pack game for 2–10 friends. Create a room, share its invitation link/code, ready up, and start. The site is public; room codes are private invitation capabilities. No user accounts are required.

## Features

- Persistent rooms and private hands in Cloudflare D1. Browser player tokens are hashed on the server and never included in invitations or other players' responses.
- Automatic synchronization every 900 ms, separate player sessions, reload/reconnect, room chat, host controls, rematches, elimination and victory.
- Safe starting hands (7 random cards + Defuse), player-count-dependent deck setup, all 17 card types across 120 cards, stacked Attacks, Skip, Favor, Shuffle, private See the Future, private Alter the Future reordering, Draw From the Bottom, Targeted Attack, Feral Cat wildcards, Nope chains, matching pairs and triples.
- Optimistic compare-and-swap database updates, request deduplication, server validation, consistent reads, and room expiry after 7 inactive days.
- Original card images downloaded from the user-supplied https://explodi.ng/ source. Exact source URLs are in `public/card-image-sources.json`; no remote hotlink dependency. Game/art © Exploding Kittens; this is an unofficial fan POC.

## Online adaptations

Ten-second Nope windows, resolvable early if every living player passes. Two-minute turns auto-draw on expiry. Favor and secret reinsertion allow 90 seconds, then choose randomly. Defuse is automatically used when available. These timers keep disconnected players from blocking the game and are disclosed in the UI. Alter the Future keeps the existing order on timeout. Older five-different-card combos are not part of this Party Pack ruleset. Setup uses paw cards for 2–3 players, no-paw cards for 4–7, and both sets for 8–10. Each player receives one guaranteed Defuse; remaining Defuses join the deck before the seven-card deal. Finally, players minus one Exploding Kittens are added. All 120 cards are used with 10 players.

Updates use short polling, not WebSockets. Rooms are advanced when a client next polls, so an entirely inactive room resumes on reconnect. Player recovery is browser-local: use the same browser, or an already-open tab; clearing browser storage loses that player's session. The “Another player on this device” control creates a separate tab-scoped player for testing. Friends should use separate devices/browsers to keep their cards private.

## Development

Node.js >=22.13 and npm. `npm run install:ci`, `npm run build`, and `npm start -- --port 4173`.

Database schema: `db/schema.ts`. Migrations: `drizzle/`. The Sites publishing workflow provisions D1 and applies migrations. For a new local preview, build first, then:

```
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_noisy_leopardon.sql
```

Run tests with `node --test tests/*.test.mjs`. The API tests use Node's built-in SQLite module. The 36 checks cover rules, 100 complete randomized games, card conservation, private projections, duplicate requests, concurrent writes, room permissions and reconnect behavior. Browser QA exercised a ten-player table and new card actions, plus two independent sessions, ready/start, private future viewing, shared draws, chat and reload recovery.

Source: `game/engine.mjs`, `game/api.mjs`, `app/`, and `public/`. `dist/` is generated. Preserve the Sites Vite plugin and hosting manifest when building/deploying.

Rules reference: https://dumekj556jp75.cloudfront.net/ek-party-pack/EK_Party_Pack-Rules_wAttack.pdf
