import assert from "node:assert/strict";
import test from "node:test";
import { bindDrivingKeyboard, createDrivingControls } from "../.test-build/driving-controls.js";

function setup() {
  const target = new EventTarget();
  const visibility = Object.assign(new EventTarget(), { hidden: false });
  const controls = createDrivingControls();
  const calls = { pause: 0, reset: 0, start: 0 };
  const stop = bindDrivingKeyboard(target, visibility, controls, {
    pause: () => calls.pause++, reset: () => calls.reset++, start: () => calls.start++,
  });
  const key = (type, code, repeat = false) => {
    const event = Object.assign(new Event(type, { cancelable: true }), { code, repeat });
    target.dispatchEvent(event);
    return event;
  };
  return { target, visibility, controls, calls, stop, key };
}

test("blur releases both pedals without relying on keyup", () => {
  const f = setup();
  f.key("keydown", "KeyW");
  f.key("keydown", "KeyS");
  assert.equal(f.controls.gas, true);
  assert.equal(f.controls.brake, true);
  f.target.dispatchEvent(new Event("blur"));
  assert.equal(f.controls.gas, false);
  assert.equal(f.controls.brake, false);
  f.key("keydown", "KeyW");
  assert.equal(f.controls.gas, true);
  f.stop();
});

test("hidden document releases keyboard and pointer input", () => {
  const f = setup();
  f.key("keydown", "ArrowRight");
  f.controls.setPointer("brake", true);
  f.visibility.hidden = true;
  f.visibility.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.controls.gas, false);
  assert.equal(f.controls.brake, false);
  f.visibility.hidden = false;
  f.visibility.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.controls.gas, false);
  f.stop();
});

test("visible visibilitychange does not discard held input", () => {
  const f = setup();
  f.key("keydown", "KeyD");
  f.visibility.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.controls.gas, true);
  f.stop();
});

test("held action keys do not repeat pause, restart, or start", () => {
  const f = setup();
  for (const code of ["Space", "KeyR", "Enter"]) {
    f.key("keydown", code);
    for (let n = 0; n < 5; n++) f.key("keydown", code, true);
  }
  assert.deepEqual(f.calls, { pause: 1, reset: 1, start: 1 });
  f.key("keyup", "Space");
  f.key("keydown", "Space");
  assert.equal(f.calls.pause, 2);
  f.stop();
});

test("releasing one alias leaves the other alias held", () => {
  const f = setup();
  for (const [first, second, pedal] of [
    ["KeyW", "ArrowRight", "gas"], ["KeyS", "ArrowLeft", "brake"],
  ]) {
    f.key("keydown", first);
    f.key("keydown", second);
    f.key("keyup", first);
    assert.equal(f.controls[pedal], true);
    f.key("keyup", second);
    assert.equal(f.controls[pedal], false);
  }
  f.stop();
});

test("keyboard and pointer retain independent pedal ownership", () => {
  const f = setup();
  f.controls.setPointer("gas", true);
  f.key("keydown", "KeyW");
  f.key("keyup", "KeyW");
  assert.equal(f.controls.gas, true);
  f.key("keydown", "KeyW");
  f.controls.setPointer("gas", false);
  assert.equal(f.controls.gas, true);
  f.key("keyup", "KeyW");
  assert.equal(f.controls.gas, false);
  f.stop();
});

test("reset clears every input and instances do not share state", () => {
  const f = setup();
  const other = createDrivingControls();
  f.key("keydown", "KeyW");
  f.controls.setPointer("brake", true);
  assert.equal(other.gas, false);
  assert.equal(other.brake, false);
  f.controls.clear();
  f.key("keydown", "KeyQ");
  assert.equal(f.controls.gas, false);
  assert.equal(f.controls.brake, false);
  f.stop();
});

test("cleanup releases input and removes all listeners", () => {
  const f = setup();
  f.key("keydown", "KeyW");
  f.stop();
  assert.equal(f.controls.gas, false);
  f.key("keydown", "KeyW");
  f.key("keydown", "Space");
  assert.equal(f.controls.gas, false);
  assert.equal(f.calls.pause, 0);
  f.controls.setPointer("brake", true);
  f.target.dispatchEvent(new Event("blur"));
  f.visibility.hidden = true;
  f.visibility.dispatchEvent(new Event("visibilitychange"));
  assert.equal(f.controls.brake, true);
});

test("arrows and space prevent scrolling but unrelated keys remain untouched", () => {
  const f = setup();
  for (const code of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"]) {
    assert.equal(f.key("keydown", code, true).defaultPrevented, true);
  }
  assert.equal(f.key("keydown", "KeyQ").defaultPrevented, false);
  f.stop();
});
