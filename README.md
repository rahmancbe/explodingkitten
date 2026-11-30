# Exploding Kittens - Game Night

An interactive visual prototype for a browser game played in private rooms.

## Included

- Full-screen game-table, home, waiting-room, and card-collection views.
- Thirteen original base-card illustrations and matching UI card layouts.
- Three optional expansion designs and a shared card back.
- Comic card frames, original scrappy illustration set, and downloadable finished cards.
- Responsive desktop and mobile layouts, card inspection, sample drawing and
  playing interactions, private future-view and target-selection dialogs.
- A rules-referenced catalogue in `dist/card-catalogue.json`.

Open `dist/index.html` directly, or serve the `dist` directory with any static
HTTP server. There is no package installation or build step.

## Scope

This version is a design prototype with local scripted interactions. Opponents,
chat, invitation links, and room occupancy are sample UI states. It does not
implement network multiplayer, authoritative game rules, accounts, persistent
rooms, or reconnect support. Those are the next implementation stage.

## Files

- `dist/index.html`: semantic application shell and dialogs.
- `dist/styles.css`: layout, responsive rules, and card visual system.
- `dist/app.js`: local interface interactions.
- `dist/cards.js`: browser card definitions.
- `dist/assets/cards/`: original transparent PNG illustrations.

The 56-card base composition follows the Original Edition 2025 instructions.
Optional Feral Cat, Targeted Attack and Alter the Future illustrations are
separate designs and do not change the base deck quantity. See the source URLs
in the catalogue. Art is newly generated for this project; card names and game
mechanics refer to Exploding Kittens.

## Future multiplayer implementation

Keep the visual components and catalogue. Add a server-owned room state,
secret per-player hands, invite tokens, validated actions, reaction windows,
draw/defuse handling, attack turn debt, disconnect/rejoin handling, and a
complete server-side rules test suite before presenting this as a live game.

Version: visual design 2, 2026-12-01.
