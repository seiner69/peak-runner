export type GameMode = "ready" | "playing" | "paused" | "over";

export type Pickup = {
  x: number;
  kind: "coin" | "fuel";
  taken: boolean;
};

export type GameState = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  fuel: number;
  coins: number;
  distance: number;
  mode: GameMode;
  lastTime: number;
  pickups: Pickup[];
  cameraX: number;
};

/** The last frame must reach the results card even between regular HUD updates. */
export function sampleHud(state: GameState, timeMs: number, lastUpdateMs: number) {
  if (state.mode !== "over" && timeMs - lastUpdateMs < 100) return null;
  return { distance: state.distance, coins: state.coins, fuel: Math.round(state.fuel) };
}

export function terrain(x: number): number {
  const rolling = Math.sin(x * 0.006) * 56 + Math.sin(x * 0.013 + 1.4) * 24;
  const longHill = Math.sin(x * 0.0021 - 0.8) * 76;
  const rough = Math.sin(x * 0.031) * 5;
  return 465 + rolling + longHill + rough;
}

export function createPickups(): Pickup[] {
  const items: Pickup[] = [];
  for (let x = 430; x < 15000; x += 310) {
    items.push({ x, kind: "coin", taken: false });
    if (x % 1550 === 430) {
      items.push({ x: x + 120, kind: "fuel", taken: false });
    }
  }
  return items;
}

export function freshState(): GameState {
  return {
    x: 180,
    y: terrain(180) - 56,
    vx: 0,
    vy: 0,
    angle: 0,
    spin: 0,
    fuel: 100,
    coins: 0,
    distance: 0,
    mode: "ready",
    lastTime: 0,
    pickups: createPickups(),
    cameraX: 0,
  };
}
