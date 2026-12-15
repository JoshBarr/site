// Metres east and north of this NZTM point.
export const WATERFRONT_ORIGIN = [1749000, 5428000] as const;

export type Plan = [east: number, north: number];

// Inside the concrete coping beside Te Papa, clockwise from the north
// corner (LINZ Wellington 2025, BQ31_1000_2136). The terrain and
// the suspended wharf deck must follow the same opening.
export const TE_PAPA_OPENING: Plan[] = [
  [106.4, -454.4],
  [128.5, -464.1],
  [123.6, -474.8],
  [107.8, -467.8],
];

// Open to the harbour across the first edge, walled on the other three.
export const DIVING_INLET: Plan[] = [
  [86.6, -435.5],
  [92.5, -433],
  [94.5, -467],
  [87, -466.9],
];

// The timber crossing at the mouth of Waitangi Stream and the narrower
// wetland boardwalk inland. Share the surveyed spans with tree clearance.
export const WAITANGI_CROSSINGS: {
  from: Plan;
  to: Plan;
  width: number;
  height: number;
}[] = [
  { from: [341.2, -552.9], to: [381.5, -549.1], width: 7.8, height: 3.32 },
  { from: [347, -579.4], to: [385.6, -585.5], width: 3.1, height: 3.04 },
];
