/* Original Edition 2025; original artwork, visual design v2. */
window.CARDS = [
  {
    "id": "exploding",
    "name": "Exploding Kitten",
    "count": 4,
    "category": "danger",
    "color": "#eb4c3f",
    "shortLabel": "DANGER",
    "rules": "Reveal immediately. Use a Defuse or you are out.",
    "flavor": "A little fluff. A lot of trouble.",
    "optional": false
  },
  {
    "id": "defuse",
    "name": "Defuse",
    "count": 6,
    "category": "defense",
    "color": "#83c86a",
    "shortLabel": "SURVIVE",
    "rules": "Survive an explosion. Secretly return the kitten to the deck.",
    "flavor": "Keep calm. Keep your whiskers.",
    "optional": false
  },
  {
    "id": "attack",
    "name": "Attack",
    "count": 4,
    "category": "action",
    "color": "#f5c747",
    "shortLabel": "2 TURNS",
    "rules": "End without drawing. The next player takes two turns.",
    "flavor": "Double the paws. Double the problem.",
    "optional": false
  },
  {
    "id": "skip",
    "name": "Skip",
    "count": 4,
    "category": "action",
    "color": "#7cbcd4",
    "shortLabel": "NO DRAW",
    "rules": "End one turn without drawing a card.",
    "flavor": "Places to be. Explosions to avoid.",
    "optional": false
  },
  {
    "id": "nope",
    "name": "Nope",
    "count": 5,
    "category": "reaction",
    "color": "#e95b61",
    "shortLabel": "CANCEL",
    "rules": "Cancel a pending action. Never an explosion or a Defuse.",
    "flavor": "Absolutely, categorically, no.",
    "optional": false
  },
  {
    "id": "favor",
    "name": "Favor",
    "count": 4,
    "category": "action",
    "color": "#e8a7bb",
    "shortLabel": "GIFT",
    "rules": "Choose another player. They choose one card to give you.",
    "flavor": "With eyes like these, how could you refuse?",
    "optional": false
  },
  {
    "id": "shuffle",
    "name": "Shuffle",
    "count": 4,
    "category": "action",
    "color": "#6dc8c3",
    "shortLabel": "MIX IT UP",
    "rules": "Randomize the draw pile. Your turn continues.",
    "flavor": "A fresh start. Same questionable odds.",
    "optional": false
  },
  {
    "id": "future",
    "name": "See the Future",
    "count": 5,
    "category": "action",
    "color": "#b094d2",
    "shortLabel": "PEEK 3",
    "rules": "Privately view the top three cards. Keep their order.",
    "flavor": "The future is looking suspiciously fluffy.",
    "optional": false
  },
  {
    "id": "taco",
    "name": "Tacocat",
    "count": 4,
    "category": "cat",
    "color": "#ebbd64",
    "shortLabel": "MATCH A PAIR",
    "rules": "Play two matching cats to steal one random card.",
    "flavor": "Crunchy on the outside. Cat on the inside.",
    "optional": false
  },
  {
    "id": "potato",
    "name": "Hairy Potato Cat",
    "count": 4,
    "category": "cat",
    "color": "#bda182",
    "shortLabel": "MATCH A PAIR",
    "rules": "Play two matching cats to steal one random card.",
    "flavor": "Mostly potato. Entirely unpredictable.",
    "optional": false
  },
  {
    "id": "melon",
    "name": "Cattermelon",
    "count": 4,
    "category": "cat",
    "color": "#99c579",
    "shortLabel": "MATCH A PAIR",
    "rules": "Play two matching cats to steal one random card.",
    "flavor": "Sweet, striped, slightly suspicious.",
    "optional": false
  },
  {
    "id": "beard",
    "name": "Beard Cat",
    "count": 4,
    "category": "cat",
    "color": "#c3a28e",
    "shortLabel": "MATCH A PAIR",
    "rules": "Play two matching cats to steal one random card.",
    "flavor": "Distinguished whiskers. Undignified plans.",
    "optional": false
  },
  {
    "id": "rainbow",
    "name": "Rainbow-Ralphing Cat",
    "count": 4,
    "category": "cat",
    "color": "#c79acb",
    "shortLabel": "MATCH A PAIR",
    "rules": "Play two matching cats to steal one random card.",
    "flavor": "Too much joy to keep inside.",
    "optional": false
  },
  {
    "id": "targeted",
    "name": "Targeted Attack",
    "count": null,
    "category": "expansion",
    "color": "#ef8c4e",
    "shortLabel": "CHOOSE \u00b7 2",
    "rules": "End without drawing. Choose who takes two turns.",
    "flavor": "A very personal invitation to panic.",
    "optional": true
  },
  {
    "id": "alter",
    "name": "Alter the Future",
    "count": null,
    "category": "expansion",
    "color": "#9b83ce",
    "shortLabel": "REORDER 3",
    "rules": "Privately rearrange the top three cards of the deck.",
    "flavor": "Tomorrow could use a small adjustment.",
    "optional": true
  },
  {
    "id": "feral",
    "name": "Feral Cat",
    "count": null,
    "category": "expansion",
    "color": "#c6b75f",
    "shortLabel": "WILD CAT",
    "rules": "Stand in for any Cat Card in a matching combo.",
    "flavor": "No manners. Excellent connections.",
    "optional": true
  },
  {
    "id": "back",
    "name": "Card Back",
    "count": null,
    "category": "back",
    "color": "#eb4c3f",
    "shortLabel": "GAME NIGHT",
    "rules": "One shared back for every card.",
    "flavor": "Stay curious. Stay un-exploded.",
    "optional": false
  }
];
window.CARD_SOURCES = [
  {
    "label": "Original Edition rules (2025)",
    "url": "https://cdn.shopify.com/s/files/1/0345/9180/1483/files/ekoe-instructions-english.pdf?v=1743802429"
  },
  {
    "label": "Official expansion card field guide",
    "url": "https://www.explodingkittens.com/blogs/news/exploding-kittens-tournament"
  }
];
