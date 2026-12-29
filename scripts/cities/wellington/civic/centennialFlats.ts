import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { panes, patch } from "./southParts";
import type { Civic } from "./types";

// Berhampore's state flats of 1939, by Gordon Wilson: white, flat-roofed and
// set round a green, with a round community room out in the middle of it.
//
// The green's side and the round room are off Heritage New Zealand's photos and
// Commons' of 2005. Adelaide Road's side is off Alixun's photos of April 2025
// on Panoramax. Where the windows and doors are is off the council's aerial
// photos of 2022.
//
// Guessed: the windows of the wing behind the round room, and all that's in
// the shade of the back's galleries.

const WALL = 0x9c9c9c;
const EDGE = 0xb2b2b2;
const FRAME = 0xb8b8b8;
const BRICK = 0x5e5e5e;
const DOOR = 0x767676;
const PALE = 0xacacac;
const DARK = 0x444444;
const RAIL = 0x8c8c8c;
const FOOT = -3.5;

const around = (at: number, half: number): Span => [at - half, at + half];

/** A window of some lights, each with a smaller one over it. */
function window(
  e: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  lights: number,
  sill = true
) {
  const { b } = e;
  const [l, r] = hole.u;
  panes(e, glass, hole, {
    paint: FRAME,
    across: lights,
    up: [0.66],
    v: 0.095,
    lit: 0.45,
    seed: Math.round(l * 31 + hole.y[0] * 17),
    frame: 0.055,
    thin: 0.07,
  });

  if (!sill) return;

  b.use(EDGE);
  e.block([l - 0.06, r + 0.06], [hole.y[0] - 0.07, hole.y[0]], 0.17, 0.03);
}

/** A flat's front door on the green: plain, or with a porthole in a porch. */
function entry(
  e: Elevation,
  glass: PaneBuilder,
  u: number,
  floor: number,
  porch: boolean
) {
  const { b } = e;
  const top = floor + 2.05;

  if (!porch) {
    b.use(DOOR);
    patch(e, around(u, 0.42), [floor, top], 0.045);
    window(
      e,
      glass,
      { u: around(u, 0.42), y: [top + 0.06, top + 0.55] },
      1,
      false
    );
    b.use(EDGE);
    e.block(around(u - 0.62, 0.05), [floor - 0.6, top + 0.8], 0.14, 0.03);

    return;
  }

  b.use(BRICK);

  for (const side of [-0.62, 0.62])
    e.block(around(u + side, 0.16), [floor - 1, top + 0.1], 0.55, 0.03);
  b.use(PALE);
  patch(e, around(u, 0.46), [floor, top], 0.05);
  e.block(around(u, 0.86), [top + 0.1, top + 0.45], 0.62, 0.03);
  b.use(DARK);
  e.shape(
    Array.from({ length: 8 }, (_, i): Span => {
      const angle = (i / 8) * Math.PI * 2;

      return [
        u + Math.cos(angle) * 0.17,
        floor + 1.45 + Math.sin(angle) * 0.17,
      ];
    }),
    0.06,
    0.05
  );
  b.use(0x8a8a8a);
  e.block(around(u, 0.7), [floor - 1, floor - 0.02], 0.95, 0.03);
}

interface Side {
  /** The ground floor's wall, and the wall over it that's set back. */
  low: Elevation;
  high: Elevation;
  /** From one of these to the other, along. */
  shift: number;
  floor: number;
  /** The solid front of its balconies, and the top of its parapet. */
  band: Span;
  top: number;
  /** Which way its bays run: their hoods get deeper to the right, or left. */
  way: 1 | -1;
  /** Where the deep ends of its hoods are, along the ground floor's wall. */
  ends: readonly number[];
}

/** A side on the green: a sawtooth of hoods and balconies over the doors. */
function green(b: ModelBuilder, glass: PaneBuilder, side: Side) {
  const { low, high, shift, floor, band, top, way, ends } = side;
  const inside = (u: Span): boolean => u[0] > 0.15 && u[1] < low.length - 0.1;
  b.use(WALL);
  patch(low, [0, low.length], [FOOT, band[0]], 0.03);
  low.block([0, low.length], band, 0.24);
  patch(high, [0, high.length], [band[1] - 0.2, top], 0.03);
  b.use(EDGE);
  low.block([0, low.length], [band[1], band[1] + 0.06], 0.28, -0.12);
  high.block([0, high.length], [top - 0.05, top + 0.05], 0.09, -0.3);

  const hood = band[1] + 1.5;

  for (const end of ends) {
    const at = (u: number) => end + u * way;

    const span = (p: number, q: number): Span =>
      way > 0 ? [at(p), at(q)] : [at(q), at(p)];

    // Along the ground floor, from the last bay's end to this one's.
    if (end - 0.5 > 0 && end < low.length + 1) {
      const doors: [number, boolean][] = [
        [-8.9, false],
        [-4.4, true],
      ];

      for (const [u, porch] of doors)
        if (inside(around(at(u), 0.9))) entry(low, glass, at(u), floor, porch);

      for (const [p, q, lights] of [
        [-7.9, -5.5, 4],
        [-3.3, -0.5, 5],
      ])
        if (inside(span(p, q)))
          window(
            low,
            glass,
            { u: span(p, q), y: [floor + 0.95, floor + 2.25] },
            lights
          );
    }

    // Upstairs: the lights under the hood, and the screen at its deep end.
    for (const [p, q, lights] of [
      [-6.8, -5, 3],
      [-4.6, -1.8, 5],
    ]) {
      const [l, r] = span(p, q);

      const hole: Opening = {
        u: [l + shift, r + shift],
        y: [band[1] + 0.22, hood - 0.12],
      };

      if (l + shift > 0.1 && r + shift < high.length - 0.1)
        window(high, glass, hole, lights, false);
    }

    const near = Math.min(Math.max(at(-7.2), 0.1), low.length);
    const wall = (u: number) => high.place(u + shift, 0.03);
    const front = low.place(end, 0.42);

    const plan: Place[] = [
      wall(near),
      low.place(end - way * 0.5, 0.42),
      front,
      wall(end),
    ];

    b.use(EDGE);
    b.loft(
      [hood, hood + 0.17].map((y) => plan.map(([x, z]): Vec => [x, y, z]))
    );

    // The end's a wall, with a glass screen round its corner.
    const e =
      way > 0
        ? new Elevation(b, low.place(end, 0), wall(end))
        : new Elevation(b, wall(end), low.place(end, 0));

    b.use(WALL);
    e.block([0, e.length], [band[1], hood], 0.06, -0.06);

    const screen: Opening = {
      u: span(-1.05, -0.1),
      y: [band[1] + 0.1, hood],
    };

    panes(low, glass, screen, {
      paint: FRAME,
      v: 0.02,
      across: 1,
      up: [0.55],
      lit: 0,
      frame: 0.07,
    });
  }
}

/** The brick beds along the foot of a side, with gaps for its doors. */
function beds(e: Elevation, top: number, spans: readonly Span[]) {
  for (const span of spans) {
    e.b.use(BRICK);
    e.block(span, [FOOT, top], 1.6, 0.03);
    e.b.use(0x4c4c4c);
    e.moulding(
      [span[0] + 0.12, span[1] - 0.12],
      [
        [1.48, top + 0.01],
        [0.03, top + 0.01],
      ],
      false
    );
  }
}

// Adelaide Road's windows and doors: where they are, and how many lights.
const ROAD: readonly [number, number][] = [
  [1.55, 3],
  [4.55, 2],
  [6.9, 2],
  [10.95, 3],
  [13.95, 2],
  [16.4, 2],
  [20.25, 3],
  [23.25, 2],
  [25.65, 2],
];

/** The side on Adelaide Road: a gallery upstairs, over a row of garages. */
function road(b: ModelBuilder, glass: PaneBuilder) {
  const e = new Elevation(b, [-25.1, -17.5], [-26.72, 10.6]);
  const all: Span = [0, e.length];
  b.use(WALL);
  patch(e, all, [1.4, 6.35], 0.03);
  b.use(0xa2a2a2);
  e.block(all, [6.35, 7.78], 0.14);

  for (const floor of [1.4, 3.75]) {
    for (const [u, lights] of ROAD)
      window(
        e,
        glass,
        { u: around(u, lights * 0.29), y: [floor + 1.05, floor + 2.15] },
        lights
      );

    for (const u of [8.7, 17.95, 27.2]) {
      b.use(EDGE);
      patch(e, around(u, 0.52), [floor - 0.4, floor + 2.12], 0.04);
      b.use(DARK);
      patch(e, around(u, 0.42), [floor - 0.4, floor + 2.02], 0.05);
    }

    // Round lamps by the doors.
    for (const u of [8, 17.25, 26.55]) {
      b.use(0x808080, 0xffffff);
      e.block(around(u, 0.11), [floor + 1.75, floor + 1.95], 0.1, 0.03);
    }
  }

  // The gallery, and its rail of wire on thin posts.
  const [l, r] = [7.7, 28.6];
  const out = 1.3;
  b.use(0x808080);
  e.block([l, r], [2.88, 3.12], out);
  b.use(RAIL);
  e.block([l, r], [4.1, 4.16], out - 0.02, out - 0.08);

  for (const y of [3.28, 3.44, 3.6, 3.76, 3.92])
    patch(e, [l, r], [y, y + 0.025], out - 0.05);

  for (let i = 0; i <= 15; i++) {
    const u = l + 0.03 + ((r - l - 0.06) * i) / 15;
    e.block(around(u, 0.025), [3.1, 4.1], out - 0.02, out - 0.07, "upright");
  }

  const end = new Elevation(b, e.place(l, 0), e.place(l, out));
  end.block([0, out], [4.1, 4.16], 0, -0.06);

  for (const y of [3.28, 3.52, 3.76]) patch(end, [0, out], [y, y + 0.025], 0);

  garages(b);
}

function garages(b: ModelBuilder) {
  const e = new Elevation(b, [-26.4, -16.9], [-27.9, 11.7]);
  const all: Span = [0, e.length];
  b.use(WALL);
  patch(e, all, [FOOT, 0.8], 0.03);
  b.use(0xa2a2a2);
  e.block(all, [0.72, 1.86], 0.3, -0.12);

  for (let i = 0; i < 9; i++) {
    const u: Span = [1.2 + i * 3.09, 3.85 + i * 3.09];
    b.use(0x646464);
    patch(e, u, [FOOT, 0.55], 0.05);
    b.use(0x545454);

    for (let y = -1.9; y < 0.5; y += 0.24) patch(e, u, [y, y + 0.05], 0.056);
    b.use(EDGE);
    e.block([u[0] - 0.05, u[1] + 0.05], [0.55, 0.62], 0.09, 0.03);
  }
}

type Row = readonly (readonly [u: number, lights: number])[];

/** The back, on the lane: galleries again, but with solid fronts. */
function back(b: ModelBuilder, glass: PaneBuilder) {
  const parts: {
    low: Elevation;
    high: Elevation;
    /** Its gallery's front, up. */
    band: Span;
    top: number;
    lows: Row;
    highs: Row;
    doors: readonly number[];
    from: number;
  }[] = [
    {
      low: new Elevation(b, [-20.6, 20.1], [10.9, 21.75]),
      high: new Elevation(b, [-19.4, 18.8], [6.3, 20.2]),
      band: [3.95, 5.08],
      top: 7.5,
      lows: [],
      highs: [
        [2.9, 2],
        [4.8, 2],
        [8.2, 3],
        [12.25, 2],
        [14.5, 2],
        [17.4, 3],
        [21.6, 2],
        [23.85, 2],
      ],
      doors: [2.3, 11.75, 20.95],
      from: 1.2,
    },
    {
      low: new Elevation(b, [15.5, 22], [27.4, 22.7]),
      high: new Elevation(b, [17, 20.9], [35.6, 22]),
      band: [5.8, 6.95],
      top: 9.7,
      lows: [],
      highs: [
        [2.65, 2],
        [4.9, 2],
        [7.8, 3],
        [11.95, 2],
        [14.2, 2],
        [17.1, 3],
      ],
      doors: [2.3, 11.8],
      from: 1.5,
    },
  ];

  for (const { low, high, band, top, highs, doors, from } of parts) {
    b.use(WALL);
    patch(low, [0, low.length], [FOOT, band[0]], 0.03);
    patch(high, [0, high.length], [band[1] - 0.3, top - 1.3], 0.03);
    b.use(0xa2a2a2);
    low.block([0, low.length], band, 0.16);
    high.block([0, high.length], [top - 1.3, top + 0.04], 0.12);
    b.use(EDGE);
    low.block([0, low.length], [band[1], band[1] + 0.05], 0.2, -0.1);

    for (const [u, lights] of highs)
      window(
        high,
        glass,
        { u: around(u, lights * 0.29), y: [top - 2.45, top - 1.4] },
        lights
      );

    for (const u of doors) {
      b.use(DARK);
      patch(low, around(u, 0.45), [band[0] - 2.15, band[0] - 0.15], 0.045);
      patch(
        high,
        around(u - from + 0.05, 0.45),
        [band[1] - 0.2, top - 1.42],
        0.045
      );
    }
  }

  // The east end has no gallery, and windows on both its floors.
  const end = new Elevation(b, [27.4, 21.5], [35.6, 22]);
  b.use(WALL);
  patch(end, [0, end.length], [FOOT, 7], 0.05);

  for (const [u, lights] of [
    [1.55, 2],
    [3.8, 2],
    [6.7, 3],
  ])
    window(
      end,
      glass,
      { u: around(u, lights * 0.29), y: [4.65, 5.75] },
      lights
    );
}

/** The low wing by the drive, and the one that leads to the round room. */
function wings(b: ModelBuilder, glass: PaneBuilder) {
  const north = new Elevation(b, [-10.8, -22.55], [-22.6, -23.85]);
  const east = new Elevation(b, [-11.3, -16.5], [-10.7, -22.6]);
  b.use(WALL);
  patch(north, [0, north.length], [FOOT, 4.5], 0.04);
  patch(east, [0, east.length], [FOOT, 4.5], 0.04);
  window(north, glass, { u: [6, 8.9], y: [1.35, 2.75] }, 5);
  window(north, glass, { u: [9.5, 10.4], y: [1.7, 2.75] }, 2);
  window(east, glass, { u: [0.6, 3.5], y: [1.35, 2.75] }, 5);
  window(east, glass, { u: [4.6, 5.1], y: [1.9, 2.9] }, 1);
  b.use(EDGE);
  north.block([5.8, 10.6], [2.86, 3], 0.6);

  // What shows of the second over the round room's roof.
  const ends: Place[] = [
    [17.95, 3.15],
    [16.3, 1.62],
    [11.1, 1.3],
    [9.55, 2.5],
  ];

  for (let i = 1; i < ends.length; i++) {
    const e = new Elevation(b, ends[i - 1], ends[i]);
    b.use(WALL);
    patch(e, [0, e.length], [5.4, 7.9], 0.05);
    b.use(EDGE);
    e.block([0, e.length], [7.85, 7.96], 0.1, -0.3);
  }

  const right = new Elevation(b, [17.42, 12.4], [17.88, 3.2]);
  const left = new Elevation(b, [9.62, 2.6], [9.15, 12]);

  for (const e of [right, left]) {
    b.use(WALL);
    patch(e, [0, e.length], [FOOT, 7.9], 0.04);
    b.use(EDGE);
    e.block([0, e.length], [7.85, 7.96], 0.09, -0.3);

    for (const y of [
      [2.2, 3.4],
      [5.1, 6.2],
    ] satisfies Span[])
      for (const [u, lights] of [
        [2.2, 4],
        [6.4, 5],
      ])
        window(e, glass, { u: around(u, lights * 0.3), y }, lights);
  }
}

// The round room: its middle, its wall, and the edge of its porch's roof.
const MIDDLE: Place = [14.1, -2.65];
const DRUM = 4.85;
const OUTER = 7;
const BRIM = 7.4;
const DECK = 0.95;
const CEILING = 3.5;
/** From one group of its windows to the next, and how wide one is. */

const STEP = 33.5;
const WIDE = 25;

/** A place round it: degrees from north by way of the east, and m out. */
const polar = (degrees: number, out: number): Place => {
  const angle = (degrees * Math.PI) / 180;

  return [MIDDLE[0] + Math.sin(angle) * out, MIDDLE[1] - Math.cos(angle) * out];
};

/** A face round it, from one [out, up] to another, over a span of degrees. */
function round(b: ModelBuilder, [from, to]: Span, p: Span, q: Span, every = 7) {
  const n = Math.ceil((to - from) / every);

  const at = (degrees: number, [out, y]: Span): Vec => {
    const [x, z] = polar(degrees, out);

    return [x, y, z];
  };

  // Its way out: to the right of the way from one to the other.
  const [dv, dy] = [q[0] - p[0], q[1] - p[1]];

  for (let i = 0; i < n; i++) {
    const [a, c] = [i, i + 1].map((k) => from + ((to - from) * k) / n);
    const middle = (a + c) / 2;

    b.quad(
      at(middle, [(p[0] + q[0]) / 2 - dy, (p[1] + q[1]) / 2 + dv]),
      at(a, p),
      at(c, p),
      at(c, q),
      at(a, q)
    );
  }
}

/** A flat side of it, left to right as it's seen from outside. */
const facet = (b: ModelBuilder, middle: number, half: number, out = DRUM) =>
  new Elevation(b, polar(middle + half, out), polar(middle - half, out));

function drum(b: ModelBuilder, glass: PaneBuilder) {
  const back: Span = [-150, 150];
  const porch: Span = [-78, 78];

  // Its high windows, three to a group, under a smooth white rim.
  for (let k = -4; k <= 4; k++) {
    const e = facet(b, k * STEP, WIDE / 2);
    const between = facet(b, (k + 0.5) * STEP, (STEP - WIDE) / 2);
    b.use(WALL);
    patch(between, [0, between.length], [3.6, 5], 0);

    const hole: Opening = { u: [0.04, e.length - 0.04], y: [4.05, 4.85] };
    e.skin([0, e.length], [3.6, 5], 0, [hole], -0.06);
    e.glaze(glass, hole, { v: -0.05, across: 1, lit: 1, seed: k + 9 });
    b.use(FRAME);

    for (const y of [hole.y[0], hole.y[1] - 0.09])
      patch(e, hole.u, [y, y + 0.09], 0.01);

    for (const share of [0.02, 0.25, 0.75, 0.98])
      patch(e, around(e.length * share, 0.05), hole.y, 0.015);
  }

  b.use(WALL);
  round(b, back, [DRUM + 0.05, 4.94], [DRUM + 0.05, 5.76]);
  round(b, back, [DRUM - 0.1, 4.94], [DRUM + 0.05, 4.94], 14);
  b.use(EDGE);
  round(b, back, [DRUM + 0.09, 5.72], [DRUM + 0.09, 5.8]);
  round(b, back, [DRUM + 0.09, 5.8], [DRUM - 0.2, 5.8]);
  b.use(0x8e8e8e);
  round(b, [-180, 180], [DRUM - 0.2, 5.62], [0.01, 5.62], 20);

  // Its porch's roof, which goes on round to the wing.
  b.use(EDGE);
  round(b, back, [BRIM, CEILING], [BRIM, CEILING + 0.2]);
  round(b, back, [BRIM, CEILING + 0.2], [DRUM - 0.1, CEILING + 0.24]);
  b.use(0x949494, 0x202020);
  round(b, back, [DRUM - 0.1, CEILING], [BRIM, CEILING]);

  // The rooms either side of the porch, each with a small window.
  for (const side of [-1, 1]) {
    const span: Span = side > 0 ? [78, 150] : [-150, -78];
    b.use(WALL);
    round(b, span, [OUTER, FOOT], [OUTER, CEILING]);

    const [p, q] = [polar(78 * side, DRUM - 0.2), polar(78 * side, OUTER)];
    const e = side > 0 ? new Elevation(b, q, p) : new Elevation(b, p, q);
    patch(e, [0, e.length], [0, CEILING], 0);
    window(
      facet(b, 90 * side, 3.4, OUTER),
      glass,
      { u: [0.14, 0.7], y: [2, 3] },
      1
    );
  }

  b.use(WALL);
  round(b, porch, [DRUM - 0.12, DECK], [DRUM - 0.12, CEILING]);

  // Three sets of folding doors, and one alone.
  for (const k of [-1, 0, 1]) {
    const e = facet(b, k * STEP, WIDE / 2 - 0.4, DRUM + 0.02);
    b.use(DOOR);
    patch(e, [0, e.length], [DECK, 3.2], 0);
    e.block([0, e.length], [3.14, 3.26], 0.06);

    for (let i = 0; i < 4; i++) {
      const [l, r] = [i, i + 1].map((n) => (e.length * n) / 4);
      const hole: Opening = { u: [l + 0.1, r - 0.1], y: [1.85, 3.02] };
      e.glaze(glass, hole, { v: 0.07, across: 1, lit: 1, seed: i + k * 5 });
      b.use(0x626262);
      patch(e, around(l, 0.012), [DECK, 3.14], 0.015);
      b.use(DOOR);

      for (const y of [2.12, 2.41, 2.7]) patch(e, hole.u, [y, y + 0.05], 0.082);
    }
  }

  const alone = facet(b, 63, 6, DRUM + 0.02);
  b.use(DOOR);
  patch(alone, [0.05, alone.length - 0.05], [DECK, 3.1], 0);
  alone.glaze(
    glass,
    { u: [0.2, alone.length - 0.2], y: [1.9, 2.9] },
    { v: 0.07, across: 1, lit: 1 }
  );

  // The plaque by the doors.
  b.use(0x565656);
  patch(facet(b, -57, 6), [0.3, 0.7], [2.4, 2.65], 0.02);

  // Its thin posts, its deck and the steps up.
  b.use(EDGE);
  b.sides = 6;

  for (const degrees of [-50, -18, 18, 50]) {
    const [x, z] = polar(degrees, OUTER - 0.25);
    b.cylinder([x, DECK, z], [x, CEILING, z], 0.05);
  }

  b.sides = 8;

  b.use(0x7e7e7e);
  round(b, porch, [OUTER, DECK], [DRUM - 0.2, DECK]);
  b.use(0x8e8e8e);
  round(b, porch, [OUTER, FOOT], [OUTER, DECK]);

  const steps: Span = [-42, 42];

  for (let i = 1; i <= 4; i++) {
    const [out, y] = [OUTER + i * 0.34, DECK - i * 0.15];
    b.use(0x989898);
    round(b, steps, [out, y], [out - 0.34, y]);
    b.use(0x7c7c7c);
    round(b, steps, [out, y - 0.15], [out, y]);
  }

  garden(b);
}

/** A low wall between two places. */
function low(b: ModelBuilder, p: Place, q: Place, top: number, thick = 0.12) {
  const e = new Elevation(b, p, q);
  const back = new Elevation(b, q, p);
  e.block([0, e.length], [FOOT, top], thick, -thick);
  patch(back, [0, back.length], [FOOT, top], thick);
}

/** The ramp to the porch, its rail, and the bench's wall by the steps. */
function garden(b: ModelBuilder) {
  b.use(WALL);
  low(b, [18.55, -9.2], [22.5, -13.7], 0.95);
  low(b, [22.9, -12.1], [19.7, -8.3], 0.95);
  low(b, [9.9, -11.2], [8.2, -14.5], 1.15, 0.2);
  b.use(0x868686);

  // The ramp itself, down from the deck.
  const ramp: Vec[] = [
    [18.5, DECK - 0.02, -9.1],
    [19.6, DECK - 0.02, -8.2],
    [22.9, 0.42, -12],
    [22.5, 0.42, -13.6],
  ];

  b.polygon([20.8, -20, -10.8], ramp);
  b.use(RAIL);
  b.sides = 5;

  for (const y of [1.35, 1.8]) {
    b.cylinder([18.6, y + 0.1, -9.25], [22.45, y - 0.3, -13.62], 0.03);
  }

  for (const share of [0, 0.33, 0.66, 1]) {
    const [x, z] = [18.6 + share * 3.85, -9.25 - share * 4.37];
    b.cylinder([x, 0.8, z], [x, 1.9 - share * 0.4, z], 0.03);
  }

  b.sides = 8;
}

/** Square chimneys, white with dark pots. */
function chimneys(b: ModelBuilder) {
  for (const [x, z, y] of [
    [-20.4, -8.6, 7.7],
    [-21.2, 1, 7.7],
    [-9.3, 14.3, 7.5],
    [0.2, 14.9, 7.5],
    [26.5, 16.8, 9.5],
  ]) {
    b.use(EDGE);
    b.box([x - 0.38, y - 0.4, z - 0.38], [x + 0.38, y + 1.05, z + 0.38]);
    b.use(DARK);
    b.box([x - 0.2, y + 1.05, z - 0.2], [x + 0.2, y + 1.35, z + 0.2]);
  }
}

export const centennialFlats: Civic = {
  id: "centennial-flats",
  name: "Berhampore State Flats",
  osm: 515101927,
  site: [1748612, 5424019.8, 31.1],
  // The round room, whose porch the council's block fills in.
  gone: [
    {
      outline: [
        [6.2, -2.6],
        [8, -8.3],
        [12, -10.6],
        [17, -10.4],
        [21.2, -7.4],
        [22.2, -2],
        [21, 2.4],
        [18.6, 4.2],
        [9.2, 4.2],
        [6.8, 1.6],
      ],
      high: 5.95,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    const upper = {
      low: new Elevation(b, [36.05, 13.27], [17.5, 12.2]),
      high: new Elevation(b, [35.9, 14.83], [17.3, 13.83]),
      shift: -0.15,
      floor: 2.65,
      band: [5.7, 6.98],
      top: 9.7,
      way: 1,
      ends: [9.65, 19],
    } satisfies Side;

    const south = {
      low: new Elevation(b, [9.15, 11.76], [-18.2, 10.28]),
      high: new Elevation(b, [9, 12.87], [-18.6, 11.47]),
      shift: -0.15,
      floor: 0.4,
      band: [3.3, 4.5],
      top: 7.5,
      way: 1,
      ends: [9.6, 18.8, 27.2],
    } satisfies Side;

    const west = {
      low: new Elevation(b, [-17.78, 10.3], [-16.28, -17]),
      high: new Elevation(b, [-19.25, 10.7], [-17.75, -17]),
      shift: 0.3,
      floor: 0.4,
      band: [3.3, 4.5],
      top: 7.7,
      way: -1,
      ends: [8.4, 17.7],
    } satisfies Side;

    for (const side of [upper, south, west]) green(b, glass, side);

    beds(upper.low, 2.55, [
      [1.2, 4.1],
      [6.3, 9.3],
      [10.6, 13.6],
      [15.7, 18.4],
    ]);
    beds(south.low, 0.95, [
      [1.6, 4],
      [6.1, 9.2],
      [10.9, 13.3],
      [15.3, 18.4],
      [20.1, 22],
      [23.7, 26.8],
    ]);

    road(b, glass);
    back(b, glass);
    wings(b, glass);
    drum(b, glass);
    chimneys(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
