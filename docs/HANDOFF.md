# Exploding Kitten Club V2 handoff

Read [the setup guide](../README.md) and [project instructions](../AGENTS.md) first. The [conversation archive](conversation/README.md) explains why features changed. It includes earlier ideas and historical reports that no longer describe the current build.

## Last verified release

| Item | Baseline |
| --- | --- |
| Development | [main-v2](https://github.com/rahmancbe/explodingkitten/tree/main-v2), the GitHub default at handoff |
| GitHub application commit | [666a4d2](https://github.com/rahmancbe/explodingkitten/commit/666a4d2abc001c479dcf745fcea64484aac9a893) |
| Live game | [ChatGPT Sites V49](https://exploding-kitten-2.developer516928.chatgpt.site) |
| Sites source commit | `d922e0c7c36cc976524579ec31f0e617f8ca03d8` |
| Last combined check | 121 tests passed and the production build completed |
| Hosting | Sites-managed Cloudflare Worker with D1 binding `DB` |

V49 loops all 46 rebuilt card animations wherever their faces appear, including the hand, table and collection. Gentle motion must be on and the device must allow motion. Transparent WebP overlays are pre-rendered with scripts/card-loops/render.mjs. Targeted actions use avatar buttons. Three of a kind still requires naming a card. Sites confirmed publication. Browser checks remain pending after a preview relay timeout.

The two repositories have independent histories. Both revisions above contain the same application changes. GitHub also holds the Cloud setup and project documentation. This documentation update does not require a game release. The older V1 branch is outside V2 release scope.

## Starting in Codex Cloud

1. Start a fresh task in the environment connected to `rahmancbe/explodingkitten`. Select `main-v2`. Verify the repository and revision using `git status -sb` and `git log -1 --oneline`. A saved environment previously referenced an older revision. Check that `git merge-base --is-ancestor 666a4d2 HEAD` succeeds if history is available. For a shallow checkout, compare against the latest GitHub branch tip.
2. Use Node 24. On a clean checkout run `npm run cloud:setup`. It installs locked dependencies and applies migrations to local D1. Use synthetic accounts. Production data stays in Sites.
3. Read the relevant files in the README project map. For nontrivial visual redesigns the owner usually wants a mockup first. Keep a preview request separate from a publication request.
4. Run `npm run check`, then `npm start` for the built preview. Follow the README browser checks for affected layouts. Report exactly what ran. Open a pull request against `main-v2` and review before merging.

## Decisions to preserve

- Classic V2 and Social Tabletop are independent preferences. Keep the hand visible on mobile and desktop. Overlap large hands while keeping every card selectable. Action prompts must not resize the hand. Retain the active and next player indicators, turn direction and outstanding attack count.
- Support Classic, Party Pack, Zombie Kittens and Recipes for Disaster. Keep rebuilt and tinted art choices. The game uses a 60-second turn timer. Reaction and choice deadlines are separate. Preserve first-player selection and shuffled seats for new rounds.
- A single valid Nope cancels a pending steal. A valid counter can restore it. Check repeated requests, timeouts and stale revisions. The owner and recipient alone get private stolen-card feedback. Reveal final hands only after victory, for room participants. Check return to lobby and rematches.
- Keep administration bound to the verified account identity on the server. Display names are editable. Preserve private card views, audit history and session checks. Never use live player records for development.
- Ranked placement awards one point per player outlasted plus two for winning. Four players earn 5, 2, 1 and 0. Everyone needs a saved profile. Practice and host-ended games are unranked. Write a single result per account per ranked round.
- Weekly standings start Monday in India. Monthly standings start at local midnight on the first. Points across modes decide the monthly title, wins break ties, and remaining ties share it. Legacy results count toward lifetime totals. Only recorded placements contribute to average finish and period standings. Streaks and achievement badges are visible in profiles. Badges award no points.
- The approved comic set uses three nine-frame sequences per player. Profile GIFs and transparent Classic V2 strips live in `game/portraits/`. Each cycle lasts 43.2 seconds. Table portraits are staggered and briefly react to actions before resuming. Check `public/portraits.mjs`, `public/classic-v2.css` and `app/api/profile/route.ts`. Preserve custom photos and reduced-motion behavior. Alternative mockups in the discussion were not all approved.

## Publishing an approved change

1. Record the merged GitHub SHA. In a Sites-enabled session open the existing V2 project using its tracked `.openai/hosting.json` identity. Check the current live deployment and latest saved source individually. A saved draft may be ahead of production.
2. Compare the GitHub change since the last shared baseline with changes on Sites. Resolve differences before applying the release. Preserve any newer edits, the existing audience, URL and database bindings. Keep Cloud-only tooling separate where it differs.
3. Test the release in isolation. Include new ordered migrations, matching practice rules and assets. Check the affected flows on synthetic accounts. Build, save the version and publish through Sites when authorized.
4. Confirm the deployment succeeded and record its version, Sites SHA and matching GitHub SHA here. If edits originated in Sites, bring the matching application changes back to GitHub. GitHub pushes alone do not publish this game. The repository is not a backup of the production database.

## Next task template

> Work from the latest main-v2 of rahmancbe/explodingkitten. Read README.md, AGENTS.md and docs/HANDOFF.md. Implement the requested change, include regression coverage and run npm run check. Summarize the result, unverified areas and any migration requirements. Target main-v2 and report publication separately.
