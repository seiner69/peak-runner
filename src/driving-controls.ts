const GAS_KEYS = new Set(["ArrowUp", "ArrowRight", "KeyW", "KeyD"]);
const BRAKE_KEYS = new Set(["ArrowDown", "ArrowLeft", "KeyS", "KeyA"]);

type Pedal = "gas" | "brake";

export function createDrivingControls() {
  const held = new Set<string>();
  const pointer = { gas: false, brake: false };
  return {
    get gas() { return pointer.gas || [...held].some(code => GAS_KEYS.has(code)); },
    get brake() { return pointer.brake || [...held].some(code => BRAKE_KEYS.has(code)); },
    setKey(code: string, pressed: boolean) {
      if (!GAS_KEYS.has(code) && !BRAKE_KEYS.has(code)) return;
      if (pressed) held.add(code);
      else held.delete(code);
    },
    setPointer(pedal: Pedal, pressed: boolean) { pointer[pedal] = pressed; },
    clear() { held.clear(); pointer.gas = pointer.brake = false; },
  };
}

type Actions = { pause(): void; reset(): void; start(): void };

export function bindDrivingKeyboard(
  target: EventTarget,
  visibility: EventTarget & { readonly hidden: boolean },
  controls: ReturnType<typeof createDrivingControls>,
  actions: Actions,
) {
  const down = (raw: Event) => {
    const event = raw as KeyboardEvent;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    controls.setKey(event.code, true);
    if (event.repeat) return;
    if (event.code === "Space") actions.pause();
    if (event.code === "KeyR") actions.reset();
    if (event.code === "Enter") actions.start();
  };
  const up = (raw: Event) => controls.setKey((raw as KeyboardEvent).code, false);
  const clear = () => controls.clear();
  const hidden = () => { if (visibility.hidden) clear(); };

  target.addEventListener("keydown", down, { passive: false });
  target.addEventListener("keyup", up);
  target.addEventListener("blur", clear);
  visibility.addEventListener("visibilitychange", hidden);
  return () => {
    target.removeEventListener("keydown", down);
    target.removeEventListener("keyup", up);
    target.removeEventListener("blur", clear);
    visibility.removeEventListener("visibilitychange", hidden);
    clear();
  };
}
