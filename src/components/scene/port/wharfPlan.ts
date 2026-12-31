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

/** A wharf or a sea wall, along the edge where its deck meets the water. */
export interface Quay {
  /** The edge, as the aerial photos have it, the water on its left. */
  path: Plan[];
  /** The deck, m, before the terrain's exaggeration. */
  height: number;
  /** How far in from the edge the deck reaches, m. */
  apron?: number;
  lamps?: boolean;
  /** Rocks or a beach stand against it, so the ground outside is real. */
  bank?: boolean;
  /** There's water behind the deck as well as in front. */
  free?: boolean;
  /** A lower deck stands in front: how far out, m, and how high it is. */
  below?: { reach: number; height: number };
}

/** The timber walks below the promenades, m: about as the lidar has them. */
export const LOWER_WALK = 1.5;

// Traced off LINZ's 2025 photos, a section of the waterfront at a time from
// north to south. waterfrontGeometry.ts stands a deck on each, and the terrain
// bake keeps the ground behind its edge (scripts/cities/wellington/terrain.ts).
export const QUAYS: Record<
  "station" | "queens" | "taranaki" | "waitangi" | "clyde",
  Quay[]
> = {
  station: [
    // CentrePort, then the three long fingers off Waterloo Quay.
    {
      path: [
        [268, 650],
        [309, 418],
        [264, 411],
        [229, 611],
      ],
      height: 2.42,
      apron: 7,
    },
    {
      path: [
        [229, 611],
        [204, 607],
        [161, 575],
        [197, 364],
        [166, 360],
        [140, 510],
        [122, 507],
        [105, 442],
      ],
      height: 2.48,
      apron: 6,
      lamps: true,
    },
    {
      path: [
        [105, 442],
        [124, 334],
        [99, 330],
        [80, 441],
      ],
      height: 2.25,
    },
    {
      path: [
        [80, 441],
        [42, 434],
        [48, 379],
        [36, 377],
        [30, 423],
        [10, 402],
      ],
      height: 2.28,
      apron: 4,
    },
    {
      path: [
        [10, 402],
        [16, 333],
        [5, 332],
        [0.4, 381],
      ],
      height: 2.13,
      apron: 4,
    },
    // The promenade past the sheds, with a channel behind it.
    {
      path: [
        [19, 300],
        [-21, 192],
      ],
      height: 2.24,
      lamps: true,
      free: true,
    },
    {
      path: [
        [-21, 192],
        [-12, 192],
      ],
      height: 2.24,
    },
  ],
  queens: [
    // Outer T, the two basins either side of the stem, and the ferry landing.
    {
      path: [
        [33, 120],
        [24, 219],
        [27, 222],
        [62, 225],
        [65, 222],
        [88, 1],
        [57, -3],
        [48, 89],
      ],
      height: 2.38,
      lamps: true,
    },
    {
      path: [
        [48, 89],
        [8, 85],
        [19, -30],
        [-2, -32],
        [-16, -48],
      ],
      height: 2.35,
      apron: 4.5,
    },
    {
      path: [
        [-12, 192],
        [0, 114],
        [6, 114],
      ],
      height: 2.37,
      apron: 4,
    },
    // Under the restaurant, which stands over the water.
    {
      path: [
        [6, 114],
        [4, 132],
        [32, 135],
      ],
      height: 2.37,
      apron: 4,
      free: true,
    },
    // Frank Kitts Park seawall and the cantilever overlooking the harbour.
    {
      path: [
        [-16, -48],
        [17, -234],
        [18, -249],
        [11, -256],
        [-7, -256],
      ],
      height: 2.62,
      lamps: true,
    },
  ],
  taranaki: [
    {
      path: [
        [47, -286],
        [64, -284],
        [67, -287],
        [79, -436],
        [86.6, -435.5],
      ],
      height: 3.13,
      apron: 8,
      lamps: true,
    },
    {
      path: [
        [92.5, -433],
        [310, -410],
        [314, -420],
        [333, -418],
        [338.5, -474],
      ],
      height: 3.14,
      apron: 6,
      lamps: true,
    },
    {
      path: [
        [338.5, -474],
        [345, -541],
      ],
      height: 3.14,
      apron: 6,
      lamps: true,
      below: { reach: 3.8, height: LOWER_WALK },
    },
    // The walk down by the water, as far as the beach.
    {
      path: [
        [338.6, -473.5],
        [342.1, -473.5],
        [345.5, -510],
      ],
      height: LOWER_WALK,
      apron: 3.8,
    },
    {
      path: [
        [345.5, -510],
        [348.3, -540],
      ],
      height: LOWER_WALK,
      apron: 3.8,
      bank: true,
    },
  ],
  waitangi: [
    {
      path: [
        [381, -544],
        [435, -538],
        [481, -545],
        [522, -550],
      ],
      height: 3.02,
      below: { reach: 25, height: LOWER_WALK },
    },
    // The boardwalk in front of it, and the marina's timber yard at the end.
    {
      path: [
        [380.6, -541.5],
        [404.2, -538.7],
        [407.2, -535.5],
        [417, -534.5],
        [420, -537.1],
        [435.4, -535.3],
        [471.7, -540.8],
        [476.8, -539.3],
        [478.8, -527.4],
        [494.3, -529.7],
        [523, -527.2],
        [525.6, -526],
      ],
      height: LOWER_WALK,
      apron: 4,
    },
  ],
  clyde: [
    // The boardwalk along the marina's side of Clyde Quay Wharf, then the wharf
    // itself: round its end, down the harbour's side and along to the slip.
    {
      path: [
        [525.6, -526],
        [504, -320],
      ],
      height: 3.06,
    },
    {
      path: [
        [506.4, -320],
        [505.4, -310.3],
        [513.2, -303.4],
        [533, -301.2],
        [541.2, -306.7],
        [567.6, -558.9],
        [583, -562],
      ],
      height: 3.06,
    },
    {
      path: [
        [583, -562],
        [558, -633],
        [578, -654],
      ],
      height: 2.72,
      apron: 4.4,
    },
    // Freyberg Pool stands at the water's edge.
    {
      path: [
        [837.5, -603],
        [821.3, -571.6],
      ],
      height: 2.5,
      apron: 1.2,
      free: true,
    },
    {
      path: [
        [821.3, -571.6],
        [809.3, -549.2],
      ],
      height: 2.5,
      apron: 4,
    },
    {
      path: [
        [809.3, -549.2],
        [870, -518],
      ],
      height: 2.5,
      apron: 3.4,
      bank: true,
    },
  ],
};

/** The finger and the float at Clyde Quay's south-east corner, m wide. */
export const CLYDE_LANDING: [from: Plan, to: Plan, width: number][] = [
  [[818.6, -601.4], [822.3, -608.8], 1.1],
  [[821.3, -609.9], [826.5, -607.5], 1.9],
];

/**
 * How far a place is from a quay's edge, m: out over the water, or in under
 * the deck if it's negative; null past either end of it.
 */
export function offQuay(path: Plan[], [x, y]: Plan): number | null {
  let best = Infinity;
  let off: number | null = null;

  /** Positive to the left, over the water, of one side. */
  const left = (i: number) => {
    const [a, b] = path[i];
    const [c, d] = path[i + 1];

    return (c - a) * (y - b) - (d - b) * (x - a);
  };

  for (let i = 0; i < path.length - 1; i++) {
    const [a, b] = path[i];
    const [c, d] = path[i + 1];

    const t =
      ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2);

    const u = Math.min(1, Math.max(0, t));
    const distance = Math.hypot(x - a - u * (c - a), y - b - u * (d - b));

    if (distance > best) continue;
    best = distance;

    if ((t < 0 && i === 0) || (t > 1 && i === path.length - 2)) {
      off = null;
      continue;
    }

    // Nearest to a corner, it's on the same side of both edges that meet there.
    off = left(i) > 0 ? distance : -distance;
  }

  return off;
}
