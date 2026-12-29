import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The New Zealand Portrait Gallery in Shed 11, Queens Wharf, the harbour
// board's brick store of 1905: its arched doors under scrolled gables, the
// arches between them, its windows, and the glass and vents of its lantern.
//
// The council's 2022 model has the walls and roofs, which are plain. The wharf
// side and the entrance are measured against it off photos on Wikimedia
// Commons: Tony Hisgett's of the corner (2016), and ones of the wharf side
// from 2021 and 2023. The vents are where the council's 2025 aerial photo has
// them. The quayside's a guess: it's a copy of the wharf side, as it is on
// Shed 13, the twin next door, in elphix's photos (2021). So's the south end,
// from the end of Shed 13. A bus shelter hides the right of the entrance's end.

const BRICK = 0x4a4a4a;
const RECESS = 0x424242;
const TRIM = 0xaeaeae;
const COVE = 0xa2a2a2;
const DOOR = 0x3a3a3a;
const SASH = 0x3a3a3a;
const STEEL = 0x3c3c3c;
const PANE = 0x5c5c5c;
const LETTER = 0xd0d0d0;
const LAMP = 0xffffff;
const LAMP_OFF = 0x808080;

const DOWN = -1.2;
const FACE = 0.28;

/** The backs of the arches, and what's set in them. */
const BACK = 0.04;

/** Up the wall: where the recesses start, the caps of the piers, the frieze. */
const LEDGE = 1.1;
const CAP: Span = [3.76, 4.14];
const FRIEZE: Span = [5.86, 6.98];

const around = (u: number, half: number): Span => [u - half, u + half];

const recess = (u: number, half: number, top = 4.92, rise = 0.46): Opening => ({
  u: around(u, half),
  y: [LEDGE - 0.24, top],
  rise,
});

const doorway = (u: number, rise = 0.78): Opening => ({
  u: around(u, 1.42),
  y: [DOWN, 4.34],
  rise,
});

function back(wall: Elevation, { u: [l, r], y: [low, high] }: Opening) {
  wall.face(
    [
      [l, low, BACK],
      [r, low, BACK],
      [r, high, BACK],
      [l, high, BACK],
    ],
    [0, 0, 1]
  );
}

/** A band round the piers, at the feet of the arches. */
function cap(wall: Elevation, span: Span) {
  wall.b.use(TRIM);
  wall.moulding(span, [
    [BACK, CAP[0]],
    [FACE + 0.08, CAP[0]],
    [FACE + 0.08, CAP[1] - 0.1],
    [FACE + 0.15, CAP[1] - 0.06],
    [FACE + 0.15, CAP[1]],
    [BACK, CAP[1]],
  ]);
}

/** A recess's brick back, and its sloping sill. */
function blind(wall: Elevation, hole: Opening) {
  wall.b.use(RECESS);
  back(wall, hole);
  wall.b.use(TRIM);
  wall.moulding(hole.u, [
    [FACE + 0.02, LEDGE - 0.26],
    [FACE + 0.05, LEDGE - 0.24],
    [FACE + 0.05, LEDGE - 0.18],
    [BACK, LEDGE + 0.06],
  ]);
}

/** A window in a recess: its frame with an arched head, on a deep sill. */
function window(wall: Elevation, glass: PaneBuilder, u: number) {
  const { b } = wall;
  const hole: Opening = { u: around(u, 0.52), y: [1.5, 4.14], rise: 0.2 };

  b.use(TRIM);
  wall.surround(hole, 0.32, 0.24, BACK);
  wall.block(around(u, 0.98), [1.34, 1.5], FACE + 0.08, BACK);
  wall.glaze(glass, hole, {
    v: 0.12,
    across: 2,
    rise: 0.62,
    lit: 1,
    glow: 0x60,
  });
  b.use(SASH);
  wall.block(around(u, 0.52), [3.3, 3.44], 0.17, 0.08);
}

/** The scrolled gable over a door, and the arch moulding under it. */
function crest(wall: Elevation, door: Opening) {
  const { b } = wall;
  const middle = (door.u[0] + door.u[1]) / 2;
  const front = FACE + 0.12;
  const arch = head(door);

  // Half its outline, from the outside in, and what's under that.
  const outline: Span[] = [
    [2.62, 4.62],
    [2.46, 4.92],
    [2.46, 5.2],
    [1.8, 5.22],
    [1.1, 5.44],
    [0.5, 5.74],
    [0, 5.8],
  ];

  const under = (u: number) => {
    for (let i = 1; i < arch.length; i++) {
      const [p, q] = [arch[i - 1], arch[i]];

      if (u >= p[0] && u <= q[0])
        return p[1] + ((u - p[0]) / (q[0] - p[0])) * (q[1] - p[1]);
    }

    return CAP[0];
  };

  // Every place along where either line turns.
  const places = [
    ...new Set([
      ...outline.flatMap(([u]) => [middle - u, middle + u]),
      ...arch.map(([u]) => u),
    ]),
  ].toSorted((p, q) => p - q);

  const over = (u: number) => {
    const off = Math.abs(u - middle);

    for (let i = 1; i < outline.length; i++) {
      const [p, q] = [outline[i - 1], outline[i]];

      if (off <= p[0] + 1e-6 && off >= q[0] - 1e-6 && p[0] > q[0])
        return p[1] + ((p[0] - off) / (p[0] - q[0])) * (q[1] - p[1]);
    }

    return outline[0][1];
  };

  b.use(TRIM);

  for (let i = 1; i < places.length; i++) {
    const [l, r] = [places[i - 1], places[i]];

    if (r - l < 1e-6) continue;

    // Just inside each, as the arch's foot is a step.
    const [p, q] = [l + 1e-5, r - 1e-5];

    wall.face(
      [
        [l, under(p), front],
        [r, under(q), front],
        [r, over(q), front],
        [l, over(p), front],
      ],
      [0, 0, 1]
    );
  }

  const top = [
    ...outline.map(([u, y]): Span => [middle - u, y]),
    ...outline
      .slice(0, -1)
      .reverse()
      .map(([u, y]): Span => [middle + u, y]),
  ];

  wall.band(top, 0.1, front + 0.1, FACE, false);
  wall.surround(
    { ...door, y: [arch[0][1] - 0.02, door.y[1]] },
    0.14,
    front + 0.06,
    BACK
  );

  for (const side of [-1, 1]) {
    wall.disc(middle + side * 2.4, 4.42, 0.26, front + 0.05, {
      sides: 8,
      back: front,
    });
    wall.block(
      around(middle + side * 2.62, 0.02),
      [CAP[1], 4.62],
      front,
      FACE,
      "upright"
    );
  }

  // The keystone, and the block on top.
  wall.shape(
    [
      [middle - 0.15, 4.3],
      [middle + 0.15, 4.3],
      [middle + 0.25, 5.05],
      [middle - 0.25, 5.05],
    ],
    front + 0.14,
    front
  );
  wall.block(around(middle, 0.33), [5.05, 5.17], front + 0.2, front);
  wall.block(around(middle, 0.4), [5.76, 5.94], front + 0.18, FACE);
}

/** A stone that kept carts off the corner of a door. */
function bollard(wall: Elevation, u: number, v: number) {
  const { b } = wall;
  const ground = -0.1;

  const square = (half: number, y: number) =>
    [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ].map(([du, dv]) => wall.at([u + du, y, v + dv]));

  b.use(TRIM);
  b.loft([
    square(0.2, ground),
    square(0.13, ground + 0.92),
    square(0.05, ground + 1),
  ]);
}

/** A lamp on an arm. */
function lamp(wall: Elevation, u: number) {
  const { b } = wall;
  b.use(STEEL);
  wall.block(around(u, 0.02), [4.88, 4.92], FACE + 0.57, FACE);
  wall.block(around(u, 0.15), [4.76, 4.88], FACE + 0.72, FACE + 0.42);
  b.use(LAMP_OFF, LAMP);
  wall.block(around(u, 0.09), [4.7, 4.76], FACE + 0.66, FACE + 0.48);
}

/** The cove under the eaves, on its moulding. */
function frieze(wall: Elevation) {
  wall.b.use(COVE);
  wall.moulding(
    [-FACE, wall.length + FACE],
    [
      [0, FRIEZE[0]],
      [FACE + 0.08, FRIEZE[0]],
      [FACE + 0.16, FRIEZE[0] + 0.12],
      [FACE + 0.08, FRIEZE[0] + 0.17],
      [FACE + 0.1, FRIEZE[0] + 0.5],
      [FACE + 0.36, FRIEZE[1]],
    ]
  );
}

/** One of the long sides, the same from either end. */
function long(wall: Elevation, glass: PaneBuilder, bollards: boolean) {
  const { b, length } = wall;
  const both = (...from: number[]) => from.flatMap((d) => [d, length - d]);

  const doors = both(8.3, 21).map((u) => doorway(u));
  const windows = both(3.55).map((u) => recess(u, 1.1));

  const blinds = [
    ...both(1.15).map((u) => recess(u, 0.52, 4.7, 0.5)),
    ...both(13.4, 16.1).map((u) => recess(u, 1.05)),
    recess(length / 2, 1.05),
    ...doors.flatMap(({ u }) =>
      [u[0] - 1, u[1] + 1].map((at) => ({
        u: around(at, 0.27),
        y: [LEDGE - 0.24, CAP[0] + 0.02] as const,
      }))
    ),
  ];

  b.use(BRICK);
  wall.skin(
    [-FACE, length + FACE],
    [DOWN, FRIEZE[0]],
    FACE,
    [...doors, ...windows, ...blinds],
    BACK - 0.02
  );

  for (const hole of blinds) blind(wall, hole);

  windows.forEach((hole) => {
    blind(wall, hole);
    window(wall, glass, (hole.u[0] + hole.u[1]) / 2);
  });

  for (const door of doors) {
    b.use(DOOR);
    back(wall, door);
    crest(wall, door);

    for (const side of [
      [door.u[0] - 2.2, door.u[0]],
      [door.u[1], door.u[1] + 2.2],
    ] as const)
      cap(wall, side);

    if (!bollards) continue;
    bollard(wall, door.u[0] - 0.1, FACE + 0.2);
    bollard(wall, door.u[1] + 0.1, FACE + 0.2);
  }

  for (const d of [-FACE, length + FACE])
    cap(wall, d < 0 ? [d, 2.42] : [length - 2.42, d]);

  for (const u of both(14.75)) {
    cap(wall, around(u, 0.3));
    lamp(wall, u);
  }
}

/** One of the ends: a glass door between a window and another arch. */
function end(wall: Elevation, glass: PaneBuilder, entrance: boolean) {
  const { b, length } = wall;
  const middle = length / 2;
  const door = doorway(middle, 0.5);
  const holes = [recess(1.95, 1.25), recess(length - 1.95, 1.25)];

  b.use(BRICK);
  wall.skin(
    [-FACE, length + FACE],
    [DOWN, FRIEZE[0]],
    FACE,
    [door, ...holes],
    BACK - 0.02
  );

  for (const hole of holes) blind(wall, hole);
  window(wall, glass, entrance ? 1.95 : length - 1.95);

  for (const span of [
    [-FACE, 0.68],
    [3.22, door.u[0]],
    [door.u[1], length - 3.22],
    [length - 0.68, length + FACE],
  ] as const)
    cap(wall, span);

  // The hood over the arch, and its keystone up to the frieze.
  b.use(TRIM);
  wall.band(
    head({ u: around(middle, 2), y: [0, 4.86], rise: 0.5 }),
    0.15,
    FACE + 0.16,
    FACE
  );
  wall.shape(
    [
      [middle - 0.17, 4.36],
      [middle + 0.17, 4.36],
      [middle + 0.27, 5.12],
      [middle - 0.27, 5.12],
    ],
    FACE + 0.26,
    FACE
  );
  wall.block(around(middle, 0.38), [5.12, 5.24], FACE + 0.32, FACE);
  wall.shape(
    [
      [middle - 0.55, 5.24],
      [middle + 0.55, 5.24],
      [middle + 0.24, 5.78],
      [middle - 0.24, 5.78],
    ],
    FACE + 0.18,
    FACE
  );
  wall.block(around(middle, 0.3), [5.74, 5.9], FACE + 0.26, FACE);

  if (!entrance) {
    b.use(DOOR);
    back(wall, door);

    return;
  }

  const lit = { lit: 1, glow: 0xb0, v: 0.13 };
  wall.glaze(glass, { u: door.u, y: [DOWN, 2.52] }, { ...lit, across: 4 });
  wall.glaze(glass, { u: door.u, y: [2.66, 4.34] }, { ...lit, across: 2 });

  b.use(STEEL);
  wall.block([door.u[0] - 0.12, door.u[1] + 0.55], [2.52, 2.66], 1.5, 0.05);

  b.use(LETTER, 0x9a9a9a);
  wall.letters("NEW ZEALAND", [middle, 3.4, 0.17], 0.22, {
    depth: 0.02,
    flat: true,
  });
  wall.letters("PORTRAIT GALLERY", [middle, 3.06, 0.17], 0.22, {
    depth: 0.02,
    flat: true,
  });

  for (const u of [door.u[0] - 0.1, door.u[1] + 0.1])
    bollard(wall, u, FACE + 0.2);
}

/** The lantern's glass, leaning in, and its bars. */
function lantern(wall: Elevation, inset: number) {
  const { b, length } = wall;
  const [low, high] = [9.72, 11.56];

  // It leans in by so much for each metre up.
  const lean = (y: number) => 0.06 - (y - 9.7) * 0.45;

  const spot = (u: number, y: number, out = 0) =>
    [u, y, lean(y) + out] as const;

  const shift = ((high - low) / 1.9) * inset;

  b.use(PANE, 0x1a1a1a);
  wall.face(
    [
      spot(0, low),
      spot(length, low),
      spot(length - shift, high),
      spot(shift, high),
    ],
    [0, 0.4, 1]
  );
  b.use(TRIM);

  const bars = Math.round(length / 0.92);

  for (let i = 0; i <= bars; i++) {
    const u = (length * i) / bars;
    const k = shift * (1 - (2 * i) / bars);
    const wide = i % 6 === 0 ? 0.09 : 0.045;

    wall.face(
      [
        spot(u - wide, low, 0.03),
        spot(u + wide, low, 0.03),
        spot(u + k + wide, high, 0.03),
        spot(u + k - wide, high, 0.03),
      ],
      [0, 0.4, 1]
    );
  }
}

/** A vent on the lantern: a drum on its side, on a tapered foot. */
function vent(wall: Elevation, u: number) {
  const { b } = wall;

  const round = [
    [-0.75, 10.35],
    [0.62, 10.35],
    [0.62, 10.75],
    [0.42, 11.12],
    [0.05, 11.3],
    [-0.75, 11.3],
  ];

  b.use(TRIM);
  b.loft([
    round.map(([v, y]) => wall.at([u - 0.75, y, v])),
    round.map(([v, y]) => wall.at([u + 0.75, y, v])),
  ]);
  wall.shape(
    [
      [u - 0.3, 9.75],
      [u + 0.3, 9.75],
      [u + 0.62, 10.35],
      [u - 0.62, 10.35],
    ],
    0.2,
    -0.2
  );
}

export const portraitGallery: Civic = {
  id: "portrait-gallery",
  name: "New Zealand Portrait Gallery",
  osm: 153924615,
  site: [1748908, 5428235.1, 2],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // Each as it's seen from outside, left to right.
    const wharf = new Elevation(b, [-4, 24.3], [17.6, -23.1]);
    const north = new Elevation(b, [17.6, -23.1], [8.1, -27.4]);
    const quay = new Elevation(b, [8.1, -27.4], [-13.4, 19.9]);
    const south = new Elevation(b, [-13.4, 19.9], [-4, 24.3]);

    long(wharf, glass, true);
    long(quay, glass, false);
    end(north, glass, true);
    end(south, glass, false);

    for (const wall of [wharf, north, quay, south]) frieze(wall);

    // What's on the wharf side alone: the gallery's name on a door, and the
    // shed's number and the harbour board's badge between the next arches.
    const { length } = wharf;
    const door = length - 21;
    b.use(LETTER);

    for (const [text, y, size] of [
      ["NEW ZEALAND", 2.72, 0.25],
      ["PORTRAIT", 2.26, 0.36],
      ["GALLERY", 1.8, 0.36],
    ] as const)
      wharf.letters(text, [door, y, BACK], size, { depth: 0.02, flat: true });

    wharf.disc(length - 13.5, 4.42, 0.3, BACK + 0.03);
    b.use(DOOR);
    wharf.letters("11", [length - 13.5, 4.3, BACK + 0.03], 0.24, {
      depth: 0.02,
      flat: true,
    });
    b.use(LETTER);
    wharf.disc(length - 14.75, 5.24, 0.34, FACE + 0.03);
    b.use(0x868686);
    wharf.disc(length - 14.75, 5.24, 0.28, FACE + 0.05);

    const east = new Elevation(b, [-5.4, 20.9], [14, -21.9]);

    lantern(east, 1.1);
    lantern(new Elevation(b, [14, -21.9], [9.1, -24.1]), 0.95);
    lantern(new Elevation(b, [9.1, -24.1], [-10.3, 18.6]), 1.1);
    lantern(new Elevation(b, [-10.3, 18.6], [-5.4, 20.9]), 0.95);

    for (const share of [0.056, 0.215, 0.489, 0.765, 0.937])
      vent(east, east.length * (1 - share));

    return { solid: b.build(), glass: glass.build() };
  },
};
