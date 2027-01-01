import { readFileSync } from "node:fs";
import type { BufferGeometry } from "three/webgpu";
import type { Point } from "../../../src/components/scene/assets/modelPack";
import type { Detail } from "../../../src/components/scene/details/types";
import type {
  ModelBuilder,
  Vec,
} from "../../../src/components/scene/models/builder";
import type { TileIndex } from "../../../src/components/scene/terrain/manifest";
import { BEAM } from "../../../src/components/scene/vessels/mooring";
import { Standing } from "./street";
import { DrawnGround } from "./suburbs/ground";

// The boats ashore: the yards at Evans Bay, and the dinghies pulled up at the
// other bays. Where each is, which way it points, how long it is and how pale
// were read off the council's aerial photo of 2025, and so was which sort it is.
// The rest is generic, as the boats afloat are (Moored.tsx): how deep a keel is,
// which of the smaller yachts have their masts up, and what they stand on.

/**
 * `keel` has its mast up and `bare` hasn't, both on cradles. A `launch` is on
 * blocks. Those on trailers are a `sailer`, which has a mast, a `cuddy`, which is
 * a motorboat with a small cabin, an `open` boat and one under its `cover`. A
 * `dinghy` and an `upturned` one are on the ground, and a `shell` on trestles.
 */
export type Sort =
  | "keel"
  | "bare"
  | "launch"
  | "sailer"
  | "cuddy"
  | "open"
  | "cover"
  | "dinghy"
  | "upturned"
  | "shell";

/** Its bow and its stern, m east and north of the middle, and how pale it is. */
type Ashore = [
  sort: Sort,
  e0: number,
  n0: number,
  e1: number,
  n1: number,
  tone: number,
];

export const ASHORE: { place: string; boats: Ashore[] }[] = JSON.parse(
  readFileSync("scripts/cities/wellington/hardstand.json", "utf8")
);

/** Metres a side. */
const BLOCK = 128;

/** How many metres a pixel they're drawn up to, and the plainer ones from. */
const LIMIT = 0.9;
const PLAINER = 0.09;

/** Over the ground that's been laid, m. */
const ON = 0.05;

const ANTIFOUL = 0x3a3a3a;
const DARK = 0x2a2a2a;
const GLASS = 0x202020;
const STEEL = 0x8a8a8a;
const TYRE = 0x232323;
const SPAR = 0xd0d0d0;
const INSIDE = 0x6e6e6e;

const grey = (tone: number) => {
  const v = Math.round(Math.min(Math.max(tone, 30), 245));

  return (v << 16) | (v << 8) | v;
};

interface Hull {
  long: number;
  beam: number;
  /** From the waterline up to the deck, and down to the keel, m. */
  side: number;
  deep: number;
  /** How high the waterline stands, m. */
  up: number;
  /** The stern's width, of the beam. */
  transom: number;
  tone: number;
  deck: number;
  /** How far down inside it is, m, if it hasn't a deck. */
  well?: number;
}

/** Where its sections are, 0 at the bow, and how wide it is at each. */
const SECTIONS = [
  [0, 0.02],
  [0.08, 0.36],
  [0.2, 0.7],
  [0.38, 0.97],
  [0.62, 1],
  [0.85, 0.9],
  [1, 0.78],
] as const;

const PLAIN_SECTIONS = [SECTIONS[0], SECTIONS[2], SECTIONS[4], SECTIONS[6]];

/** A hull at the origin, its bow to the north. */
function hull(b: ModelBuilder, h: Hull, plain = false) {
  const half = h.beam / 2;

  const rows = (plain ? PLAIN_SECTIONS : SECTIONS).map(([t, wide], i, all) => {
    const narrowed = i === all.length - 1 ? h.transom : wide;
    const sheer = h.side * (1 + 0.28 * (1 - t) ** 3);
    const z = (t - 0.5) * h.long;
    // The stem leans back to where it meets the water.
    const foot = i ? z : z + Math.min(h.side * 0.6, h.long * 0.06);
    const deep = h.deep * Math.min(1, 0.25 + t * 2.2);

    return {
      deck: [half * narrowed, h.up + sheer, z],
      water: [half * narrowed * 0.9, h.up, foot],
      keel: [h.up - deep, foot + (i ? 0 : h.deep * 0.4)],
    } as const;
  });

  const flip = ([x, y, z]: readonly [number, number, number]): Vec => [
    -x,
    y,
    z,
  ];

  for (let i = 1; i < rows.length; i++) {
    const [p, q] = [rows[i - 1], rows[i]];
    const inside: Vec = [0, h.up + 0.02, (p.water[2] + q.water[2]) / 2];

    for (const side of [
      (v: readonly [number, number, number]): Vec => [...v],
      flip,
    ]) {
      b.use(h.tone).quad(
        inside,
        side(p.water),
        side(p.deck),
        side(q.deck),
        side(q.water)
      );
      b.use(ANTIFOUL).quad(
        inside,
        side(p.water),
        [0, ...p.keel],
        [0, ...q.keel],
        side(q.water)
      );
    }

    if (h.well) continue;
    b.use(h.deck).quad(
      [0, h.up - 1, inside[2]],
      [...p.deck],
      flip(p.deck),
      flip(q.deck),
      [...q.deck]
    );
  }

  const last = rows.at(-1)!;
  b.use(h.tone).polygon(
    [0, h.up, 0],
    [
      [...last.deck],
      [...last.water],
      [0, ...last.keel],
      flip(last.water),
      flip(last.deck),
    ]
  );

  if (!h.well) return;

  // Its floor, and the inside of its sides down to it.
  const floor = (v: readonly [number, number, number]): Vec => [
    v[0] * 0.84,
    h.up + h.side - h.well!,
    v[2] * 0.95,
  ];

  for (let i = 1; i < rows.length; i++) {
    const [p, q] = [rows[i - 1], rows[i]];
    const above: Vec = [0, h.up + h.side * 9, (p.deck[2] + q.deck[2]) / 2];

    const under: Vec = [above[0], -9, above[2]];
    b.use(INSIDE).quad(
      under,
      floor(p.deck),
      flip(floor(p.deck)),
      flip(floor(q.deck)),
      floor(q.deck)
    );

    for (const side of [1, -1]) {
      const to = (v: Vec): Vec => [v[0] * side, v[1], v[2]];
      b.use(h.deck).quad(
        [side * h.beam * 4, above[1], above[2]],
        to([...p.deck]),
        to(floor(p.deck)),
        to(floor(q.deck)),
        to([...q.deck])
      );
    }
  }
}

/** A cabin on deck: its front, its back, how high and how wide, m. */
function cabin(
  b: ModelBuilder,
  [front, back]: [number, number],
  floor: number,
  high: number,
  wide: number,
  tone: number,
  rake: number
) {
  const ring = (y: number, half: number, from: number): Vec[] => [
    [-half, y, from],
    [half, y, from],
    [half, y, back],
    [-half, y, back],
  ];

  const half = wide / 2;
  b.use(tone).loft([
    ring(floor, half, front),
    ring(floor + high, half * 0.88, front + rake),
  ]);

  if (high < 0.35) return;

  // A strip of glass along each side and across the front.
  const at = (t: number, side: number, z: number): Vec => [
    side * (half * (1 - 0.12 * t) + 0.015),
    floor + high * t,
    z,
  ];

  b.use(GLASS);

  for (const side of [-1, 1]) {
    const [from, to] = [front + rake + 0.2, back - 0.25];
    b.quad(
      [0, floor, (front + back) / 2],
      at(0.45, side, from),
      at(0.45, side, to),
      at(0.82, side, to),
      at(0.82, side, from)
    );
  }

  const across = (t: number, x: number): Vec => [
    x * half * 0.78,
    floor + high * t,
    front + rake * t - 0.02,
  ];

  b.quad(
    [0, floor, back],
    across(0.4, -1),
    across(0.4, 1),
    across(0.85, 1),
    across(0.85, -1)
  );
}

function rig(b: ModelBuilder, h: Hull, deck: number, plain: boolean) {
  const foot: Vec = [0, deck, -h.long * 0.12];
  const top: Vec = [0, deck + h.long * 1.15, foot[2]];
  b.sides = plain ? 3 : 5;
  b.use(SPAR).cylinder(foot, top, Math.max(0.045, h.long * 0.006));

  if (plain) return;
  const boom = deck + 0.9;
  b.cylinder([0, boom, foot[2]], [0, boom, h.long * 0.27], 0.045);
  b.use(DARK).cylinder(
    [0, boom + 0.12, foot[2] + 0.1],
    [0, boom + 0.1, h.long * 0.25],
    0.09
  );
  b.sides = 3;
  b.use(STEEL);

  for (const z of [-h.long * 0.48, h.long * 0.47])
    b.cylinder(top, [0, deck, z], 0.012);

  for (const x of [-1, 1])
    b.cylinder(top, [x * h.beam * 0.46, deck, foot[2] + 0.1], 0.012);
}

/** What a boat with a keel stands in: two beams, and props up to its sides. */
function cradle(b: ModelBuilder, h: Hull, long: number) {
  b.use(STEEL);
  const half = h.beam * 0.42;

  for (const z of [-long * 0.17, long * 0.17]) {
    b.box([-half - 0.2, 0.02, z - 0.06], [half + 0.2, 0.14, z + 0.06]);
    b.sides = 4;

    for (const x of [-1, 1])
      b.cylinder(
        [x * (half + 0.15), 0.08, z],
        [x * half * 0.98, h.up + h.side * 0.15, z],
        0.045
      );
  }

  for (const x of [-1, 1])
    b.box(
      [x * half * 0.5 - 0.05, 0.02, -long * 0.17],
      [x * half * 0.5 + 0.05, 0.12, long * 0.17]
    );
}

function trailer(b: ModelBuilder, h: Hull) {
  const [front, back] = [-h.long * 0.5, h.long * 0.42];
  const half = Math.min(h.beam * 0.36, 0.85);
  const y = h.up - h.deep - 0.02;
  b.use(STEEL);

  for (const x of [-half, half])
    b.box([x - 0.04, y - 0.1, front + 0.9], [x + 0.04, y, back]);

  for (const z of [front + 0.95, h.long * 0.12, back - 0.05])
    b.box([-half, y - 0.09, z - 0.035], [half, y - 0.01, z + 0.035]);
  b.sides = 4;
  // Its drawbar, and the jockey wheel it's stood on.
  const hitch: Vec = [0, y - 0.1, front - 0.55];

  for (const x of [-half, half])
    b.cylinder([x, y - 0.05, front + 0.95], hitch, 0.045);
  b.cylinder([0, 0.04, hitch[2] + 0.2], [0, y + 0.25, hitch[2] + 0.2], 0.03);
  b.cylinder(
    [0, y - 0.05, front + 0.5],
    [0, h.up + h.side * 0.5, front + 0.1],
    0.04
  );
  b.use(TYRE);
  b.sides = 8;

  for (const x of [-1, 1])
    b.cylinder(
      [x * (half + 0.12), 0.3, h.long * 0.16],
      [x * (half + 0.3), 0.3, h.long * 0.16],
      0.3
    );
}

function outboard(b: ModelBuilder, h: Hull) {
  const z = h.long / 2;
  const top = h.up + h.side;
  b.use(DARK).box([-0.17, top - 0.1, z + 0.02], [0.17, top + 0.42, z + 0.5]);
  b.box([-0.06, h.up - 0.1, z + 0.12], [0.06, top - 0.1, z + 0.32]);
}

/** Keels clear the ground by their blocks, m, and a trailer's bed by its wheels. */
const BLOCKS = 0.16;
const BED = 0.5;

/** One of each sort, its bow to the north, on the ground at the origin. */
export function boatAshore(
  b: ModelBuilder,
  sort: Sort,
  long: number,
  tone: number,
  plain = false
) {
  const paint = grey(tone);
  const deck = grey(tone * 0.9);
  const house = grey(tone * 0.97);

  if (sort === "keel" || sort === "bare") {
    const beam = long * 0.32;
    const [fin, deep] = [long * 0.1, long * 0.05];
    const up = BLOCKS + fin + deep;

    const h = {
      long,
      beam,
      side: Math.max(0.75, long * 0.095),
      deep,
      up,
      transom: 0.66,
      tone: paint,
      deck,
    };

    hull(b, h, plain);
    const top = up + h.side;
    cabin(
      b,
      [-long * 0.17, long * 0.16],
      top - 0.02,
      0.42,
      beam * 0.56,
      house,
      0.5
    );

    b.use(ANTIFOUL).loft(
      [
        [BLOCKS, 0.11],
        [BLOCKS + fin + deep * 0.3, 0.15],
      ].map(([y, chord]): Vec[] =>
        [-1, 1].flatMap((end): Vec[] => [
          [0.09 * end, y, long * (0.03 - chord * end)],
          [-0.09 * end, y, long * (0.03 - chord * end)],
        ])
      )
    );

    if (sort === "keel") rig(b, h, top, plain);

    if (plain) return;
    b.use(ANTIFOUL).box(
      [-0.04, up - deep - fin * 0.6, long * 0.38],
      [0.04, up, long * 0.44]
    );
    // Its cockpit.
    b.use(INSIDE).box(
      [-beam * 0.2, top - 0.02, long * 0.2],
      [beam * 0.2, top + 0.03, long * 0.42]
    );
    cradle(b, h, long);

    return;
  }

  if (sort === "launch") {
    const beam = Math.min(long * BEAM, 3.6);
    const deep = long * 0.06;
    const up = BLOCKS + 0.25 + deep;

    const h = {
      long,
      beam,
      side: Math.max(0.8, long * 0.1),
      deep,
      up,
      transom: 0.85,
      tone: paint,
      deck,
    };

    hull(b, h, plain);
    const top = up + h.side;
    cabin(
      b,
      [-long * 0.22, long * 0.2],
      top - 0.02,
      Math.max(1, long * 0.12),
      beam * 0.72,
      house,
      0.6
    );

    if (plain) return;
    b.use(ANTIFOUL).box(
      [-0.07, BLOCKS, -long * 0.25],
      [0.07, up - deep * 0.5, long * 0.44]
    );
    b.use(INSIDE).box(
      [-beam * 0.34, top - 0.02, long * 0.24],
      [beam * 0.34, top + 0.03, long * 0.45]
    );
    cradle(b, h, long);

    return;
  }

  if (sort === "shell") {
    const h = {
      long,
      beam: long > 9 ? 0.6 : 0.72,
      side: 0.2,
      deep: 0.12,
      up: 0.62,
      transom: 0.08,
      tone: paint,
      deck: paint,
    };

    hull(b, h, plain);

    if (plain) return;
    b.use(STEEL);

    for (const z of [-long * 0.25, long * 0.25]) {
      b.box([-0.45, 0.42, z - 0.04], [0.45, 0.5, z + 0.04]);

      for (const x of [-0.4, 0.4])
        b.box([x - 0.03, 0, z - 0.03], [x + 0.03, 0.42, z + 0.03]);
    }

    return;
  }

  if (sort === "upturned" || sort === "dinghy") {
    const beam = Math.min(long * 0.42, 1.7);
    const side = Math.max(0.32, beam * 0.27);

    const h = {
      long,
      beam,
      side,
      deep: side * 0.35,
      up: side * 0.42,
      transom: 0.8,
      tone: paint,
      deck,
    };

    if (sort === "dinghy") {
      hull(b, { ...h, well: side * 0.8 }, plain);

      if (plain) return;
      b.use(deck);

      for (const z of [-long * 0.16, long * 0.14])
        b.box(
          [-beam * 0.44, h.up + side * 0.62, z - 0.1],
          [beam * 0.44, h.up + side * 0.7, z + 0.1]
        );

      return;
    }

    // The other way up: on its gunwales, its bottom to the sky.
    const over = h.up + side;

    const ring = (
      [t, wide]: readonly [number, number],
      i: number,
      all: readonly unknown[]
    ): Vec[] => {
      const half = (beam / 2) * (i === all.length - 1 ? h.transom : wide);
      const z = (t - 0.5) * long;

      return [
        [-half, 0, z],
        [-half * 0.86, side * 0.8, z],
        [0, over, z],
        [half * 0.86, side * 0.8, z],
        [half, 0, z],
      ];
    };

    b.use(paint).loft((plain ? PLAIN_SECTIONS : SECTIONS).map(ring));

    return;
  }

  // The rest are on trailers.
  const beam = Math.min(long * 0.36, 2.45);
  const sailer = sort === "sailer";

  const h: Hull = {
    long,
    beam,
    side: Math.min(Math.max(0.6, long * 0.12), 0.95),
    deep: Math.min(0.35, long * 0.055),
    up: 0,
    transom: sailer ? 0.7 : 0.86,
    tone: sort === "cover" ? grey(Math.max(tone, 90)) : paint,
    deck: sort === "cover" ? paint : deck,
    ...(sort === "open" && { well: 0.5 }),
  };

  h.up = BED + h.deep;
  hull(b, h, plain);
  const top = h.up + h.side;

  if (sort === "cover") {
    // Drawn tight over a ridge down its middle.
    b.use(paint).loft(
      [
        [-0.49, 0.06, 0.3],
        [-0.2, 0.74, 0.26],
        [0.12, 1, 0.55],
        [0.5, 0.86, 0.3],
      ].map(([t, wide, high]): Vec[] => [
        [-beam * 0.51 * wide, top - 0.06, t * long],
        [0, top + high, t * long],
        [beam * 0.51 * wide, top - 0.06, t * long],
      ])
    );
  } else if (sailer) {
    cabin(
      b,
      [-long * 0.18, long * 0.14],
      top - 0.02,
      0.34,
      beam * 0.6,
      house,
      0.4
    );
    rig(b, h, top, plain);
  } else if (sort === "cuddy") {
    cabin(
      b,
      [-long * 0.2, long * 0.1],
      top - 0.02,
      0.85,
      beam * 0.74,
      house,
      0.75
    );
  }

  if (plain) return;

  if (sailer || sort === "cuddy")
    b.use(INSIDE).box(
      [-beam * (sailer ? 0.22 : 0.36), top - 0.02, long * 0.14],
      [beam * (sailer ? 0.22 : 0.36), top + 0.03, long * 0.42]
    );

  if (!sailer) outboard(b, h);
  trailer(b, h);
}

/** Where nothing grows for them: m east, m north and how far round. */
export const ashoreClearings = () =>
  ASHORE.flatMap(({ boats }) => boats).flatMap(([, e0, n0, e1, n1]) =>
    [0.2, 0.5, 0.8].map((t): [number, number, number] => [
      e0 + (e1 - e0) * t,
      n0 + (n1 - n0) * t,
      Math.max(1, Math.hypot(e1 - e0, n1 - n0) * 0.24),
    ])
  );

/** All of them, a mesh to a block of ground. */
export async function hardstandDetails(
  index: TileIndex,
  [x0, , z0]: Point
): Promise<[BufferGeometry, Detail, BufferGeometry][]> {
  const drawn = new DrawnGround(index);
  const blocks = new Map<string, [Standing, Standing]>();

  for (const [sort, e0, n0, e1, n1, tone] of ASHORE.flatMap(
    ({ boats }) => boats
  )) {
    const [e, n] = [(e0 + e1) / 2, (n0 + n1) / 2];
    const key = [Math.floor(e / BLOCK), Math.floor(n / BLOCK)].join("_");
    let own = blocks.get(key);

    if (!own) blocks.set(key, (own = [new Standing(), new Standing()]));
    const height = await drawn.over(x0 + e, z0 - n);

    // Level, on what's under each end of it.
    const stood = [0.3, 0.7].map((t) =>
      height(x0 + e0 + (e1 - e0) * t, z0 - n0 - (n1 - n0) * t)
    );

    const y = (stood[0] + stood[1]) / 2 + ON;
    const bearing = (Math.atan2(e0 - e1, n0 - n1) * 180) / Math.PI;
    const long = Math.hypot(e0 - e1, n0 - n1);

    for (const [i, b] of own.entries()) {
      b.stand([e, y, -n], bearing);
      boatAshore(b, sort, long, tone, i === 1);
    }
  }

  return Array.from(blocks, ([key, [fine, plain]]) => [
    fine.build(),
    {
      id: "ashore-" + key,
      name: "boats ashore",
      toggle: "moored",
      position: [x0, 0, z0],
      limit: LIMIT,
      fineBelow: PLAINER,
      finish: { type: "paint", roughness: 0.7, doubleSided: true },
    },
    plain.build(),
  ]);
}
