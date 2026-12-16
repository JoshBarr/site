import { compileTransitions } from "../assets/transitions";

// Finish the blends at the original cutoffs so high-detail geometry
// doesn't reach farther. The card fade follows the runtime mesh limit.
export function treeTransitions(close: number) {
  return compileTransitions(
    [
      { id: "close" },
      { id: "mid", fadeIn: [close * 0.8, close] },
      { id: "far", fadeIn: [close * 1.8, close * 2] },
    ],
    { id: "card", startFraction: 0.84 }
  );
}

const params = new URLSearchParams(
  typeof location === "undefined" ? "" : location.search
);

function positive(value: string | null, fallback: number) {
  const n = Number(value);

  return n >= 0.001 && Number.isFinite(Math.fround(n)) ? n : fallback;
}

/** Query overrides apply to the desktop inspection lens and scene alike. */
export function treeDistances(
  query: URLSearchParams,
  quality: { nearDistance: number; fullDistance: number }
) {
  const full = positive(query.get("treefull"), quality.fullDistance);
  const near = positive(query.get("treenear"), quality.nearDistance);

  return { full, near: Math.min(near, full) };
}

const close = positive(params.get("treeclose"), 60);

export const treeLOD = treeTransitions(
  Number.isFinite(Math.fround(close * 2)) ? close : 60
);
