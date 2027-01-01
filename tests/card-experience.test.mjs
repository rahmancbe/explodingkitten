import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { animator, motionKeys } from "../scripts/card-loops/animator.mjs";
import {
  createPicker,
  pickerEffect,
  targetsFor,
} from "../public/player-picker.mjs";

test("all rebuilt illustrations draw a frame and restore the original pixels", () => {
  const art = JSON.parse(
    readFileSync(new URL("../public/rebuilt-cards.json", import.meta.url)),
  );
  assert.deepEqual([...motionKeys].sort(), Object.keys(art).sort());
  const pixels = Uint8ClampedArray.from(
    { length: 100 * 140 * 4 },
    (_, i) => i % 251,
  );
  let result;
  function context() {
    return new Proxy(
      {
        canvas: { width: 100, height: 140, style: {} },
        getImageData: () => ({ data: pixels.slice() }),
        putImageData: (img) => {
          result = img.data;
        },
        createRadialGradient: () => ({ addColorStop() {} }),
      },
      { get: (o, k) => o[k] ?? (() => {}) },
    );
  }
  for (const key of motionKeys) {
    const ctx = context();
    const { paint, insets } = animator(key, context(), ctx);
    paint(0.31);
    assert.ok(
      result.some((x, i) => x !== pixels[i]),
      key,
    );
    assert.ok(insets.every((n) => n > 0));
    paint(1);
    assert.deepEqual(result, pixels);
  }
});
test("every rebuilt face ships an infinite animated WebP with transparent margins", () => {
  for (const key of motionKeys) {
    const bytes = readFileSync(
      new URL("../public/assets/card-loops/" + key + ".webp", import.meta.url),
    );
    assert.equal(bytes.toString("ascii", 8, 12), "WEBP");
    let frames = 0,
      loop;
    for (let i = 12; i + 8 <= bytes.length;) {
      const tag = bytes.toString("ascii", i, i + 4),
        size = bytes.readUInt32LE(i + 4);
      if (tag === "ANIM") loop = bytes.readUInt16LE(i + 12);
      if (tag === "ANMF") {
        frames++;
        assert.ok(bytes.readUIntLE(i + 20, 3) > 0, key);
      }
      i += 8 + size + (size % 2);
    }
    assert.equal(loop, 0, key);
    assert.equal(frames, 32, key);
    assert.ok(bytes[20] & 16, key);
  }
});
function table() {
  return {
    code: "R",
    phase: "playing",
    round: 1,
    turnNumber: 3,
    me: "a",
    turn: "a",
    hand: [1, 2, 3].map((id) => ({ type: "favor", id })),
    players: [
      { id: "a", alive: true, count: 3 },
      { id: "b", name: "B", alive: true, count: 1, takeThat: "a" },
      { id: "c", alive: true, count: 0 },
      { id: "d", alive: false, grave: true },
    ],
  };
}
test("only eligible player avatars appear for each effect", () => {
  const ids = (e) => targetsFor(table(), e).map((p) => p.id);
  for (const e of ["favor", "mark", "pair", "triple"])
    assert.deepEqual(ids(e), ["b"]);
  for (const e of ["targeted", "barking"]) assert.deepEqual(ids(e), ["b", "c"]);
  for (const e of ["feed", "revive"]) assert.deepEqual(ids(e), ["d"]);
  assert.deepEqual(ids("takeThat"), ["c"]);
  assert.equal(pickerEffect("favor", table().hand.slice(1), {}), "pair");
  assert.equal(pickerEffect("favor", table().hand, {}), "triple");
  assert.equal(
    pickerEffect("barking", [{ type: "barking" }], { barkingCount: 1 }),
    null,
  );
  assert.equal(
    pickerEffect("barking", [{ type: "clone" }], { barkingCount: 1 }),
    "barking",
  );
});
test("avatar click submits once, triple waits for a card name, stale turns close", () => {
  const s = table(),
    sent = [];
  let body;
  const modal = {
    open: false,
    contains: () => true,
    querySelector: () => true,
  };
  const picker = createPicker({
    getState: () => s,
    modal,
    open: (_, html) => {
      body = html;
      modal.open = true;
    },
    close: () => (modal.open = false),
    avatar: (p) => "portrait-" + p.id,
    esc: String,
    cardHTML: () => "",
    send: (a) => sent.push(a),
    activeCards: () => [{ id: "skip", name: "Skip" }],
    updateClocks() {},
  });
  const click = (dataset) =>
    picker.click({ dataset, hasAttribute: () => false });
  picker.show("favor", "favor", s.hand.slice(0, 1));
  assert.match(body, /portrait-b/);
  click({ pick: "b" });
  click({ pick: "b" });
  assert.deepEqual(sent, [{ type: "play", cards: [1], target: "b" }]);
  picker.show("triple", "favor", s.hand);
  click({ pick: "b" });
  assert.equal(sent.length, 1);
  click({ nameCard: "skip" });
  assert.deepEqual(sent[1], {
    type: "play",
    cards: [1, 2, 3],
    target: "b",
    named: "skip",
  });
  picker.show("pair", "favor", s.hand.slice(1));
  s.turnNumber++;
  picker.check();
  assert.equal(modal.open, false);
  click({ pick: "b" });
  assert.equal(sent.length, 2);
  s.pending = { kind: "revive", actor: "a", expires: 1234 };
  picker.show("revive", "zombie");
  click({ pick: "d" });
  assert.deepEqual(sent[2], { type: "revive", target: "d" });
  s.turn = "b";
  s.pending = { kind: "reaction", expires: 3456 };
  s.hand[0].type = "feed";
  picker.show("feed", "feed", [s.hand[0]]);
  click({ pick: "d" });
  assert.deepEqual(sent[3], { type: "play", cards: [1], target: "d" });
});
