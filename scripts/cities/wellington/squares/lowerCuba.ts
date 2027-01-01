import type { Vec } from "../../../../src/components/scene/models/builder";
import type { Plan } from "../../../../src/components/scene/port/wharfPlan";
import { MALL_BEARING } from "../bucket";
import { chance, Shore } from "../monuments/shore";
import type { Monument } from "../monuments/types";
import {
  bench,
  bikeStands,
  bin,
  bush,
  drawn,
  type Ground,
  hatLamp,
  kerb,
  stoneBed,
  tuft,
} from "./cubaParts";
import GROUND from "./cubaGround.json";

// Lower Cuba Street, from Wakefield Street to Dixon Street: the hedged beds and
// seats at each end of its one block with cars, the concrete slabs halfway
// along, The Philanthropist's Stone, and the brick block without cars, where
// the big steel umbrella is. The brick is painted.
//
// Where they are is off the council's aerial photo of 2025, and the hedges' and
// the trees' heights its lidar's. But the drawn lane is a little wider than the
// real one, so the beds and the slabs are as much as 2.6 m further back. The
// stone is from Wikimedia Commons' photos of it, and over 6 m tall by the
// Wellington Sculpture Trust's account; the umbrella's 4 m high and 3.5 m
// across (publicart.nz), and its handle's in the ground. Each of its panels is
// the grey of its own colour. Guessed: which beds have which plants, and the
// ways the seats face.

const WAKEFIELD = drawn(GROUND.lowerCubaNorth);

const MANNERS = drawn(GROUND.lowerCubaSouth);

/** Up Cuba Street, towards the harbour. */
const ALONG: Plan = [
  Math.sin((MALL_BEARING * Math.PI) / 180),
  Math.cos((MALL_BEARING * Math.PI) / 180),
];

const from = ([e, n]: Plan, along: number, across: number): Plan => [
  e + ALONG[0] * along + ALONG[1] * across,
  n + ALONG[1] * along - ALONG[0] * across,
];

const box = (p: Plan, long: number, wide: number): Plan[] => [
  from(p, long / 2, -wide / 2),
  from(p, long / 2, wide / 2),
  from(p, -long / 2, wide / 2),
  from(p, -long / 2, -wide / 2),
];

/** A bed with a kerb round it, full of hedge, and a seat on one side of it. */
function hedge(
  s: Shore,
  p: Plan,
  ground: Ground,
  side: -1 | 1,
  any: () => number,
  long = 4
) {
  const wide = 2.1;
  const ring = box(p, long, wide);
  s.use(0x707070);
  kerb(s, [...ring, ring[0]], ground, { wide: [-0.08, 0.08], tall: 0.1 });
  s.deck(ring, ground, { up: 0.07 }, 0x3c3c3c);

  for (let along = 0.55; along < long; along += 0.82)
    for (const across of [-0.52, 0.5]) {
      const q = from(
        p,
        along - long / 2 + (any() - 0.5) * 0.2,
        across + (any() - 0.5) * 0.2
      );

      bush(
        s,
        q,
        ground(q),
        { wide: 1.15, tall: 1.05 + 0.3 * any(), tone: 0x484848 },
        any
      );
    }

  for (const along of [-long / 2 + 0.25, long / 2 - 0.25])
    for (const across of [-0.7, 0, 0.7])
      tuft(
        s,
        from(p, along, across),
        ground(from(p, along, across)),
        { tall: 0.6, leaves: 9, tone: 0x565656 },
        any
      );

  const seat = from(p, 0, side * (wide / 2 + 0.55));
  const ends: [Plan, Plan] = [from(seat, -0.95, 0), from(seat, 0.95, 0)];
  bench(s, side < 0 ? ends : [ends[1], ends[0]], ground, {
    back: true,
    tone: 0x6c6c6c,
    feet: 0x505050,
    wide: 0.55,
  });
}

/** Low concrete slabs to sit on. */
function slab(s: Shore, p: Plan, ground: Ground, turn: number, long = 2.1) {
  const [x, y] = [Math.sin(turn), Math.cos(turn)];

  const ring = (k: number): Plan[] =>
    [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([a, b]): Plan => {
      const [u, v] = [(a * (long - k)) / 2, (b * (1.5 - k)) / 2];

      return [p[0] + x * u + y * v, p[1] + y * u - x * v];
    });

  const h = ground(p);
  s.use(0x5a5a5a);
  s.b.loft(
    [0.3, 0.3].map((k, i) => ring(k).map((q) => s.at(q, h, i * 0.5 - 0.25)))
  );
  s.use(0x949494);
  s.b.loft([0.24, 0.47].map((up) => ring(0).map((q) => s.at(q, h, up))));
}

/** The Philanthropist's Stone: a nugget on a column, and lamps that fan out. */
function stone(s: Shore, p: Plan, ground: Ground) {
  const { b } = s;
  const h = ground(p);

  const square = (half: number, up: number): Vec[] =>
    [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ].map(([a, c]) => s.at(from(p, a * half, c * half), h, up));

  const round = (r: number, up: number): Vec[] =>
    Array.from({ length: 12 }, (_, i) =>
      s.at(
        [
          p[0] + Math.cos((i * Math.PI) / 6) * r,
          p[1] + Math.sin((i * Math.PI) / 6) * r,
        ],
        h,
        up
      )
    );

  s.use(0x5e5e5e);
  b.loft([square(0.78, -0.2), square(0.78, 0.36)]);
  s.use(0x8c8c8c);
  b.loft([square(0.82, 0.36), square(0.8, 0.44)]);
  s.use(0x666666);
  b.loft([
    square(0.44, 0.44),
    square(0.44, 0.58),
    square(0.37, 0.66),
    square(0.34, 1.56),
    square(0.43, 1.64),
    square(0.43, 1.72),
  ]);
  b.loft([
    round(0.35, 1.72),
    round(0.35, 1.8),
    round(0.29, 1.85),
    round(0.33, 1.92),
    round(0.27, 2),
    round(0.25, 2.9),
    round(0.21, 4.05),
  ]);
  s.use(0xa8a8a8);
  b.loft([
    round(0.24, 4.05),
    round(0.21, 4.12),
    round(0.26, 4.35),
    round(0.38, 4.56),
    round(0.34, 4.62),
  ]);
  const any = chance(51);

  const lump = (r: number, up: number): Vec[] =>
    Array.from({ length: 9 }, (_, i) => {
      const own = r * (0.75 + 0.5 * any());

      return s.at(
        [
          p[0] + Math.cos((i / 9) * 6.283) * own,
          p[1] + Math.sin((i / 9) * 6.283) * own,
        ],
        h,
        up + (any() - 0.5) * 0.08
      );
    });

  s.use(0x9e9e9e);
  b.loft([
    lump(0.26, 4.58),
    lump(0.44, 4.72),
    lump(0.38, 4.95),
    lump(0.2, 5.2),
  ]);
  b.sides = 6;

  for (const [angle, rise, long] of [
    [0, 1.45, 1.15],
    [0.4, 0.75, 1.3],
    [1.9, 1.05, 1.25],
    [2.7, 0.55, 1.3],
    [3.6, 0.95, 1.1],
    [4.6, 0.7, 1.2],
    [5.5, -0.5, 1],
  ]) {
    const end = (d: number) =>
      s.at(
        [
          p[0] + Math.cos(angle) * Math.cos(rise) * d,
          p[1] + Math.sin(angle) * Math.cos(rise) * d,
        ],
        h,
        4.85 + Math.sin(rise) * d
      );

    s.use(0x8a8a8a);
    b.cylinder(end(0.2), end(long), 0.05);
    s.use(0xb0b0b0, 0xffffff);
    b.cylinder(end(long), end(long + 0.14), 0.05);
  }

  b.sides = 8;
}

const NORTH: Plan = [-173, -504];

const north: Monument = {
  id: "lowerCubaNorth",
  name: "Cuba Street at Wakefield Street",
  site: Shore.site(NORTH),
  clear: 8,
  create() {
    const s = new Shore(NORTH);
    const any = chance(61);

    for (const p of [
      [-167.9, -483.3],
      [-169.9, -487.9],
    ] satisfies Plan[])
      hedge(s, p, WAKEFIELD, -1, any);

    for (const p of [
      [-159.5, -485.2],
      [-161.5, -489.9],
      [-163.9, -495],
    ] satisfies Plan[])
      hedge(s, p, WAKEFIELD, 1, any);

    hedge(s, [-171.9, -492.2], WAKEFIELD, -1, any, 3);
    stone(s, [-175.8, -495], WAKEFIELD);
    bin(s, [-168.8, -479.4], WAKEFIELD, ALONG);
    bin(s, [-157.2, -483.4], WAKEFIELD, ALONG);

    for (const [e, n, turn] of [
      [-180.2, -528.2, 0.41],
      [-181.3, -531.2, 0.41],
      [-179.9, -535.1, 0.41],
      [-182.5, -537.5, -0.5],
    ])
      slab(s, [e + 2.6, n], WAKEFIELD, turn);

    for (const [e, n, turn] of [
      [-190.4, -532.9, -1.16],
      [-191.9, -535.7, 0.41],
      [-192.8, -538, -1.16],
    ])
      slab(s, [e - 0.8, n], WAKEFIELD, turn);

    return s.build();
  },
};

const SOUTH: Plan = [-208, -590];

const south: Monument = {
  id: "lowerCubaSouth",
  name: "Cuba Street at Manners Street",
  site: Shore.site(SOUTH),
  clear: 6,
  create() {
    const s = new Shore(SOUTH);
    const any = chance(71);

    for (const p of [
      [-211, -581],
      [-213, -585.9],
      [-215, -590.8],
    ] satisfies Plan[])
      hedge(s, p, MANNERS, -1, any);

    for (const p of [
      [-202.5, -582.9],
      [-204.3, -587.3],
      [-206.6, -592.4],
    ] satisfies Plan[])
      hedge(s, p, MANNERS, 1, any);

    bin(s, [-217.9, -592.4], MANNERS, ALONG);
    bin(s, [-205.6, -595.6], MANNERS, ALONG);
    bikeStands(
      s,
      [
        [-207.5, -597],
        [-209.2, -601],
      ],
      MANNERS,
      4
    );

    return s.build();
  },
};

/** The umbrella's panels, round from the south: the greys of its colours. */
const PANELS = [
  0xc4c4c4, 0x909090, 0x787878, 0x5c5c5c, 0x4c4c4c, 0x828282, 0x6a6a6a,
  0xa4a4a4,
];

function umbrella(s: Shore, p: Plan, h: number) {
  const { b } = s;

  const rib = (i: number, r: number, up: number) =>
    s.at(
      [
        p[0] + Math.cos((i * Math.PI) / 4 - 1.57) * r,
        p[1] + Math.sin((i * Math.PI) / 4 - 1.57) * r,
      ],
      h,
      up
    );

  const arc = [
    [0, 3.74],
    [0.62, 3.66],
    [1.2, 3.4],
    [1.74, 2.88],
  ];

  PANELS.forEach((tone, i) => {
    for (let k = 1; k < arc.length; k++) {
      const [[a, high], [c, low]] = [arc[k - 1], arc[k]];
      // Each panel's edge is drawn up between its ribs.
      const mid = k === arc.length - 1;
      const under = s.at(p, h, 1);
      s.use(tone);

      if (mid) {
        const edge = rib(i + 0.5, c * 0.9, low + 0.1);
        b.triangle(under, rib(i, a, high), rib(i, c, low), edge);
        b.triangle(under, rib(i, a, high), rib(i + 1, a, high), edge);
        b.triangle(under, rib(i + 1, a, high), rib(i + 1, c, low), edge);
      } else
        b.quad(
          under,
          rib(i, a, high),
          rib(i, c, low),
          rib(i + 1, c, low),
          rib(i + 1, a, high)
        );

      s.use(0x2e2e2e).beam(
        rib(i, a, high - 0.02),
        rib(i, c, low - 0.02),
        0.035
      );
    }

    s.use(0x2e2e2e).beam(rib(i, 0.08, 2.75), rib(i, 1.05, 3.43), 0.035);
  });

  b.sides = 10;
  s.use(0x2e2e2e);
  b.cylinder(s.at(p, h, -0.2), s.at(p, h, 0.42), 0.1);
  b.cylinder(s.at(p, h, 0.4), s.at(p, h, 3.74), 0.075);
  b.cylinder(s.at(p, h, 3.74), s.at(p, h, 4), 0.025);
  b.sides = 8;
}

const BLOCK: Plan = [-233, -640];

const block: Monument = {
  id: "lowerCubaBlock",
  name: "Cuba Street's umbrella and its block",
  site: Shore.site(BLOCK),
  create() {
    const s = new Shore(BLOCK);
    umbrella(s, [-245, -660.6], MANNERS([-245, -660.6]));

    stoneBed(s, box([-235.5, -637.4], 6.4, 2.6), MANNERS, {
      seed: 81,
      plants: 0.7,
      tall: 0.4,
    });
    stoneBed(s, box([-225.8, -638.7], 5.4, 1.5), MANNERS, {
      seed: 83,
      plants: 1.1,
      bushes: 0.7,
      tall: 0.35,
    });
    stoneBed(s, box([-236.1, -648], 2.6, 2.6), MANNERS, {
      seed: 85,
      plants: 0.5,
      tall: 0.4,
    });
    stoneBed(s, box([-231.9, -652.6], 4.6, 1.7), MANNERS, {
      seed: 87,
      plants: 1,
      bushes: 0.4,
      tall: 0.3,
    });
    stoneBed(s, box([-242.6, -654.8], 5.6, 2.2), MANNERS, {
      seed: 89,
      plants: 0.7,
      tall: 0.4,
    });

    // A block of pebbled concrete in the bed, with a plaque on it.
    const plaque: Plan = [-231.3, -650.4];
    s.use(0x707070).post(plaque, MANNERS(plaque), 0.85, 0.7, ALONG);
    s.use(0x585858).post(
      from(plaque, 0, -0.06),
      MANNERS(plaque) + 0.38,
      0.32,
      0.62,
      ALONG
    );

    for (const [e, n, side] of [
      [-233.2, -634.6, 1],
      [-233.9, -638.4, 1],
      [-233.9, -648.4, 1],
      [-240.8, -654.6, 1],
    ]) {
      const ends: [Plan, Plan] = [
        from([e, n], -0.95, 0),
        from([e, n], 0.95, 0),
      ];

      bench(s, side < 0 ? ends : [ends[1], ends[0]], MANNERS, {
        back: true,
        tone: 0x9c9c9c,
        feet: 0x4a4a4a,
      });
    }

    hatLamp(s, [-233.6, -656.8], MANNERS([-233.6, -656.8]));
    bin(s, [-229.9, -647.2], MANNERS, ALONG);
    bin(s, [-223.6, -628.2], MANNERS, ALONG);
    bikeStands(
      s,
      [
        [-237.7, -636.6],
        [-239.7, -641.2],
      ],
      MANNERS,
      4
    );

    return s.build();
  },
};

export const lowerCuba: Monument[] = [north, south, block];
