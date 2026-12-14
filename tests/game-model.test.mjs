import assert from "node:assert/strict";
import test from "node:test";
import { createPickups, freshState, sampleHud, terrain } from "../.test-build/game-model.js";

test("terrain is deterministic and varied", () => {
  assert.equal(terrain(1234), terrain(1234));
  assert.notEqual(terrain(100), terrain(800));
  for (const x of [0, 100, 1000, 14999]) {
    assert.ok(Number.isFinite(terrain(x)));
  }
});

test("pickups are ordered, finite, and include both kinds", () => {
  const pickups = createPickups();
  assert.ok(pickups.length > 40);
  assert.ok(pickups.some((item) => item.kind === "coin"));
  assert.ok(pickups.some((item) => item.kind === "fuel"));
  assert.ok(pickups.every((item, index) => index === 0 || item.x >= pickups[index - 1].x));
  assert.ok(pickups.every((item) => item.taken === false));
});

test("fresh state starts in a valid ready position", () => {
  const state = freshState();
  assert.equal(state.mode, "ready");
  assert.equal(state.fuel, 100);
  assert.equal(state.coins, 0);
  assert.equal(state.distance, 0);
  assert.equal(state.y, terrain(state.x) - 56);
  assert.ok(state.pickups.length > 0);
});

test("regular HUD snapshots are spaced at least 100 ms apart", () => {
  const state = { ...freshState(), mode: "playing", distance: 40, coins: 2, fuel: 17.8 };
  const first = sampleHud(state, 100, -Infinity);
  assert.deepEqual(first, { distance: 40, coins: 2, fuel: 18 });
  state.distance = 41;
  assert.equal(sampleHud(state, 199, 100), null);
  assert.equal(sampleHud(state, 200, 100).distance, 41);
  assert.equal(first.distance, 40);
});

test("the final HUD includes the last metres and pickup inside the refresh interval", () => {
  const state = { ...freshState(), mode: "playing", distance: 40, coins: 2, fuel: 1 };
  const previous = sampleHud(state, 100, 0);
  assert.equal(sampleHud(state, 150, 100), null);
  Object.assign(state, { mode: "over", distance: 42, coins: 3, fuel: 0 });
  assert.deepEqual(sampleHud(state, 150, 100), { distance: 42, coins: 3, fuel: 0 });
  assert.deepEqual(previous, { distance: 40, coins: 2, fuel: 1 });
});
