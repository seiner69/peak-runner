# Peak Runner

Peak Runner is a lightweight hill-climb driving game rendered entirely with the Canvas 2D API. The terrain, vehicle, pickups, scenery, and interface are generated in code, so the project has no external art or media dependencies.

## Highlights

- Procedural multi-wave terrain with parallax scenery
- Simple momentum, suspension, landing, rotation, and crash physics
- Fuel and coin pickups across a 15,000-pixel course
- Keyboard and touch controls
- Pause, restart, responsive layout, and a local best score
- No backend, account, analytics, or network API

## Prerequisites

- Node.js 22 or newer
- npm 10 or newer

## Install and run

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

Controls:

- `W`, `D`, `ArrowUp`, or `ArrowRight`: accelerate / lean forward
- `S`, `A`, `ArrowDown`, or `ArrowLeft`: brake / lean backward
- `Space`: pause or resume
- `R`: restart immediately
- Touch devices: use the two on-screen pedals

## Validate

```bash
npm test
npm run build
```

The test suite checks terrain and pickup invariants plus the initial game state. The production build also runs the strict TypeScript check.

## Project structure

```text
src/App.tsx          Canvas rendering, physics loop, input, and UI
src/game-model.ts    Deterministic terrain and initial-state helpers
src/styles.css       Responsive HUD, overlays, and touch controls
src/main.tsx         React entry point
tests/               Node test suite for the game model
```

## Known limitations

- Physics are intentionally arcade-like, not a rigid-body simulation.
- Progress is endless-score style; there are no levels or finish screen.
- The best score uses browser `localStorage` and does not sync across devices.
- Audio and gamepad controls are not included.

## Provenance

The original Codex-assisted prototype was created on 2026-07-21. This repository is a clean standalone reconstruction of the game core: starter-template infrastructure, hosting configuration, build caches, generated outputs, logs, and the original Git history were excluded.

No open-source license is included; default copyright applies.
