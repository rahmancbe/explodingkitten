const hints = {
  favor: "Who should give you a card?",
  targeted: "Who should take two turns?",
  pair: "Steal a random card from whom?",
  triple: "Choose who to ask, then name a card.",
  mark: "Whose card should be revealed?",
  takeThat: "Whose next draw do you want?",
  barking: "Who gets the other Barking Kitten?",
  feed: "Which eliminated player gets the cards?",
  revive: "Who should come back to life?",
};
export function pickerEffect(type, cards, owner) {
  if (cards.length === 3) return "triple";
  if (cards.length === 2) return "pair";
  if (
    type === "barking" &&
    !owner.barking &&
    owner.barkingCount < (cards[0].type === "barking" ? 2 : 1)
  )
    return null;
  return Object.hasOwn(hints, type) ? type : null;
}
export function targetsFor(state, effect) {
  return state.players.filter((p) => {
    if (effect === "revive") return !p.alive && p.grave;
    if (effect === "feed") return !p.alive;
    if (!p.alive || p.id === state.me) return false;
    if (effect === "takeThat") return !p.takeThat;
    return effect === "targeted" || effect === "barking" || p.count > 0;
  });
}
export function createPicker({
  getState,
  open,
  close,
  modal,
  avatar,
  esc,
  cardHTML,
  send,
  toast,
  activeCards,
  updateClocks,
}) {
  let pending = null;
  const titles = {
    pair: "Matching pair",
    triple: "Three of a kind",
    revive: "Revive",
  };
  function valid() {
    const s = getState(),
      p = pending;
    if (
      !p ||
      !s ||
      s.phase !== "playing" ||
      s.code !== p.code ||
      s.round !== p.round ||
      s.me !== p.me
    )
      return false;
    if (p.effect === "revive")
      return (
        s.pending?.kind === "revive" &&
        s.pending.actor === s.me &&
        s.pending.expires === p.expires
      );
    // Feed the Dead can interrupt a reaction, even on another player's turn.
    const timing = p.instantFeed
      ? (!s.pending || s.pending.kind === "reaction") &&
        s.pending?.expires === p.reaction
      : s.turn === s.me && !s.pending;
    return (
      timing &&
      s.turnNumber === p.turnNumber &&
      p.cards.every((id) => s.hand.some((c) => c.id === id))
    );
  }
  function check() {
    if (pending && (!modal.open || !modal.querySelector(".pick-body")))
      pending = null;
    if (pending && !valid()) {
      pending = null;
      close();
    }
  }
  function show(effect, type, chosen = []) {
    const s = getState(),
      targets = targetsFor(s, effect);
    if (!targets.length) {
      toast("No eligible player for this action.");
      return;
    }
    const expires = s.pending?.expires ?? s.deadline;
    pending = {
      effect,
      type,
      code: s.code,
      me: s.me,
      round: s.round,
      turnNumber: s.turnNumber,
      instantFeed: effect === "feed" && chosen[0]?.type === "feed",
      reaction: s.pending?.expires,
      cards: chosen.map((c) => c.id),
      expires,
    };
    const title =
      titles[effect] || activeCards().find((c) => c.id === type)?.name || type;
    const options = targets
      .map(
        (p) =>
          `<button class="pick-person" type="button" data-pick="${esc(p.id)}">${avatar(p)}<strong>${esc(p.name)}</strong><span>${p.alive ? p.count + (p.count === 1 ? " card" : " cards") : "Eliminated"}</span></button>`,
      )
      .join("");
    open(
      "Choose a player",
      `<div class="pick-body"><div class="pick-caption">${cardHTML(type)}<div><b>${esc(title)}</b><p>${hints[effect]}</p></div></div>
  <div class="pick-grid ${targets.length > 3 ? "many" : ""}">${options}</div>
  <div class="pick-footer"><span data-until="${Number(expires)}"></span><button class="button secondary" data-action="close">Cancel</button></div></div>`,
    );
    updateClocks();
  }
  async function choose(id, named) {
    if (!valid()) {
      pending = null;
      close();
      return;
    }
    const s = getState(),
      { effect, cards, expires } = pending;
    const player = targetsFor(s, effect).find((p) => p.id === id);
    if (!player) {
      close();
      toast("That player is no longer eligible.");
      return;
    }
    if (effect === "triple" && !named) {
      pending.target = id;
      const choices = activeCards()
        .filter(
          (c) =>
            c.id !== "imploding" &&
            (c.id !== "exploding" || s.mode === "recipes"),
        )
        .map(
          (c) =>
            `<button type="button" class="pick-name" data-name-card="${esc(c.id)}">${esc(c.name)}</button>`,
        )
        .join("");
      open(
        "Name a card",
        `<div class="pick-body"><div class="pick-caption">${avatar(player)}<p>Ask <strong>${esc(player.name)}</strong> for a card</p></div><div class="pick-names">${choices}</div><div class="pick-footer"><span data-until="${Number(expires)}"></span><button class="button secondary" data-pick-back>Back</button></div></div>`,
      );
      modal.scrollTop = 0;
      updateClocks();
      return;
    }
    pending = null;
    close();
    await send(
      effect === "revive"
        ? { type: "revive", target: id }
        : { type: "play", cards, target: id, ...(named ? { named } : {}) },
    );
  }
  function click(el) {
    if (!pending || !modal.contains(el)) return false;
    if (el.dataset.pick) void choose(el.dataset.pick);
    else if (el.dataset.nameCard)
      void choose(pending.target, el.dataset.nameCard);
    else if (el.hasAttribute("data-pick-back") && valid()) {
      const s = getState();
      show(
        pending.effect,
        pending.type,
        pending.cards.map((id) => s.hand.find((c) => c.id === id)),
      );
    } else return false;
    return true;
  }
  return { show, check, click };
}
