import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import {
  barges,
  boards,
  framed,
  type Gable,
  lancet,
  oblong,
  pitched,
  rim,
  ruled,
  slopeAt,
  strip,
} from "./chapelParts";
import { type Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// St Patrick's Catholic Church, Mākara: a tiny weatherboard church of 1873 by
// Thomas Tringham, white with dark green frames and a green iron roof.
//
// All of it is modelled, as it's so small. The front, the porch, both long
// sides and the vestry are off two photos on Heritage New Zealand's list; the
// far end, with the two windows over the altar and the vestry's pointed door,
// off the council's aerial photos of 2022, which gave the sizes too.
//
// Guessed: how the boards run at the far end, and what's on the vestry's side
// away from the road.

const BOARDS = 0xc0c0c0;
const JOINT = 0x8e8e8e;
const TRIM = 0xcccccc;
const GREEN = 0x4a4a4a;
const ROOF = 0x5a5a5a;
const RIB = 0x4c4c4c;
const PILES = 0x424242;
const DOOR = 0xc4c4c4;
const GROOVE = 0x909090;

/** `along` the church from its porch to the altar, and `over` to the north-east. */
const on = (along: number, over: number): Place => [
  along * 0.819 + over * 0.574,
  along * 0.574 - over * 0.819,
];

const LOW = -1.6;

/** Where the boards start, over the piles. */
const FOOT = 0.32;

/** The same gable seen from the other end. */
const turned = (gable: Gable): Gable => ({ ...gable, middle: -gable.middle });

interface Wall {
  e: Elevation;
  span: Span;
  high: number;
  holes: Opening[];
  /** Where it goes up into a gable. */
  gable?: Gable;
}

/** A boarded wall with its windows cut in it, on dark piles. */
function wall(
  b: ModelBuilder,
  glass: PaneBuilder,
  { e, span, high, holes, gable }: Wall
) {
  const [l, r] = span;

  b.use(PILES);
  strip(e, span, [LOW, FOOT], -0.06);
  b.use(BOARDS);
  e.skin(span, [FOOT, high], 0, holes, -0.14);

  if (gable)
    e.face(
      [
        [l, high, 0],
        [r, high, 0],
        [r, slopeAt(gable, r) - 0.06, 0],
        [gable.middle, gable.top - 0.06, 0],
        [l, slopeAt(gable, l) - 0.06, 0],
      ],
      [0, 0, 1]
    );

  const wide = 0.14;

  boards(
    e,
    [FOOT, gable ? gable.top - 0.4 : high],
    (y) => {
      if (!gable) return span;
      const half = (gable.top - 0.1 - y) / gable.pitch;

      return [
        Math.max(l, gable.middle - half),
        Math.min(r, gable.middle + half),
      ];
    },
    {
      paint: JOINT,
      skip: holes.map((hole) => ({
        u: [hole.u[0] - wide, hole.u[1] + wide],
        y: [hole.y[0] - wide, hole.y[1] + wide * 0.5],
      })),
    }
  );

  b.use(TRIM);

  // Its corner boards, and the board along its foot.
  for (const u of [l, r - 0.12])
    e.block(
      [u, u + 0.12],
      [FOOT, gable ? slopeAt(gable, u) - 0.1 : high],
      0.03
    );

  e.block([l, r], [FOOT - 0.05, FOOT + 0.14], 0.035, -0.06);

  for (const [i, hole] of holes.entries()) {
    framed(e, glass, hole, {
      paint: GREEN,
      wide,
      out: 0.05,
      v: -0.08,
      glow: 0x78 + ((i * 7) % 3) * 0x0c,
      leads: hole.pointed ? 0.24 : 0,
    });

    // The white frame of the sash, set back in the green.
    b.use(TRIM);
    rim(
      e,
      {
        ...hole,
        u: [hole.u[0] + 0.05, hole.u[1] - 0.05],
        y: [hole.y[0], hole.y[1] - 0.05],
      },
      0.05,
      -0.02,
      -0.12
    );
  }
}

const NAVE: Gable = {
  middle: -0.47,
  top: 7.98,
  pitch: 0.875,
  reach: 3.62,
  out: 0.24,
};

const CHANCEL: Gable = {
  middle: -0.47,
  top: 6.42,
  pitch: 0.79,
  reach: 1.96,
  out: 0.16,
};

const VESTRY: Gable = {
  middle: -4.62,
  top: 4.86,
  pitch: 1,
  reach: 1.42,
  out: 0.16,
};

const PORCH: Gable = {
  middle: -0.5,
  top: 4.46,
  pitch: 1.12,
  reach: 1.2,
  out: 0.18,
};

const IRON = { paint: ROOF, line: RIB, under: TRIM, ribs: 0.3, thick: 0.06 };
const BARGE = { wide: 0.24, paint: TRIM, edge: 0xb4b4b4 };

const tall = (u: number, sill: number) =>
  lancet(u, 0.62, [sill, sill + 2.3], 0.6);

function nave(b: ModelBuilder, glass: PaneBuilder) {
  const [west, east, left, right] = [-6, 3.6, -3.82, 2.88];
  const front = ruled(b, on(west, right), on(west, left));
  const back = ruled(b, on(east, left), on(east, right));
  const facing = turned(NAVE);
  const eave = slopeAt(NAVE, right) - 0.06;

  wall(b, glass, {
    e: front,
    span: [-right, -left],
    high: eave,
    holes: [tall(-1.62, 1.72), tall(2.56, 1.72)],
    gable: facing,
  });
  wall(b, glass, {
    e: back,
    span: [left, right],
    high: eave,
    holes: [],
    gable: NAVE,
  });
  wall(b, glass, {
    e: ruled(b, on(west, left), on(east, left)),
    span: [west, east],
    high: eave,
    holes: [-3.62, -1.08, 1.48].map((u) => tall(u, 2)),
  });
  wall(b, glass, {
    e: ruled(b, on(east, right), on(west, right)),
    span: [-east, -west],
    high: eave,
    holes: [-1.28, 1.3, 3.84].map((u) => tall(u, 2)),
  });

  pitched(front, facing, -(east - west) - NAVE.out, IRON);
  barges(front, facing, BARGE);
  barges(back, NAVE, BARGE);

  for (const [e, l, r] of [
    [ruled(b, on(west, left), on(east, left)), west, east],
    [ruled(b, on(east, right), on(west, right)), -east, -west],
  ] as const) {
    b.use(TRIM);
    e.block([l - 0.2, r + 0.2], [eave - 0.16, eave - 0.05], 0.36, 0.24);
    e.block([r - 0.32, r - 0.25], [FOOT, eave - 0.1], 0.09, 0.02);
  }

  quatrefoil(front, [0.47, 6.55]);
}

/** The slatted opening like a clover leaf high in the front gable. */
function quatrefoil(e: Elevation, [u, y]: Span) {
  const { b } = e;
  b.use(TRIM);
  e.block([u - 0.5, u + 0.5], [y - 0.52, y + 0.52], 0.05);
  b.use(GREEN);
  e.disc(u, y, 0.42, 0.075, { sides: 18, back: 0.04 });
  b.use(TRIM);
  e.disc(u, y, 0.33, 0.085, { sides: 18 });
  b.use(0x3a3a3a);

  for (const [du, dy] of [
    [0, 0.13],
    [0, -0.13],
    [0.13, 0],
    [-0.13, 0],
  ])
    e.disc(u + du, y + dy, 0.095, 0.095, { sides: 10 });

  strip(e, [u - 0.09, u + 0.09], [y - 0.09, y + 0.09], 0.096);
  b.use(0x6e6e6e);

  for (const k of [-0.15, -0.05, 0.05, 0.15]) {
    const half = Math.abs(k) > 0.1 ? 0.07 : 0.2;

    strip(e, [u - half, u + half], [y + k - 0.018, y + k + 0.018], 0.1);
  }
}

function porch(b: ModelBuilder) {
  const [out, left, right] = [-7.12, -1.5, 0.5];
  const e = ruled(b, on(out, right), on(out, left));
  const facing = turned(PORCH);
  const eave = slopeAt(PORCH, right) - 0.05;
  const middle = facing.middle;
  const door = lancet(middle, 0.98, [0.28, 2.98], 0.95);

  b.use(BOARDS);
  e.skin([-right, -left], [LOW, eave], 0, [door], -0.12);
  e.face(
    [
      [-right, eave, 0],
      [-left, eave, 0],
      [middle, facing.top - 0.06, 0],
    ],
    [0, 0, 1]
  );

  boards(
    e,
    [0.2, facing.top - 0.4],
    (y) => {
      const half = Math.min((facing.top - 0.1 - y) / facing.pitch, 1);

      return [middle - half, middle + half];
    },
    {
      paint: JOINT,
      skip: [{ u: [door.u[0] - 0.16, door.u[1] + 0.16], y: [0, 3.1] }],
    }
  );

  const line = head(door);

  // Two leaves of boards that slope up to the middle.
  b.use(DOOR);
  e.face(
    [[door.u[0], 0.28], [door.u[1], 0.28], ...line.toReversed()].map(
      ([u, y]): Vec => [u, y, -0.08]
    ),
    [0, 0, 1]
  );
  b.use(GROOVE);
  strip(e, [middle - 0.012, middle + 0.012], [0.3, 2.9], -0.07);

  for (const side of [-1, 1])
    for (let y = -0.1; y < 2.3; y += 0.16) {
      const [edge, mid] = [y, y + 0.46];

      if (edge < 0.3) continue;
      const half = 0.47 * (edge > 1.95 ? 0.72 : 1);
      const low = mid - (half / 0.47) * 0.46;

      e.face(
        [
          [middle + side * half, low, -0.07],
          [middle, mid, -0.07],
          [middle, mid + 0.018, -0.07],
          [middle + side * half, low + 0.018, -0.07],
        ],
        [0, 0, 1]
      );
    }

  b.use(GREEN);
  rim(e, door, 0.14, 0.05);
  e.block([door.u[0] - 0.14, door.u[1] + 0.14], [-0.1, 0.28], 0.1, -0.1);
  b.use(TRIM);

  for (const u of [-right, -left - 0.12])
    e.block([u, u + 0.12], [0, slopeAt(facing, u) - 0.05], 0.03);

  for (const [side, span] of [
    [ruled(b, on(-6, right), on(out, right)), [6, -out]],
    [ruled(b, on(out, left), on(-6, left)), [out, -6]],
  ] satisfies [Elevation, Span][]) {
    b.use(BOARDS);
    strip(side, span, [LOW, eave], 0);
    boards(side, [0.2, eave], () => span, { paint: JOINT });
  }

  pitched(e, facing, -1.15, { ...IRON, ribs: 0.28 });
  barges(e, facing, { ...BARGE, wide: 0.2 });
}

/** The lower part behind, for the altar, and the vestry beside it. */
function behind(b: ModelBuilder, glass: PaneBuilder) {
  const [near, far, left, right] = [3.6, 6.4, -2.25, 1.32];
  const e = ruled(b, on(far, left), on(far, right));
  const eave = slopeAt(CHANCEL, right) - 0.05;

  wall(b, glass, {
    e,
    span: [left, right],
    high: eave,
    holes: [tall(-1.05, 1.45), tall(0.2, 1.45)],
    gable: CHANCEL,
  });

  for (const [side, span] of [
    [ruled(b, on(near, left), on(far, left)), [near, far]],
    [ruled(b, on(far, right), on(near, right)), [-far, -near]],
  ] satisfies [Elevation, Span][])
    wall(b, glass, { e: side, span, high: eave, holes: [] });

  pitched(e, CHANCEL, near - far - 0.1, IRON);
  barges(e, CHANCEL, { ...BARGE, wide: 0.2 });

  const [start, stop, out] = [3.36, 5.88, 4.02];
  const north = ruled(b, on(stop, out), on(start, out));
  const low = slopeAt(VESTRY, -start) - 0.05;

  wall(b, glass, {
    e: north,
    span: [-stop, -start],
    high: low,
    holes: [oblong([-4.98, -4.3], [1.62, 2.82])],
    gable: VESTRY,
  });
  wall(b, glass, {
    e: ruled(b, on(start, out), on(start, 2.6)),
    span: [-out, -2.6],
    high: low,
    holes: [],
  });

  // The way in from behind, under a pointed frame.
  const side = ruled(b, on(stop, 1.3), on(stop, out));
  wall(b, glass, { e: side, span: [1.3, out], high: low, holes: [] });
  const door = lancet(2.05, 0.78, [0.1, 2.75], 0.75);
  b.use(DOOR);
  side.shape([[1.66, 0.1], [2.44, 0.1], ...head(door).toReversed()], 0.03);
  b.use(GREEN);
  rim(side, door, 0.11, 0.06);

  pitched(north, VESTRY, -2.9, { ...IRON, ribs: 0.28 });
  barges(north, VESTRY, { ...BARGE, wide: 0.18 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();

  nave(b, glass);
  porch(b);
  behind(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const stPatricksMakara: Civic = {
  id: "stPatricksMakara",
  name: "St Patrick’s Catholic Church, Mākara",
  osm: 326475949,
  site: [1742817.3, 5429822.6, 38],
  instead: "building",
  create,
};
