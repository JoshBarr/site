import type { Vec } from "../../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../../src/components/scene/port/wharfPlan";
import { Shore } from "../../monuments/shore";
import type { Monument } from "../../monuments/types";

// Two slides too long and too bent for the shared one: the tube that goes down
// the bank from the street to the Crescent Play Area, and the shorter tube at
// Roseneath School. And the deck round Balaena Bay's toilets, which stands out
// over the water from the footpath.
//
// Where they go is off the council's aerial photo of 2025 and the ground under
// them is the scene's own. How far off the ground they are is a guess, and so
// is what's under the trees in the middle of the school's. The deck's top is the
// footpath's height, and its posts are guessed.

/** A place the tube goes through, and the ground there, m over the sea. */
type Place = readonly [e: number, n: number, ground: number];

const SIDES = 10;

/** A tube through these places, this thick, with its middle `up` off them. */
function tube(s: Shore, path: readonly Place[], r: number, up: number) {
  const middles = path.map(([e, n, h]) => s.at([e, n], h, up));

  const ring = (i: number, radius: number, inward = 0): Vec[] => {
    const [a, b] = [
      middles[Math.max(i - 1, 0)],
      middles[Math.min(i + 1, middles.length - 1)],
    ];

    const way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const flat = Math.hypot(way[0], way[2]);
    const long = Math.hypot(flat, way[1]);
    // Across it on the level, and up square to both.
    const side = [way[2] / flat, -way[0] / flat];
    const rise = flat / long;
    const lean = way[1] / long / flat;
    const [x, y, z] = middles[i];

    return Array.from({ length: SIDES }, (_, k) => {
      const turn = (k / SIDES) * Math.PI * 2;
      const [c, d] = [Math.cos(turn) * radius, Math.sin(turn) * radius];

      return [
        x + side[0] * c - way[0] * lean * d + (way[0] / long) * inward,
        y + rise * d + (way[1] / long) * inward,
        z + side[1] * c - way[2] * lean * d + (way[2] / long) * inward,
      ];
    });
  };

  s.use(0x707070);
  s.b.loft(
    middles.map((_, i) => ring(i, r)),
    { caps: false }
  );

  // Its two mouths: a pale lip, and dark inside.
  for (const [i, out] of [
    [0, -1],
    [middles.length - 1, 1],
  ]) {
    s.use(0x8c8c8c);
    s.b.loft([ring(i, r + 0.04, out * -0.12), ring(i, r + 0.04, out * 0.02)]);
    s.use(0x262626);
    s.b.loft([ring(i, r - 0.05, 0), ring(i, r - 0.05, out * 0.03)]);
  }

  // What holds it up, every other place.
  s.use(0x3c3c3c);

  for (const [e, n, h] of path.slice(1, -1).filter((_, i) => i % 2 === 0))
    s.post([e, n], h - 0.3, up + 0.1, 0.09);
}

const CRESCENT: Place[] = [
  [1745.3, -411.4, 59.5],
  [1745.9, -413, 60.45],
  [1746.6, -414, 61.25],
  [1747.5, -414.7, 61.95],
  [1748.6, -414.95, 62.6],
  [1749.5, -415.1, 63.1],
  [1750.2, -415.6, 63.65],
  [1750.6, -416.4, 64.2],
  [1750.8, -417.5, 64.8],
  [1751.2, -418.6, 65.4],
  [1752.1, -419.5, 66],
];

const CRESCENT_FOOT: Plan[] = [
  [1745.35, -411.5],
  [1744.9, -410],
  [1744.55, -408.9],
];

const crescentSlide: Monument = {
  id: "roseneathCrescentSlide",
  name: "the long slide at the Crescent Play Area",
  site: Shore.site([1748, -414]),
  create() {
    const s = new Shore([1748, -414]);
    tube(s, CRESCENT, 0.42, 0.55);

    // The white tray it runs out into.
    const level = (i: number) => [59.55, 59.05, 58.92][i];
    const under = [level, level] as const;
    s.use(0xb0b0b0).bar(CRESCENT_FOOT, [-0.4, 0.4], under, [0.05, 0.2]);

    for (const side of [-0.4, 0.32])
      s.bar(CRESCENT_FOOT, [side, side + 0.08], under, [0.05, 0.42]);

    return s.build();
  },
};

const SCHOOL: Place[] = [
  [2011.1, -178.1, 33.8],
  [2012.1, -178.9, 33.4],
  [2013, -180, 32.95],
  [2014, -181.2, 32.55],
  [2014.8, -182.3, 32.35],
  [2015.3, -183.6, 32.25],
  [2015.8, -185, 32.18],
];

const schoolSlide: Monument = {
  id: "roseneathSchoolSlide",
  name: "the tube slide at Roseneath School",
  site: Shore.site([2013.5, -181.5]),
  create() {
    const s = new Shore([2013.5, -181.5]);
    tube(s, SCHOOL, 0.4, 0.5);

    return s.build();
  },
};

const DECK_TOP = 2.48;

/** From the footpath's back, round the toilets and out over the water. */
const DECK: Plan[] = [
  [1938.3, -754.2],
  [1939.9, -748.6],
  [1942.6, -746.6],
  [1950, -748.9],
  [1949.5, -751.5],
  [1943.4, -749.8],
  [1942.1, -755.6],
];

const balaenaDeck: Monument = {
  id: "roseneathBalaenaDeck",
  name: "the deck round Balaena Bay's toilets",
  site: Shore.site([1945, -750]),
  create() {
    const s = new Shore([1945, -750]);

    s.deck(DECK, DECK_TOP, { foot: DECK_TOP - 0.3, side: 0x525252 }, 0x6a6a6a);
    s.use(0x3e3e3e).soffit(DECK, DECK_TOP, 0.3);
    s.use(0x4a4a4a);

    for (const p of [
      [1943.4, -747.2],
      [1946.6, -748.2],
      [1949.6, -749.1],
      [1943.7, -749.6],
      [1946.6, -750.4],
      [1949.3, -751.2],
      [1942, -755.2],
    ] satisfies Plan[])
      s.post(p, -1, 3.3, 0.22);

    // Down to the beach off its end.
    s.steps(
      [
        [1953.2, -751.9],
        [1953.4, -750.9],
      ],
      [
        [1949.6, -751],
        [1949.8, -750],
      ],
      [-0.5, DECK_TOP - 0.15],
      14,
      { foot: -0.9 },
      0x646464
    );

    s.use(0x5a5a5a);
    s.railing([DECK[2], DECK[3], [1949.8, -749.9]], DECK_TOP, { gap: 1.8 });
    s.railing([DECK[6], DECK[0]], DECK_TOP, { gap: 1.8 });

    return s.build();
  },
};

export const roseneathModels: Monument[] = [
  crescentSlide,
  schoolSlide,
  balaenaDeck,
];
