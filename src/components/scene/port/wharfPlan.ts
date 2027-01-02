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

// Whairepo Lagoon's steps, terraces and ramps, for what stands on them and for
// the ground, which has to be out of the way under them. They go up to dry land
// at the end of each list, along the left of whoever walks up them.

/** The top of the Boatshed Steps, from the rocks round to the terraces. */
export const BOATSHED_STEPS: Plan[] = [
  [5.9, -302.3],
  [6.6, -308],
  [7.4, -316],
  [8.2, -324],
  [9.1, -332],
  [9.5, -338],
  [9.3, -343],
  [8.4, -348],
  [6.6, -352.8],
  [3.8, -357.6],
  [1.6, -360.6],
];

/** How far out from their top the bottom one reaches, m. */
export const BOATSHED_REACH = 5.4;

/** The steps along the north side: the top one's edge, then the bottom's. */
export const NORTH_STEPS: [top: [Plan, Plan], foot: [Plan, Plan]] = [
  [
    [-32, -253.6],
    [-8.7, -250.2],
  ],
  [
    [-30.2, -259.8],
    [-8.2, -256.8],
  ],
];

/** The round platform beside them, and how far out its lower step goes, m. */
const PLATFORM_AT: Plan = [-40.2, -254];

export const PLATFORM = { at: PLATFORM_AT, step: 9.9, inner: 8 };

/** Where the terraces are: up the slope from the water, and along it. */
export const terraced = (up: number, along: number): Plan => [
  0.782 * up + 0.623 * along,
  -0.623 * up + 0.782 * along,
];

/** Point Jerningham's outer wall, along the rocks. North-west end first. */
export const JERNINGHAM: Plan[] = [
  [1964.5, -108],
  [1970.5, -101],
  [1976.8, -93.6],
  [1988.6, -79.6],
  [1998.6, -68.9],
  [2010, -63.4],
  [2021.4, -60.9],
  [2033.6, -61.2],
  [2044.3, -64.3],
  [2055, -70.4],
  [2065.7, -80.4],
  [2072.1, -91.1],
  [2074.6, -100.7],
  [2074.9, -113.6],
  [2073.6, -140],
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
  /** Not a wharf: a model of its own stands here, and only the ground's cut. */
  shore?: boolean;
}

/** The timber walks below the promenades, m: about as the lidar has them. */
export const LOWER_WALK = 1.5;

// Traced off LINZ's 2025 photos, a section of the waterfront at a time from
// north to south. waterfrontGeometry.ts stands a deck on each, and the terrain
// bake keeps the ground behind its edge (scripts/cities/wellington/terrain.ts).
export const QUAYS: Record<
  | "station"
  | "queens"
  | "lagoon"
  | "taranaki"
  | "waitangi"
  | "clyde"
  | "parade"
  | "jerningham",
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
      // Right across it, from either side.
      apron: 12.7,
    },
    {
      path: [
        [80, 441],
        [42, 434],
        [48, 379],
        [36, 377],
        [30, 423],
      ],
      height: 2.28,
      apron: 6.1,
    },
    // The boardwalk past Whitmore Plaza, at the plaza's own level.
    {
      path: [
        [30, 423],
        [27.3, 419.5],
        [24.5, 415.5],
        [9.3, 395],
      ],
      height: 2.11,
      apron: 4,
    },
    // Kumutoto Wharf, right across from either side, and on to the deck.
    {
      path: [
        [9.3, 395],
        [11.8, 374],
        [16.3, 332.5],
        [6.3, 332.6],
        [3.6, 357.5],
        [0.9, 383.5],
        [-5.2, 374.5],
      ],
      height: 1.99,
      apron: 5.3,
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
    // Frank Kitts Park's sea wall, with rocks tipped against it.
    {
      path: [
        [-15.2, -48.5],
        [-14.7, -60],
        [-13.7, -75],
        [-12, -85],
        [-9.9, -100],
        [-8.3, -115],
        [-6.5, -130],
        [-4.3, -150],
        [0.4, -180],
        [3.1, -210],
        [5.7, -234.6],
      ],
      height: 2.1,
      apron: 2.2,
      shore: true,
    },
    // The timber corner past the end of it, where the footbridge starts.
    {
      path: [
        [6.5, -235],
        [16, -233.7],
        [17.5, -249],
        [10.8, -253.5],
        [-7.8, -255.9],
        [-8.4, -250.4],
      ],
      height: 2.74,
      apron: 4,
    },
  ],
  // Whairepo Lagoon. The council's lidar runs its walls and steps out into a
  // beach. The wall on the west, then the walk under the City to Sea Bridge.
  lagoon: [
    {
      path: [
        [-66.9, -257.6],
        [-64.7, -284.7],
        [-61, -285],
        [-60.2, -311],
      ],
      height: 1.4,
      apron: 2,
      shore: true,
    },
    {
      path: [
        [-60.2, -311],
        [-59, -324.3],
        [-56.4, -324.3],
        [-55.2, -332],
        [-54, -341.5],
      ],
      height: 1.4,
      apron: 5,
      shore: true,
    },
    // The path by the water, and the wide ramp up to Te Raukura from it.
    {
      path: [
        [-54, -341.5],
        [-51.4, -350],
        [-48.8, -365],
        [-47.4, -375.6],
        [-44.4, -379.6],
        [-38, -381.3],
        [-24.4, -386.6],
      ],
      height: 0.85,
      apron: 2,
      shore: true,
    },
    // Round the island's rocks, and those by the boat shed.
    {
      path: [
        [1, -303.4],
        [-10, -306],
        [-17, -303],
        [-20.5, -298],
        [-21.5, -288],
        [-18.5, -279.5],
        [-12, -275.5],
        [0, -272.5],
        [10, -271.5],
        [19, -275],
        [25.5, -279.5],
        [24, -287],
        [30, -293],
        [37, -300],
        [41, -308],
        [42, -318],
        [39.6, -326],
      ],
      height: 0.4,
      apron: 0.5,
      shore: true,
    },
    // The walls round the inlet behind it.
    {
      path: [
        [39.6, -326],
        [50.2, -326],
        [49.7, -304.5],
        [42, -299],
        [41.8, -289.6],
      ],
      height: 2.8,
      apron: 2.4,
      shore: true,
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
    // Freyberg Pool stands at the water's edge, and past it there's the wall
    // that its lawn's behind.
    {
      path: [
        [837.5, -603],
        [821.3, -571.6],
      ],
      height: 1.6,
      apron: 1.2,
      free: true,
      shore: true,
    },
    {
      path: [
        [820.5, -572.1],
        [808.5, -549.7],
      ],
      height: 1.85,
      apron: 5,
      shore: true,
    },
  ],
  // Oriental Parade's sea wall, from the end of the beach round to the rocks.
  parade: [
    {
      path: [
        [1349.9, -603.6],
        [1380.9, -595.8],
        [1384.8, -594.8],
        [1391.9, -592.3],
        [1395.2, -590.9],
        [1398.0, -589.3],
        [1400.6, -587.7],
        [1406.3, -583.6],
        [1411.4, -579.0],
      ],
      height: 1.8,
      apron: 4,
      // There's sand below it as far as the last steps.
      bank: true,
      shore: true,
    },
    {
      path: [
        [1411.4, -579.0],
        [1416.3, -573.7],
        [1420.9, -568.3],
        [1425.1, -562.4],
        [1428.6, -557.0],
        [1445.0, -528.7],
      ],
      height: 1.8,
      apron: 4,
      shore: true,
    },
    {
      path: [
        [1445.0, -528.7],
        [1450.3, -519.6],
        [1457.7, -505.7],
        [1461.1, -498.4],
        [1463.7, -491.9],
        [1481.4, -444.5],
        [1487.4, -427.7],
        [1489.8, -421.7],
        [1492.9, -416.0],
        [1496.5, -410.9],
        [1499.9, -406.9],
        [1503.7, -403.5],
        [1507.8, -400.3],
        [1512.6, -397.5],
        [1550.9, -378.4],
      ],
      height: 1.75,
      apron: 4,
      shore: true,
    },
    {
      path: [
        [1550.9, -378.4],
        [1586.7, -360.4],
        [1600.6, -352.4],
        [1610.8, -346.0],
        [1637.1, -330.7],
      ],
      height: 2.0,
      apron: 4,
      shore: true,
    },
    {
      path: [
        [1637.1, -330.7],
        [1649.9, -323.1],
        [1668.5, -311.6],
        [1674.3, -308.6],
        [1687.2, -301.0],
        [1693.6, -297.5],
      ],
      height: 2.5,
      apron: 4,
      shore: true,
    },
    {
      path: [
        [1693.6, -297.5],
        [1699.9, -293.6],
        [1702.7, -291.6],
        [1708.5, -286.4],
        [1713.8, -280.6],
        [1723.1, -267.9],
        [1732.6, -254.3],
        [1735.5, -250.7],
        [1741.7, -244.1],
        [1748.1, -238.3],
        [1755.2, -233.2],
        [1759.2, -230.9],
        [1766.2, -227.5],
      ],
      height: 2.9,
      apron: 4,
      shore: true,
    },
    {
      path: [
        [1766.2, -227.5],
        [1813.2, -204.4],
        [1856.0, -182.8],
      ],
      height: 3.25,
      apron: 4,
      shore: true,
    },
    {
      path: [
        [1856.0, -182.8],
        [1866.2, -177.5],
        [1872.3, -173.5],
        [1874.7, -171.5],
        [1876.9, -169.3],
        [1881.4, -163.8],
        [1893.5, -147.0],
      ],
      height: 3.6,
      apron: 4,
      shore: true,
    },
  ],
  // The new wall round the point, on the rocks.
  jerningham: [
    {
      path: JERNINGHAM,
      height: 2.4,
      apron: 3,
      bank: true,
      shore: true,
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
