import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import type { Civic } from "./types";

// The Empire on The Parade in Island Bay, a picture theatre of the 1920s and
// one again, with somewhere to eat: dark red and gold, with a boxed bay over
// the canopy between two rounded balconies, a fan of a window in it, and the
// name in lights down a blade.
//
// The council's 2022 model has the walls, the roof and the canopy. It has the
// bay as a plain box as wide as both balconies, which is left out for this
// one, and posts at the canopy's corners, which no photo shows. Where things
// go was measured off the council's aerial photos (2022) and Ballofstring's
// photos of the front and the side on Wikimedia Commons (2020). The lit blade
// and the row of bulbs are off a photo at dusk on Cinema Treasures.
//
// Guessed: how far things stand out, that the bulbs go along the side street's
// end of the canopy as they do the other, and what's behind the fan. The glass
// at the bottom is read by the city's own bake. The back and the north side
// are plain in the council's photos.

const BODY = 0x444444;
const ROUGH = 0x4a4a4a;
const GOLD = 0x868686;
const PALE = 0x929292;
const TILE = 0x3a3a3a;
const LINE = 0x505050;
const DARK = 0x3a3a3a;
const SOFFIT = 0x7a7a7a;
const LAMP_OFF = 0x808080;
const LAMP = 0xffffff;

const DOWN = -1.2;

const around = (u: number, half: number): Span => [u - half, u + half];

/** A flat patch on a wall. */
const patch = (wall: Elevation, [l, r]: Span, [low, high]: Span, v: number) =>
  wall.face(
    [
      [l, low, v],
      [r, low, v],
      [r, high, v],
      [l, high, v],
    ],
    [0, 0, 1]
  );

/** The boxed bay: how far it stands out, and its sides. */
const BOX = 1.42;
const BAY: Span = [4.45, 8.1];
const FOOT = 5.36;
const EAVES = 8.42;

/** Round a balcony from the bay's front corner back to the wall, on plan. */
function curve(side: -1 | 1, radius: number): Span[] {
  const u = side < 0 ? BAY[0] + 0.05 : BAY[1] - 0.05;
  const middle = 1.42 - radius;

  return [
    ...Array.from({ length: 7 }, (_, i): Span => {
      const angle = (Math.PI * i) / 12;

      return [
        u + side * Math.sin(angle) * radius,
        middle + Math.cos(angle) * radius,
      ];
    }),
    [u + side * radius, 0],
  ];
}

/** An upright strip along a line on plan, from one height to another. */
function strip(
  wall: Elevation,
  line: readonly Span[],
  [low, high]: Span,
  side: number
) {
  for (let i = 1; i < line.length; i++) {
    const [[u, v], [x, w]] = [line[i - 1], line[i]];

    wall.face(
      [
        [u, low, v],
        [x, low, w],
        [x, high, w],
        [u, high, v],
      ],
      [side * (v - w), 0, side * (x - u)]
    );
  }
}

/** A flat top or underside, out from the wall to a line. */
const lid = (
  wall: Elevation,
  line: readonly Span[],
  y: number,
  facing: number
) =>
  wall.face(
    line.map(([u, v]) => [u, y, v] as const),
    [0, facing, 0]
  );

/** The bay, the balconies at its sides, and the ledge they stand on. */
function bay(wall: Elevation) {
  const { b } = wall;

  // The wall that the council's box had behind it.
  b.use(BODY);
  patch(wall, [3.9, 9.5], [3.9, 8.62], 0.02);

  // The clipped gable, which leans and would be roofed over by the bake.
  wall.face(
    [
      [-0.36, 7.38, 0.02],
      [14.28, 7.38, 0.02],
      [12.1, 8.52, 0.19],
      [1.3, 8.52, 0.19],
    ],
    [0, 0.1, 1]
  );

  // The eaves over all of it.
  b.use(SOFFIT);
  wall.face(
    [
      [3.6, EAVES, 0],
      [9.44, EAVES, 0],
      [9.44, EAVES, 1.85],
      [3.6, EAVES, 1.85],
    ],
    [0, -1, 0]
  );
  b.use(PALE);
  wall.block([3.6, 9.5], [EAVES, 8.64], 1.88, 0);

  b.use(ROUGH);
  wall.block(BAY, [FOOT, EAVES], BOX, 0, "upright");

  // The ledge: gold, and a little narrower at its foot.
  const edge = [...curve(-1, 1.18).toReversed(), ...curve(1, 1.18)];

  const foot = edge.map(([u, v]): Span => [6.28 + (u - 6.28) * 0.96, v * 0.93]);

  b.use(GOLD);

  for (let i = 1; i < edge.length; i++) {
    const [[u, v], [x, w]] = [edge[i - 1], edge[i]];
    const [[p, q], [s, t]] = [foot[i - 1], foot[i]];

    wall.face(
      [
        [p, 4.8, q],
        [s, 4.8, t],
        [x, 5.12, w],
        [u, 5.12, v],
      ],
      [v - w, -0.2, x - u]
    );
    wall.face(
      [
        [u, 5.12, v],
        [x, 5.12, w],
        [x, FOOT, w],
        [u, FOOT, v],
      ],
      [v - w, 0, x - u]
    );
  }

  lid(wall, foot, 4.8, -1);
  lid(wall, edge, FOOT, 1);

  for (const side of [-1, 1] as const) balcony(wall, side);

  // Three brackets that curl out from the wall under it.
  b.use(GOLD);

  for (const u of [4.68, 6.27, 7.86])
    wall.moulding(around(u, 0.27), [
      [0, 4],
      [0.42, 4],
      [0.62, 4.1],
      [0.9, 4.36],
      [1.12, 4.6],
      [1.18, 4.8],
      [0, 4.8],
    ]);
}

/** A rounded balcony with gold panels, and the south one's wall over it. */
function balcony(wall: Elevation, side: -1 | 1) {
  const { b } = wall;
  const line = curve(side, 1.12);
  const top = curve(side, 1.16);

  b.use(BODY);
  strip(wall, line, [FOOT, 6.3], side);

  // Its back, which shows from the air and from the street's far end.
  strip(wall, curve(side, 1.02), [FOOT, 6.3], -side);
  b.use(GOLD);
  strip(wall, top, [6.26, 6.4], side);
  lid(wall, [...top, ...curve(side, 1.0).toReversed()].slice(0, 9), 6.4, 1);

  const proud = curve(side, 1.135);

  // A panel to each two flats of it.
  for (const [from, to] of [
    [0.25, 1.8],
    [2.2, 3.8],
    [4.2, 5.8],
    [6.15, 6.85],
  ]) {
    const at = (t: number): Span => {
      const i = Math.min(Math.floor(t), proud.length - 2);
      const [p, q] = [proud[i], proud[i + 1]];

      return [p[0] + (q[0] - p[0]) * (t - i), p[1] + (q[1] - p[1]) * (t - i)];
    };

    const middle = Math.round((from + to) / 2);

    strip(wall, [at(from), at(middle), at(to)], [5.5, 6.14], side);
  }

  if (side < 0) {
    // On this side a rounded wall goes on up, with a gold cap.
    b.use(BODY);
    strip(wall, curve(side, 1.0), [6.3, 7.95], side);
    b.use(GOLD);
    strip(wall, curve(side, 1.06), [7.92, 8.08], side);
    lid(wall, [[BAY[0], 0], ...curve(side, 1.06)], 8.08, 1);
    lid(wall, [[BAY[0], 0], ...curve(side, 1.06)], 7.92, -1);

    return;
  }

  // On the other there's a black door out to it.
  b.use(DARK);
  wall.block([8.32, 9.05], [FOOT, 7.7], 0.08);
  b.use(LINE);

  for (let y = 5.6; y < 7.6; y += 0.16)
    patch(wall, [8.4, 8.97], [y, y + 0.03], 0.085);
}

/** Half a wheel of a window, in a gold surround with a keystone. */
function fan(wall: Elevation) {
  const { b } = wall;
  const u = 6.27;
  const sill = 6.86;

  const arc = (half: number, rise: number) =>
    head({ u: around(u, half), y: [sill, sill + rise], rise });

  b.use(DARK, 0x242424);
  wall.face(
    arc(1.02, 0.9).map(([x, y]) => [x, y, BOX + 0.01] as const),
    [0, 0, 1]
  );
  b.use(LINE);

  for (const x of [-0.6, -0.2, 0.2, 0.6])
    patch(
      wall,
      around(u + x, 0.015),
      [sill, sill + 0.88 * Math.sqrt(1 - x ** 2 * 0.95)],
      BOX + 0.02
    );

  b.use(GOLD);
  wall.band(arc(1.02, 0.9), 0.3, BOX + 0.12, BOX);
  wall.block(around(u, 1.5), [sill - 0.16, sill], BOX + 0.17, BOX);
  wall.shape(
    [
      [u - 0.1, sill + 0.86],
      [u + 0.1, sill + 0.86],
      [u + 0.17, sill + 1.32],
      [u - 0.17, sill + 1.32],
    ],
    BOX + 0.18,
    BOX
  );
}

/** The blade: its name down both faces in light, between two rows of bulbs. */
function blade(wall: Elevation) {
  const { b } = wall;
  const u = 6.27;
  const thick = 0.09;
  const span: Span = [BOX, BOX + 0.86];
  const [low, high]: Span = [4.95, 7.8];

  b.use(DARK);
  wall.block(around(u, thick), [low, high], span[1], span[0]);

  for (const face of [
    new Elevation(
      b,
      wall.place(u - thick, span[0]),
      wall.place(u - thick, span[1])
    ),
    new Elevation(
      b,
      wall.place(u + thick, span[1]),
      wall.place(u + thick, span[0])
    ),
  ]) {
    b.use(LAMP_OFF, 0xe8e8e8);

    for (const [i, letter] of [..."EMPIRE"].entries())
      face.letters(
        letter,
        [face.length / 2, high - 0.56 - i * 0.44, 0.02],
        0.36,
        { weight: 0.2, depth: 0.01, flat: true }
      );

    b.use(LAMP_OFF, LAMP);

    for (const x of [0.08, face.length - 0.08])
      for (let y = low + 0.14; y < high - 0.05; y += 0.27)
        patch(face, around(x, 0.026), around(y, 0.026), 0.02);
  }
}

const CANOPY: Span = [3.3, 4.02];
const REACH = 2.8;
const NORTH = 13.54;

/** How far the canopy comes round past the front's south corner. */
const SOUTH = -0.62;

/** A length of the canopy's edge: dark red between two gold lines. */
function fascia(wall: Elevation, [l, r]: Span, v: number, back: number) {
  const { b } = wall;
  const [low, high] = CANOPY;

  b.use(BODY, 0x101010);
  patch(wall, [l, r], [low, high], v);
  b.use(GOLD);
  wall.block([l, r], [low - 0.02, low + 0.07], v + 0.04, back);
  wall.block([l, r], [high - 0.07, high + 0.02], v + 0.04, back);
}

/** The name along the canopy, the first word larger. */
function name(wall: Elevation, u: number, v: number) {
  wall.b.use(GOLD, 0x1c1c1c);
  wall.letters("EMPIRE", [u - 1.74, 3.46, v], 0.42, {
    weight: 0.19,
    depth: 0.02,
    flat: true,
  });
  wall.letters("CINEMA & EATERY", [u + 1.08, 3.46, v], 0.3, {
    weight: 0.19,
    depth: 0.02,
    flat: true,
  });
}

function canopy(wall: Elevation, street: Elevation) {
  const { b } = wall;
  const [low, high] = CANOPY;

  fascia(wall, [SOUTH, NORTH], REACH, REACH - 0.1);

  const north = new Elevation(
    b,
    wall.place(NORTH, REACH),
    wall.place(NORTH, 0)
  );

  fascia(north, [0, north.length], 0, -0.1);

  // Along the side street it's a board on the wall as far as the shop goes.
  const corner = street.length;
  const out = 0.22;

  fascia(street, [22, corner + REACH], out, 0);
  b.use(BODY);
  street.block([21.96, 22], [low, high], out, 0);

  // The bit past the corner, that the block's own canopy hasn't got.
  for (const [y, facing] of [
    [low, -1],
    [high, 1],
  ]) {
    b.use(facing > 0 ? PALE : SOFFIT, facing > 0 ? 0 : 0x343434);
    wall.face(
      [
        [facing > 0 ? 0.1 : NORTH, y, 0],
        [SOUTH, y, 0],
        [SOUTH, y, REACH],
        [facing > 0 ? 0.1 : NORTH, y, REACH],
      ],
      [0, facing, 0]
    );
  }

  name(wall, 6.1, REACH + 0.01);
  name(street, 31.3, out + 0.01);

  // Bulbs hang all along its lower edge.
  b.use(LAMP_OFF, LAMP);

  const row = (edge: Elevation, [l, r]: Span, v: number) => {
    const count = Math.round((r - l) / 0.45);

    for (let i = 0; i <= count; i++)
      edge.block(
        around(l + ((r - l) * i) / count, 0.035),
        [low - 0.1, low - 0.02],
        v,
        v - 0.07,
        "hung"
      );
  };

  row(wall, [SOUTH + 0.1, NORTH - 0.1], REACH - 0.02);
  row(north, [0.45, north.length - 0.2], -0.03);
  row(street, [corner + 0.3, corner + REACH - 0.4], out - 0.03);
}

/** The bottom of the front: a window each side of a deep way in. */
function street(wall: Elevation) {
  const { b } = wall;
  const v = 0.3;

  const windows: Span[] = [
    [0.5, 3.12],
    [9.72, 12.62],
  ];

  const recess: Span = [3.8, 8.9];
  const top = CANOPY[0];

  b.use(BODY, 0x0c0c0c);
  wall.skin([-0.4, 13.45], [DOWN, top], v, [
    ...windows.map((u): Opening => ({ u, y: [DOWN, 2.94] })),
    { u: recess, y: [DOWN, 3.08] },
  ]);
  wall.face(
    [
      [-0.4, DOWN, 0],
      [-0.4, DOWN, v],
      [-0.4, top, v],
      [-0.4, top, 0],
    ],
    [-1, 0, 0]
  );
  wall.face(
    [
      [13.45, DOWN, 0],
      [13.45, DOWN, v],
      [13.45, top, v],
      [13.45, top, 0],
    ],
    [1, 0, 0]
  );

  for (const [i, span] of windows.entries())
    shopWindow(wall, span, 0.92, i * 2);

  b.use(GOLD, 0x141414);
  wall.block([4.42, 4.95], [DOWN, 3.08], 0.16, 0, "upright");
  wall.block([7.95, 8.42], [DOWN, 3.08], 0.16, 0, "upright");

  // The doors' black frames, four panes up each leaf.
  b.use(DARK);

  const [l, r]: Span = [5.2, 7.58];
  const middle = (l + r) / 2;

  wall.block([l, r], [2.6, 2.74], 0.12);

  for (const [u, half] of [
    [l + 0.06, 0.06],
    [middle, 0.09],
    [r - 0.06, 0.06],
  ])
    wall.block(around(u, half), [DOWN, 2.7], 0.12, 0, "upright");

  for (const y of [0.32, 0.9, 1.48, 2.05])
    wall.block([l, r], [y - (y < 0.5 ? 0.6 : 0), y + 0.05], 0.09);

  for (const u of [(l + middle) / 2, (r + middle) / 2])
    patch(wall, around(u, 0.025), [0.32, 2.65], 0.085);
}

/** Tiles under a shop window, its black frame, and `more` panes in its foot. */
function shopWindow(wall: Elevation, span: Span, sill: number, more: number) {
  const { b } = wall;
  const [l, r] = span;

  b.use(TILE);
  wall.block(span, [DOWN, sill], 0.18);
  b.use(LINE);

  for (let y = -0.12; y < sill - 0.05; y += 0.16)
    patch(wall, span, [y, y + 0.015], 0.186);

  b.use(DARK);
  wall.block(span, [2.86, 2.95], 0.14, 0, "hung");
  wall.block(span, [2.16, 2.23], 0.12);

  for (const u of [l + 0.04, r - 0.04])
    wall.block(around(u, 0.04), [sill, 2.95], 0.12, 0, "upright");

  for (let i = 1; i <= more; i++)
    wall.block(
      around(l + ((r - l) * i) / (more + 1), 0.035),
      [sill, 2.2],
      0.11,
      0,
      "upright"
    );
}

/** The long wall on the side street: gold strips, lanterns, and two windows. */
function sideStreet(wall: Elevation) {
  const { b } = wall;

  for (const u of [8.05, 14.85, 21.15]) {
    b.use(GOLD);
    wall.block(around(u, 0.2), [DOWN, 7], 0.12, 0, "upright");

    // A lantern on an iron arm, beside it.
    const at = u - 0.42;

    b.use(DARK);
    wall.block(around(at, 0.03), [3.02, 3.08], 0.42);
    wall.block(around(at, 0.09), [3.02, 3.14], 0.46, 0.28);
    wall.block(around(at, 0.12), [3.62, 3.72], 0.49, 0.25);
    b.use(LAMP_OFF, LAMP);
    wall.block(around(at, 0.09), [3.14, 3.62], 0.45, 0.29, "upright");
  }

  b.use(GOLD);
  wall.block([10.65, 11.85], [2.15, 2.3], 0.18);
  b.use(BODY);
  wall.block([1.85, 22], [DOWN, 0.05], 0.05);

  for (const span of [
    [22.6, 25.8],
    [27.5, 30.6],
  ] satisfies Span[]) {
    shopWindow(wall, span, 0.66, 0);
    b.use(BODY);

    for (const u of [span[0] - 0.12, span[1] + 0.12])
      wall.block(around(u, 0.12), [DOWN, 3.28], 0.2, 0, "upright");

    wall.block([span[0], span[1]], [2.95, 3.28], 0.2, 0, "hung");
  }

  b.use(PALE);
  wall.block([1.8, 31.85], [6.96, 7.2], 0.5, 0.36);
}

const FRONT = [
  [4.12, 8.41],
  [8.24, -4.44],
] satisfies [Place, Place];

const plan = new Elevation(new ModelBuilder(), ...FRONT);

/** A box on the front's own plan. */
const box = ([l, r]: Span, [back, out]: Span) => [
  plan.place(l, back),
  plan.place(r, back),
  plan.place(r, out),
  plan.place(l, out),
];

export const empireCinema: Civic = {
  id: "empireCinema",
  name: "Empire Cinema & Eatery",
  osm: 326501733,
  site: [1748307.2, 5422309.9, 4.3],
  gone: [
    { outline: box([3.8, 9.7], [-0.05, 2.2]), high: 8.63 },
    { outline: box([-0.05, 0.5], [2.2, 2.68]), high: 3.5 },
    { outline: box([13, 13.45], [2.2, 2.68]), high: 3.5 },
  ],
  create: () => {
    const b = new ModelBuilder();
    const wall = new Elevation(b, ...FRONT);
    const side = new Elevation(b, [-25.9, -0.86], [3.97, 8.81]);

    bay(wall);
    fan(wall);
    blade(wall);
    canopy(wall, side);
    street(wall);
    sideStreet(side);

    // The broad pale eaves round the clipped gable.
    b.use(PALE);
    wall.band(
      [
        [-0.84, 6.98],
        [1.55, 8.5],
        [11.85, 8.5],
        [14.32, 6.98],
      ],
      0.26,
      0.3,
      0
    );

    return { solid: b.build() };
  },
};
