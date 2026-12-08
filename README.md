# Social Tabletop preview

Experimental standalone copy of Version 1 (66e448795b0ebeaab7e75fcb79163fa3a3b238ae). Do not deploy this checkout to the Version 1 project or merge its hosting identity into main.

Preview project: appgprj_6b182404fa548191871508d75314b8f3
Version 1 remains appgprj_6b0dd119dc4c81918dee3a52fad67281.

The preview uses its own D1 database, profiles, rooms and scores. Try with bots runs the same rules engine entirely in browser session storage, without signup or writes to any multiplayer database. Practice reloads resume in the same tab; exit clears it. Bots are deliberately simple (draw and occasionally Skip/Attack/Shuffle), not strategic opponents.

Appearance settings are local to each browser. Original uses all existing scans. Illustrated replaces eight core card types (Defuse, Nope, Skip, Attack, Shuffle, Favor, Tacocat, Cattermelon); other cards retain original art. Full card rules remain available through card-name inspection. Hover/selection transitions and a slow active-player glow can be disabled; reduced-motion preferences always override animation.

The left panel holds activity, the right holds chat. The hand is horizontal below the tabletop, with sideways scrolling for larger hands. Compact seats accommodate up to ten players. Mobile stacks the board, hand, chat and log.

Generated illustration atlas: public/illustrated-atlas.png, made with the built-in image generation tool. Prompt: exact 4-column by 2-row ivory-background atlas, hand-drawn expressive cats: defusing a bomb, holding a stop sign, skateboarding, leaping to attack; juggling cards, offering a gift, nestled in a taco, holding watermelon. No text; card titles are rendered as HTML.

Build: Node 24, npm run build. Tests: node --test tests/*.test.mjs. Practice copies in public/practice must be kept in sync with the game engine if future rules change. Original card sources and rules remain in the public JSON catalogs.

## Reference composition update
Desktop gameplay now fits a fixed 1672:941 stage into the viewport with uniform scaling. Table bounds are 12% left, 11% top, 66% width, 45.2% height; chat is to its right, the action bar below it, and the hand below that. The activity log is the sole added left-side panel. Extra controls are available through the table menu. The user-provided reference image is used as a CSS sprite for its logo and cat portraits; original and illustrated card themes remain selectable.

### Approved tinted card theme
The illustrated theme covers all 45 distinct card types across the four modes. The six approved review sheets are preserved in `public/assets/tinted/`; `public/tinted-cards.json` maps each type to its exact sheet region. Cards display the approved artwork directly in hands, piles, inspection dialogs, choice panels, and the catalog. Original artwork remains a selectable local preference. Brief printed descriptions are summaries; the inspection dialog retains the full rules. The coverage test checks every mode against the artwork manifest. Version 1 remains separate.
