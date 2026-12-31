import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";

// The Waiteata Apartments, three blocks of student flats built to one drawing:
// three storeys of bright corrugated iron on concrete columns, with cars under
// them, a roof that falls away from the road, and on the road's side two boxes
// that stand out from the top floor over a walkway with four front doors.
//
// The road's side is off the university's own photo of the southern block
// (2025 page, an older picture). The rest was measured off the council's
// textured model (2022): the other two have the same windows in the same
// places, so all three are made here.
//
// Guessed: the top floor's windows on the harbour side, which the eave hides,
// and how the walkway's steps meet the ground at the two northern blocks.

/** What's different from one block to the next. */
interface Block {
  /** Degrees from north that the walls run at. */
  bearing: number;
  /** The middle of the road's side, east and south of the site. */
  front: Place;
  /** The top of the roof on the road's side. */
  top: number;
  /** Where the columns go down to, under the lowest ground. */
  foot: number;
  /** The ground or deck that the walkway's steps come down to. */
  yard: number;
  /** The timber deck they stand on, along the front and out from it. */
  deck?: { u: Span; out: Span };
}

const IRON = 0xa2a2a2;
const RIB = 0x929292;
const FLASHING = 0xb6b6b6;
const DARK = 0x4a4a4a;
const CONCRETE = 0x868686;
const ROOF = 0x929292;

const HALF = 10.05;
const DEEP = 8.75;
const EAVE = 10.85;

/** How far the floor is below the top of the roof, and its beams. */
const FLOOR = 9.15;
const BEAMS = 9.75;

/** The boxes, from the middle of the front, and how far out. */
const BOX: Span = [3.9, 8.2];
const OUT = 3.2;

const FACE = 0.05;

/** The same span on both sides of the middle. */
const pair = ([near, far]: Span): Span[] => [
  [-far, -near],
  [near, far],
];

/** Corrugated iron: a line at every sheet's lap says enough from the street. */
function iron(wall: Elevation, [l, r]: Span, [low, high]: Span, v = 0) {
  wall.b.use(IRON);
  patch(wall, [l, r], [low, high], v);
  wall.b.use(RIB);

  for (let y = low + 0.12; y < high - 0.1; y += 0.21)
    patch(wall, [l, r], [y, y + 0.09], v + 0.012);
}

/** A window in an aluminium frame, with a bright sill. */
function window(
  wall: Elevation,
  { u, y }: Opening,
  seed: number,
  { frames = 0, rails = 1, v = 0 } = {}
) {
  const { b } = wall;
  b.use(FLASHING);
  bar(wall, [u[0] - 0.08, u[1] + 0.08], [y[0] - 0.12, y[0]], v + 0.1, v);
  b.use(0x606060);
  patch(wall, [u[0] - 0.07, u[1] + 0.07], [y[0], y[1] + 0.08], v + 0.03);
  panes(wall, { u, y }, v + FACE, {
    frames,
    rails: rails ? [(y[0] + y[1]) / 2] : [],
    frame: 0x8a8a8a,
    wide: 0.07,
    lit: 0.45,
    glow: 0x9a,
    seed,
  });
}

/** The flats' roof, deep over the harbour side, with ribs down its slope. */
function roof(b: ModelBuilder, { at }: ReturnType<typeof axes>, top: number) {
  const fall = 1.3 / EAVE;

  const outline: Span[] = [
    [-0.12, top + 0.02],
    [EAVE, top - 1.3],
    [EAVE, top - 1.85],
    [DEEP, top - 1.72],
    [DEEP, top - 1.1],
    [-0.12, top - 0.2],
  ];

  // In two parts, so that each is convex: the sheet, and the eave's wedge.
  for (const [part, tone] of [
    [[0, 1, 4, 5], ROOF],
    [[1, 2, 3, 4], IRON],
  ] as const) {
    b.use(tone);
    b.loft(
      [-HALF - 0.12, HALF + 0.12].map((u) =>
        part.map((k) => at(u, outline[k][0], outline[k][1]))
      )
    );
  }

  b.use(0x7e7e7e);
  const lift = top + 0.05;

  for (let u = -HALF + 0.5; u < HALF; u += 0.96)
    sheet(b, [
      at(u, 0, lift),
      at(u + 0.12, 0, lift),
      at(u + 0.12, EAVE, lift - fall * EAVE),
      at(u, EAVE, lift - fall * EAVE),
    ]);

  // A cowl by the middle, and the gutter.
  b.use(0xb4b4b4);
  b.cylinder(at(-0.4, 4.4, top - 0.8), at(-0.4, 4.4, top + 0.1), 0.2);
  b.cylinder(at(-0.4, 4.4, top + 0.1), at(-0.4, 4.4, top + 0.24), 0.32);
  b.use(DARK);
  rod(
    b,
    at(-HALF - 0.12, EAVE + 0.08, top - 1.4),
    at(HALF + 0.12, EAVE + 0.08, top - 1.4),
    0.08
  );
}

/** A room that stands out over the walkway, on two thin posts. */
function box(
  b: ModelBuilder,
  hill: ReturnType<typeof axes>,
  [near, far]: Span,
  top: number,
  foot: number,
  seed: number
) {
  const { at, side } = hill;
  const low = top - 4.55;
  const [inner, outer] = [top - 1.75, top - 2.4];

  const front = side(b, [far, -OUT], [near, -OUT]);
  iron(front, [0, front.length], [low, outer]);
  const middle = front.length / 2;

  window(front, { u: around(middle, 0.62), y: [low + 0.65, low + 1.75] }, seed);

  for (const [u, wall] of [
    [near, side(b, [near, -OUT], [near, 0])],
    [far, side(b, [far, 0], [far, -OUT])],
  ] as const) {
    const [left, right] = u === near ? [outer, inner] : [inner, outer];
    b.use(IRON);

    wall.face(
      [
        [0, low, 0],
        [wall.length, low, 0],
        [wall.length, right, 0],
        [0, left, 0],
      ],
      [0, 0, 1]
    );
    b.use(RIB);

    for (let y = low + 0.12; y < outer - 0.1; y += 0.21)
      patch(wall, [0, wall.length], [y, y + 0.09], 0.012);
  }

  b.use(0x5a5a5a);
  hill.deck(b, [near, far], [-OUT, 0], low, false);

  // Its roof, with a dark gutter along the front.
  b.use(ROOF);
  b.loft(
    [near - 0.12, far + 0.12].map((u) => [
      at(u, 0, inner),
      at(u, -OUT - 0.15, outer),
      at(u, -OUT - 0.15, outer + 0.14),
      at(u, 0, inner + 0.14),
    ])
  );
  b.use(DARK);
  const edge = -OUT - 0.2;
  rod(b, at(near - 0.1, edge, outer), at(far + 0.1, edge, outer), 0.08);
  b.use(0x5a5a5a);

  for (const u of [near + 0.12, far - 0.12])
    rod(b, at(u, -OUT + 0.12, foot), at(u, -OUT + 0.12, low), 0.05);
}

/** The walkway along the front, with its parapet and the steps up to it. */
function walkway(
  b: ModelBuilder,
  hill: ReturnType<typeof axes>,
  floor: number,
  foot: number,
  yard: number
) {
  const { at, side, block, deck } = hill;
  const [end, out] = [7.45, 1.35];
  const gap: Span = [1.25, 2.6];

  b.use(CONCRETE);
  block(b, [-end, end], [-out, 0], [floor - 0.2, floor - 0.02]);

  for (const [from, to] of [
    [end, gap[1]],
    [gap[0], -end],
  ]) {
    const wall = side(b, [from, -out], [to, -out]);
    iron(wall, [0, wall.length], [floor - 0.5, floor + 1.02]);
    const back = side(b, [to, -out + 0.12], [from, -out + 0.12]);
    b.use(IRON);
    patch(back, [0, back.length], [floor, floor + 1.02], 0);
    b.use(0x6e6e6e);
    bar(
      wall,
      [-0.05, wall.length + 0.05],
      [floor + 1, floor + 1.1],
      0.05,
      -0.17
    );
  }

  for (const u of [-end, end]) {
    b.use(IRON);
    block(b, around(u, 0.05), [-out, 0], [floor - 0.5, floor + 1.02]);
  }

  b.use(DARK);

  for (const u of [-6.6, -3.4, 0.6, 3.4, 6.6])
    block(b, around(u, 0.15), [-out + 0.1, -out + 0.4], [foot, floor - 0.2]);

  // Down to the yard, a tread at a time.
  const rise = Math.max(floor - yard, 0.4);
  const steps = Math.max(2, Math.round(rise / 0.175));
  const run = steps * 0.3;

  for (let i = 0; i < steps; i++) {
    const v = -out - 0.3 * i;
    const y = floor - (rise / steps) * (i + 1);
    b.use(i % 2 ? 0x9a9a9a : 0xa6a6a6);
    deck(b, gap, [v - 0.3, v], y);
    const riser = side(b, [gap[1], v], [gap[0], v]);
    b.use(0x747474);
    patch(riser, [0, riser.length], [y, y + rise / steps], 0);
  }

  // The iron at each side of them slopes with them.
  for (const [u, face] of [
    [gap[0], -1],
    [gap[1], 1],
  ]) {
    const slope: Vec[] = [
      at(u, -out, floor - 0.5),
      at(u, -out, floor + 1.02),
      at(u, -out - run, floor - rise + 1),
      at(u, -out - run, floor - rise - 0.5),
    ];

    const over = 0.1 * face;
    const across = at(u + over, 0, 0);
    const from = at(u, 0, 0);
    b.use(IRON);
    b.slab(slope, [across[0] - from[0], 0, across[2] - from[2]]);
    b.use(FLASHING);
    rod(
      b,
      at(u + over / 2, -out, floor + 1.05),
      at(u + over / 2, -out - run, floor - rise + 1.03),
      0.07
    );
  }
}

/** The four doors and the windows between them, and the storeys over them. */
function roadSide(
  b: ModelBuilder,
  { side }: ReturnType<typeof axes>,
  top: number,
  seed: number
) {
  const wall = side(b, [HALF, 0], [-HALF, 0]);
  const floor = top - FLOOR;
  iron(wall, [0, wall.length], [floor, top - 0.1]);

  // Along this wall, metres go the other way from the hill's.
  const span = ([p, q]: Span): Span => [HALF + p, HALF + q];
  let n = seed;

  for (const u of [
    [-9.2, -8.3],
    [-1.65, -0.75],
    [0.75, 1.65],
    [8.3, 9.2],
  ] satisfies Span[])
    window(wall, { u: span(u), y: [floor + 1.4, floor + 2.35] }, n++, {
      rails: 0,
    });

  for (const u of pair([1.35, 2.5]))
    for (const y of [
      [top - 5.25, top - 4.15],
      [top - 2.55, top - 1.4],
    ] satisfies Span[])
      window(wall, { u: span(u), y }, n++);

  // Wide ones under and over the boxes.
  for (const u of pair([4.1, 5.85]))
    for (const y of [
      [top - 6.05, top - 4.75],
      [top - 1.5, top - 0.3],
    ] satisfies Span[])
      window(wall, { u: span(u), y }, n++, { frames: 1, rails: 0 });

  for (const [u, canopy] of [
    [[-7.1, -6.15], false],
    [[-3.85, -2.9], true],
    [[2.9, 3.85], true],
    [[6.15, 7.1], false],
  ] satisfies [Span, boolean][]) {
    const door = span(u);
    b.use(0x6e6e6e);
    patch(wall, [door[0] - 0.08, door[1] + 0.08], [floor, floor + 2.12], 0.03);
    b.use(0x404040);
    patch(wall, door, [floor, floor + 2.04], FACE);
    b.use(0x8a8a8a);
    patch(
      wall,
      around(door[0] + 0.12, 0.05),
      [floor + 0.95, floor + 1.1],
      0.07
    );

    if (canopy) {
      b.use(DARK);
      wall.block(
        [door[0] - 0.2, door[1] + 0.25],
        [floor + 2.2, floor + 2.26],
        0.7
      );
    }

    // A round lamp beside each.
    b.use(0x808080, 0xffffff);
    wall.disc(door[0] - 0.4, floor + 2.1, 0.12, 0.12, { sides: 8 });
  }

  b.use(FLASHING);
  wall.block([HALF - 0.4, HALF + 0.35], [floor + 2.3, floor + 2.62], 0.4);
  b.use(DARK);
  bar(wall, [-0.1, wall.length + 0.1], [top - 0.16, top + 0.04], 0.14, 0);
}

/** The other three sides, under the roof's slope. */
function otherSides(
  b: ModelBuilder,
  { side }: ReturnType<typeof axes>,
  top: number,
  seed: number
) {
  const floor = top - FLOOR;
  const harbour = side(b, [-HALF, DEEP], [HALF, DEEP]);
  iron(harbour, [0, harbour.length], [floor, top - 1.6]);
  let n = seed + 40;

  for (const u of pair([1.4, 2.5]))
    for (const y of [
      [top - 5.9, top - 4.75],
      [top - 3.1, top - 1.95],
    ] satisfies Span[])
      window(harbour, { u: [HALF + u[0], HALF + u[1]], y }, n++);

  for (const u of pair([7.45, 8.7]))
    for (const y of [
      [top - 5.9, top - 4.75],
      [top - 3.1, top - 1.95],
    ] satisfies Span[])
      window(harbour, { u: [HALF + u[0], HALF + u[1]], y }, n++);

  for (const u of [...pair([1.35, 3.1]), ...pair([7, 8.75])])
    window(
      harbour,
      { u: [HALF + u[0], HALF + u[1]], y: [top - 8.8, top - 7.35] },
      n++,
      { frames: 1 }
    );

  // The stairs' windows go up two floors.
  for (const u of pair([4.1, 5.85]))
    window(
      harbour,
      { u: [HALF + u[0], HALF + u[1]], y: [top - 6.45, top - 1.9] },
      n++,
      { frames: 1 }
    );

  // A joint up the middle, with a pipe down it.
  b.use(0x747474);
  harbour.block(around(HALF, 0.06), [floor, top - 1.7], 0.1, 0, "upright");

  for (const [u, faces] of [
    [HALF, 1],
    [-HALF, -1],
  ]) {
    const wall =
      faces > 0 ? side(b, [u, DEEP], [u, 0]) : side(b, [u, 0], [u, DEEP]);

    // From the road's side back: `turn` puts it the right way along the wall.
    const turn = ([p, q]: Span): Span =>
      faces > 0 ? [DEEP - q, DEEP - p] : [p, q];

    const heights = faces > 0 ? [top - 1.1, top - 0.1] : [top - 0.1, top - 1.1];

    b.use(IRON);

    wall.face(
      [
        [0, floor, 0],
        [DEEP, floor, 0],
        [DEEP, heights[1], 0],
        [0, heights[0], 0],
      ],
      [0, 0, 1]
    );
    b.use(RIB);

    for (let y = floor + 0.12; y < top - 1.2; y += 0.21)
      patch(wall, [0, DEEP], [y, y + 0.09], 0.012);

    const floors: Span[] = [
      [top - 5.25, top - 4.1],
      [top - 2.6, top - 1.45],
    ];

    for (const y of floors) {
      window(wall, { u: turn([0.95, 2.15]), y }, n++);
      window(wall, { u: turn([4.05, 4.65]), y: [y[0] + 0.15, y[1]] }, n++, {
        rails: 0,
      });

      // Only the north ends have a third column of them.
      if (faces > 0) window(wall, { u: turn([6.1, 7.3]), y }, n++);
    }

    window(
      wall,
      { u: turn([1.35, 2.2]), y: [floor + 1.55, floor + 2.4] },
      n++,
      { rails: 0 }
    );
    window(wall, { u: turn([6.2, 7.4]), y: [floor + 1.05, floor + 2.35] }, n++);
  }
}

/** What they stand on: beams, columns and struts, and the cars' space. */
function columns(
  b: ModelBuilder,
  { at, block, deck }: ReturnType<typeof axes>,
  top: number,
  foot: number
) {
  const [floor, beams] = [top - FLOOR, top - BEAMS];
  b.use(0x5a5a5a);
  deck(b, [-HALF, HALF], [0, DEEP], floor, false);
  b.use(0x4e4e4e);
  block(
    b,
    [-HALF + 0.2, HALF - 0.2],
    [DEEP - 0.6, DEEP - 0.25],
    [beams, floor]
  );
  block(b, [-HALF + 0.2, HALF - 0.2], [0.2, 0.5], [beams, floor]);

  for (const u of [-9.45, -4.75, -0.05, 5.05, 9.8]) {
    b.use(0x4e4e4e);
    block(b, around(u, 0.15), [0.5, DEEP - 0.6], [beams, floor]);
    b.use(CONCRETE);
    block(b, around(u, 0.3), [DEEP - 0.95, DEEP - 0.1], [foot, beams]);
    block(b, around(u, 0.3), [0.1, 0.7], [foot, beams]);
    block(b, around(u, 0.28), [4.55, 5.1], [foot, beams]);

    b.use(0x6e6e6e);

    for (const way of [-1, 1])
      if (Math.abs(u + way * 1.5) < HALF)
        rod(
          b,
          at(u + way * 0.25, DEEP - 0.42, beams - 1.3),
          at(u + way * 1.45, DEEP - 0.42, beams + 0.1),
          0.09
        );
  }
}

/** The timber deck off the road, where the cars park over the bank. */
function timberDeck(
  b: ModelBuilder,
  { at, block, side }: ReturnType<typeof axes>,
  { u, out }: { u: Span; out: Span },
  yard: number,
  foot: number
) {
  b.use(0x6e6e6e);
  block(b, u, [-out[1], -out[0]], [yard - 0.25, yard]);
  b.use(0x5e5e5e);
  const edge = side(b, [u[0], -out[1]], [u[0], -out[0]]);

  // Planks, and a rail on posts at the end over the bank.
  for (let v = 0.3; v < edge.length; v += 0.6)
    sheet(b, [
      at(u[0], -out[0] - v, yard + 0.01),
      at(u[1], -out[0] - v, yard + 0.01),
      at(u[1], -out[0] - v - 0.05, yard + 0.01),
      at(u[0], -out[0] - v - 0.05, yard + 0.01),
    ]);

  b.use(0x5a5a5a);

  for (const v of [-out[0] - 0.4, (-out[0] - out[1]) / 2, -out[1] + 0.2]) {
    rod(b, at(u[0] + 0.1, v, foot), at(u[0] + 0.1, v, yard + 0.8), 0.09);
    rod(b, at(u[1] - 0.1, v, foot), at(u[1] - 0.1, v, yard - 0.2), 0.09);
  }

  rod(
    b,
    at(u[0] + 0.1, -out[0] - 0.2, yard + 0.7),
    at(u[0] + 0.1, -out[1], yard + 0.7),
    0.1
  );
}

/** One of the three. */
export function waiteata({ bearing, front, top, foot, yard, deck }: Block) {
  const b = new ModelBuilder();
  b.sides = 6;
  const angle = (bearing * Math.PI) / 180;
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)];
  const [x, z] = front;

  // Measured from the middle of the road's side.
  const hill = axes(bearing, [z * cos - x * sin, -x * cos - z * sin]);
  const seed = Math.round(top * 10);

  roof(b, hill, top);

  for (const [i, span] of pair(BOX).entries())
    box(b, hill, span, top, foot, seed + 80 + i);

  roadSide(b, hill, top, seed);
  otherSides(b, hill, top, seed);
  walkway(b, hill, top - FLOOR, foot, yard);
  columns(b, hill, top, foot);

  if (deck) timberDeck(b, hill, deck, yard, foot);

  return { solid: b.build() };
}
