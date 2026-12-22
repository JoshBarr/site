import type { RefreshSchedule } from "./stagger";
import type { WorldMemory } from "./world/memory";

// What the cost table (scripts/perf/cost.mjs) needs from the page to switch
// parts of the frame off one at a time: the renderer, the scene and the
// passes that aren't objects in it (the cloud march, its blur, the haze's
// volume, the sea's waves and mirror). Only with ?cost: otherwise nothing's
// kept.

const COST =
  typeof location !== "undefined" &&
  new URLSearchParams(location.search).has("cost");

/**
 * What's handed over. Typed loosely on purpose: the script reaches into
 * each by its own methods (updateBefore, update), as three has them.
 */
interface CostParts {
  pauseClock?: (held: boolean) => void;
  lens?: object;
  renderer?: object;
  scene?: object;
  camera?: object;
  scenePass?: object;
  /** The frame's last draw, plain or whole (frame/present.ts). */
  pipeline?: object;
  clouds?: object;
  history?: object | null;
  refresh?: RefreshSchedule["inspect"];
  soft?: object;
  volume?: object | null;
  sunMap?: object | null;
  /** The cloud layers' uniforms: their drift is set by the flicker harness. */
  layers?: object;
  /** Whether the clouds' passes may rest under an empty sky (clearSky.ts). */
  skyRest?: object;
  /** The night's bloom (glow.ts), null by day. */
  glow?: object | null;
  sea?: { simulation: object | null; mirror: object; seaView: object };
  /** Whether the grid's towers and wires are drawn by the view (cells.ts). */
  power?: object;
  controls?: object;
  follow?: object;
  /** The terrain's ground cover worked out under the sea too, or not. */
  terrain?: { coverUnderSea: (everywhere: boolean) => void };
  /** The buildings' ambient occlusion (ao.ts), and whether it's on. */
  ao?: { on: boolean };
  /** Build a camera material for the four-vertex comparison. */
  fitCard?: (fit: "rect" | "trapezoid" | "fitted") => object;
  /** How far every tree's drawn, m: the thinning starts there (material.ts). */
  trees?: { full: { value: number } };
  /** Browser-only instrumentation for the offline tree streaming replay. */
  treeStream?: object;
  reads?: object;
  memory?: WorldMemory;
  /** Shadow maps outside the scene's lights (see cost.mjs). */
  vsm?: object;
  liveShadows?: { on: boolean };
  shadows?: { near: object; mid: object; live: object };
}

declare global {
  /** Set with ?cost, for scripts/perf/cost.mjs. */
  var __cost: CostParts | undefined;
}

/** Hands `parts` to the cost table, with ?cost. */
export function exposeForCost(parts: CostParts) {
  if (!COST) return;

  globalThis.__cost = { ...globalThis.__cost, ...parts };
}
