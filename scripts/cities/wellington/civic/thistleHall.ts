import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Thistle Hall on the corner of Cuba and Arthur Streets, once a grocer's
// and tea store, with a hall upstairs: its windows under flat arches with
// keystones, the brick between them, the pilasters along Arthur Street, the
// bands and cornice round both, its shopfronts, and the thistle on its back.
//
// The council's 2022 model has the walls, parapet and roof, all plain. The
// paint, with dark bands, pale pilasters and one bright red bay, is off the
// hall's own photos of the corner (2016) and of Arthur Street and the back
// (Johanna Sanders, 2007), and one of the whole corner on Cvent's page for it
// (2010s). The windows and shopfronts are off a photo square on to the front
// from the hall's website (about 2000), and the bays of Arthur Street and the
// steel on the back wall off the council's own photos of 2022.
//
// The first window upstairs was half filled in until the 2010s: it's whole in
// 2016, and here. How deep anything is is a guess, and so is where the way in on
// Arthur Street is set back to. The web address on the corner's sign is left
// off, being too small to read.

const CREAM = 0xcacaca;
const PALE = 0xb8b8b8;
const SAGE = 0x929292;
const BRICK = 0x646464;
const BAND = 0x464646;

/** The bay that's painted bright red. */
const RED = 0x525252;
const FRAME = 0x868686;
const DOOR = 0x3c3c3c;
const VOID = 0x343434;

const DOWN = -1.3;
const FACE = 0.2;
const PROUD = 0.32;

/** Up the wall: the shops' fascia, the band under the windows, the cornice. */
const FASCIA: Span = [3.1, 3.92];
const SILL = 4.74;
const IMPOST: Span = [6.12, 6.26];
const CORNICE: Span = [7.06, 7.46];
const TOP = 9.1;

const around = (u: number, half: number): Span => [u - half, u + half];

const arched = (u: number): Opening => ({
  u: around(u, 0.42),
  y: [SILL, 6.78],
  rise: 0.16,
});

/** The mouldings that go round both sides. */
function bands(wall: Elevation, [l, r]: Span, fine: boolean) {
  wall.b.use(BAND);
  wall.moulding(
    [l, r],
    [
      [0.02, FASCIA[1] - 0.28],
      [PROUD, FASCIA[1] - 0.28],
      [PROUD + 0.05, FASCIA[1] - 0.16],
      [PROUD + 0.16, FASCIA[1] - 0.08],
      [PROUD + 0.16, FASCIA[1]],
      [0.02, FASCIA[1] + 0.04],
    ]
  );
  wall.moulding(
    [l, r],
    [
      [0.02, SILL - 0.16],
      [PROUD, SILL - 0.16],
      [PROUD + 0.1, SILL - 0.08],
      [PROUD + 0.1, SILL],
      [0.02, SILL],
    ]
  );
  wall.moulding(
    [l, r],
    fine
      ? [
          [0.02, CORNICE[0]],
          [PROUD, CORNICE[0]],
          [PROUD + 0.05, CORNICE[0] + 0.14],
          [PROUD + 0.24, CORNICE[0] + 0.26],
          [PROUD + 0.24, CORNICE[1]],
          [0.02, CORNICE[1] + 0.04],
        ]
      : [
          [0.02, CORNICE[0] + 0.02],
          [PROUD - 0.06, CORNICE[0] + 0.02],
          [PROUD + 0.06, CORNICE[0] + 0.18],
          [PROUD + 0.06, CORNICE[0] + 0.26],
          [0.02, CORNICE[0] + 0.28],
        ]
  );
}

/** The parapet over some of a wall. */
function parapet(wall: Elevation, span: Span, tone: number) {
  wall.b.use(tone);
  wall.block(span, [CORNICE[1], TOP + 0.04], FACE - 0.06, -0.26);
}

/** A window with a moulded arch over it, and a keystone up to the cornice. */
function dressed(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  const { b } = wall;
  const middle = (hole.u[0] + hole.u[1]) / 2;
  const [, top] = hole.y;

  const over: Opening = {
    ...hole,
    u: [hole.u[0] - 0.01, hole.u[1] + 0.01],
    y: [IMPOST[1], top],
  };

  b.use(SAGE);
  wall.surround(over, 0.24, FACE + 0.12, FACE);

  // Its jambs, painted, under the band the arch stands on.
  for (const [u, side] of [
    [hole.u[0], -1],
    [hole.u[1], 1],
  ]) {
    const jamb: Span = side < 0 ? [u - 0.16, u] : [u, u + 0.16];

    wall.block(jamb, [SILL, IMPOST[0]], FACE + 0.03, FACE, "upright");
  }

  b.use(CREAM);
  wall.shape(
    [
      [middle - 0.11, top - 0.04],
      [middle + 0.11, top - 0.04],
      [middle + 0.17, CORNICE[0]],
      [middle - 0.17, CORNICE[0]],
    ],
    FACE + 0.2,
    FACE
  );
  pane(wall, glass, hole);
}

/** The glass in one of upstairs' windows, and the bar across it. */
function pane(wall: Elevation, glass: PaneBuilder, hole: Opening) {
  wall.glaze(glass, hole, { v: 0.1, across: 2, rise: 0.72, lit: 0.8 });
  wall.b.use(FRAME);
  wall.block(hole.u, [5.86, 5.98], 0.15, 0.06);
}

/** The band the arches stand on, between the windows. */
function imposts(wall: Elevation, [l, r]: Span, holes: Opening[]) {
  wall.b.use(BAND);

  const edges = [l, ...holes.flatMap(({ u }) => [...u]), r];

  for (let i = 0; i < edges.length; i += 2)
    wall.block([edges[i], edges[i + 1]], IMPOST, FACE + 0.12, FACE - 0.1);
}

/** Bars up a shop window, and across it under its top lights. */
function shopWindow(
  wall: Elevation,
  glass: PaneBuilder,
  hole: Opening,
  panes: number
) {
  const { b } = wall;
  const [low, high] = hole.y;
  const lit = { v: 0.1, lit: 1, glow: 0xa0 };

  wall.glaze(glass, { u: hole.u, y: [low, 2.34] }, { ...lit, across: panes });
  wall.glaze(
    glass,
    { u: hole.u, y: [2.44, high] },
    { ...lit, across: panes * 2, seed: hole.u[0] }
  );
  b.use(FRAME);
  wall.block(hole.u, [2.34, 2.44], 0.2, 0.04);
  wall.block(hole.u, [low - 0.08, low], FACE + 0.05, 0.04);
}

/** A doorway set back in the dark, with its door. */
function porch(wall: Elevation, { u, y }: Opening, door: Span) {
  const { b } = wall;

  b.use(VOID, 0x4a4a4a);
  wall.face(
    [
      [u[0], y[0], 0.05],
      [u[1], y[0], 0.05],
      [u[1], y[1], 0.05],
      [u[0], y[1], 0.05],
    ],
    [0, 0, 1]
  );
  b.use(DOOR, 0x101010);
  wall.block(door, [y[0], 2.2], 0.08, 0.05);
}

/** A shop's pier: a plinth, a shaft and a dark cap. */
function pier(wall: Elevation, [l, r]: Span) {
  wall.b.use(CREAM);
  wall.block([l, r], [DOWN, FASCIA[0]], PROUD, 0.02, "upright");
  wall.block([l - 0.03, r + 0.03], [DOWN, 0.25], PROUD + 0.06, 0.02);
  wall.b.use(BAND);
  wall.block(
    [l - 0.04, r + 0.04],
    [FASCIA[0] - 0.16, FASCIA[0]],
    PROUD + 0.07,
    0.02
  );
}

/** The front on Cuba Street. */
function front(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const middle: Span = [3.95, length - 3.95];
  const windows = [1.5, 3.03, 4.88, 6.4, 8.26, 9.79].map(arched);

  b.use(BRICK);
  wall.skin([0, length], [SILL, CORNICE[0]], FACE, windows, 0.02);

  for (const hole of windows) dressed(wall, glass, hole);
  imposts(wall, [0, length], windows);

  // The middle two's bay is painted, all round them.
  b.use(RED);
  const [left, right] = [windows[2].u, windows[3].u];

  for (const span of [
    [middle[0], left[0] - 0.16],
    [left[1] + 0.16, right[0] - 0.16],
    [right[1] + 0.16, middle[1]],
  ] as const) {
    wall.block(span, [SILL, IMPOST[0]], FACE + 0.03, FACE, "upright");
    wall.block(span, [IMPOST[1], CORNICE[0]], FACE + 0.03, FACE, "upright");
  }

  for (const hole of [left, right])
    wall.block(
      [hole[0] - 0.17, hole[1] + 0.17],
      [7, CORNICE[0]],
      FACE + 0.03,
      FACE,
      "upright"
    );

  // Under the windows, with two panels.
  b.use(SAGE);
  wall.block([0, length], [FASCIA[1], SILL - 0.16], FACE, 0.02, "upright");
  b.use(RED);
  wall.block(middle, [FASCIA[1], SILL - 0.16], FACE + 0.06, FACE, "upright");
  b.use(BAND);

  for (const [l, r] of [left, right])
    wall.surround(
      { u: [l - 0.02, r + 0.02], y: [4.12, 4.4] },
      0.06,
      FACE + 0.1,
      FACE + 0.06
    );

  b.use(CREAM);

  for (const span of [
    [-PROUD, 0.5],
    [length - 0.5, length],
  ] as const) {
    wall.block(span, [FASCIA[1], CORNICE[0]], PROUD, 0.02, "upright");
    wall.block(span, [FASCIA[0], FASCIA[1] - 0.28], PROUD + 0.04, 0.02);
    wall.block(span, [CORNICE[1], CORNICE[1] + 0.22], PROUD - 0.04, 0.02);
  }

  // The shops, and the way up to the hall at the right.
  const shops: [Opening, number][] = [
    [{ u: [0.6, 1.95], y: [0.12, FASCIA[0]] }, 1],
    [{ u: [3.15, 5.88], y: [0.12, FASCIA[0]] }, 2],
    [{ u: [6.68, 9.62], y: [0.2, FASCIA[0]] }, 2],
  ];

  const shopDoor: Opening = { u: [2.08, 3.02], y: [DOWN, FASCIA[0]] };
  const hallDoor: Opening = { u: [9.76, 10.72], y: [DOWN, FASCIA[0]] };

  b.use(SAGE);
  wall.skin(
    [0, length],
    [DOWN, FASCIA[0]],
    FACE,
    [...shops.map(([hole]) => hole), shopDoor, hallDoor],
    0.02
  );
  wall.block([0, length], FASCIA, PROUD - 0.04, 0.02, "upright");

  for (const [hole, panes] of shops) shopWindow(wall, glass, hole, panes);
  porch(wall, shopDoor, [2.3, 2.98]);
  porch(wall, hallDoor, [9.84, 10.64]);

  for (const span of [
    [-PROUD, 0.55],
    [5.98, 6.58],
    [length - 0.55, length - 0.02],
  ] as const)
    pier(wall, span);
}

/** The side on Arthur Street, in six bays, the last of them like the front. */
function side(wall: Elevation, glass: PaneBuilder) {
  const { b, length } = wall;
  const off = (d: number) => length - d;

  // Pilasters and windows, by how far they are from the corner.
  const pilasters = [3.3, 6.5, 9.7, 13, 16.3, 19.8];
  const last = off(pilasters[0]);
  const upper = [4.9, 8.1, 11.35, 14.65, 18].map((d) => arched(off(d)));
  const corner = arched(off(1.8));

  /** An arched doorway, with a light over its door. */
  const low: Opening = {
    u: around(off(11.4), 0.46),
    y: [DOWN, 2.95],
    rise: 0.16,
  };

  /** The way in, as wide as its bay, and its door at the right of it. */
  const way: Opening = { u: [0.62, 3.58], y: [DOWN, 3.02] };
  const shop: Opening = { u: [off(2.94), off(0.62)], y: [0.5, 2.94] };

  // Every other bay's paler, from the parapet to the ground.
  const edges = [0, ...pilasters.slice(0, 5).map(off).reverse()];

  edges.slice(1).forEach((r, i) => {
    const span: Span = [edges[i], r];
    const tone = i % 2 ? PALE : SAGE;

    b.use(tone);
    wall.skin(span, [SILL, CORNICE[0]], FACE, [upper[4 - i]], 0.02);
    wall.block(span, [FASCIA[1], SILL - 0.16], FACE, 0.02, "upright");
    wall.skin(
      span,
      [DOWN, FASCIA[1] - 0.28],
      FACE,
      i === 0 ? [way] : i === 2 ? [low] : [],
      0.02
    );
    parapet(wall, span, tone);
  });

  b.use(SAGE);
  wall.skin([last, length], [DOWN, FASCIA[1] - 0.28], FACE, [shop], 0.02);
  wall.block([last, length], [FASCIA[1], SILL - 0.16], FACE, 0.02, "upright");
  parapet(wall, [last, length + 0.2], SAGE);
  b.use(BRICK);
  wall.skin([last, length], [SILL, CORNICE[0]], FACE, [corner], 0.02);

  b.use(CREAM);

  for (const { u } of upper) wall.block(u, [SILL, SILL + 0.06], 0.19, 0.03);

  for (const hole of upper) pane(wall, glass, hole);

  dressed(wall, glass, corner);
  imposts(wall, [last, length], [corner]);
  shopWindow(wall, glass, shop, 3);

  wall.glaze(
    glass,
    { u: low.u, y: [2.1, low.y[1]] },
    { v: 0.1, across: 2, lit: 0 }
  );
  b.use(SAGE);
  wall.block(low.u, [DOWN, 2.1], 0.08, 0.03);

  // The way in's back wall, with the shade over it, and its door.
  b.use(0x7c7c7c);
  wall.block(way.u, [DOWN, 2.5], 0.05, 0.02);
  b.use(VOID, 0x3a3a3a);
  wall.block(way.u, [2.5, way.y[1]], 0.05, 0.02);
  b.use(DOOR, 0x101010);
  wall.block([2.5, 3.52], [DOWN, 1.75], 0.09, 0.05);
  b.use(0xa8a8a8);
  wall.block([4.95, 6.05], [0.05, 1.3], FACE + 0.05, FACE);

  // The hall's sign, with its thistle at the end of it.
  b.use(BAND);
  const sign = { flat: true, depth: 0.01 };

  wall.letters("community venue", [off(1.85), 4.39, FACE + 0.02], 0.13, sign);
  wall.letters("thistle hall", [off(1.85), 4.08, FACE + 0.02], 0.27, sign);
  thistle(wall, [off(0.86), 4.42], 0.2, FACE + 0.02);

  b.use(CREAM);

  for (const d of pilasters) {
    const span = around(off(d), 0.22);

    wall.block(span, [DOWN, FASCIA[1] - 0.28], PROUD, 0.02, "upright");
    wall.block(span, [FASCIA[1], SILL - 0.16], PROUD, 0.02, "upright");
    wall.block(span, [SILL, CORNICE[0]], PROUD, 0.02, "upright");

    // Up through the parapet, with a cap.
    wall.block(
      span,
      [CORNICE[1] - 0.12, TOP + 0.06],
      FACE + 0.06,
      0,
      "upright"
    );
    wall.block(
      around(off(d), 0.28),
      [TOP + 0.06, TOP + 0.2],
      FACE + 0.12,
      -0.32
    );
  }

  const end: Span = [length - 0.5, length + PROUD];

  wall.block(end, [FASCIA[1], CORNICE[0]], PROUD, 0.02, "upright");
  wall.block(end, [FASCIA[0], FASCIA[1] - 0.28], PROUD + 0.04, 0.02);
  wall.block(end, [CORNICE[1], CORNICE[1] + 0.22], PROUD - 0.04, 0.02);
  pier(wall, [length - 0.55, length + PROUD]);
}

/** The hall's thistle: its head at `u` and `y`, and its stalk bent away left. */
function thistle(wall: Elevation, [u, y]: Span, size: number, v: number) {
  const flat = (points: Span[]) =>
    wall.face(
      points.map(([x, up]) => [u + x * size, y + up * size, v] as const),
      [0, 0, 1]
    );

  // The flower, the cup under it, then the leaves curled up at each side.
  flat(
    Array.from({ length: 12 }, (_, i): Span => {
      const angle = (i / 12) * Math.PI * 2;

      return [Math.cos(angle) * 0.62, 0.3 + Math.sin(angle) * 0.82];
    })
  );
  flat([
    [-0.35, -0.75],
    [0.2, -0.75],
    [0.42, -0.2],
    [-0.42, -0.2],
  ]);

  for (const side of [-1, 1]) {
    flat([
      [side * 0.2, -0.72],
      [side * 0.75, -0.5],
      [side * 1.02, -0.05],
      [side * 0.72, -0.28],
    ]);
    flat([
      [side * 0.72, -0.28],
      [side * 1.02, -0.05],
      [side * 1.0, 0.5],
      [side * 0.86, 0.05],
    ]);
  }

  const stalk: Span[] = [
    [-0.08, -0.7],
    [-0.4, -1.7],
    [-0.75, -2.5],
    [-1.35, -3.4],
    [-1.85, -4],
  ];

  for (let i = 1; i < stalk.length; i++) {
    const [[a, c], [d, e]] = [stalk[i - 1], stalk[i]];

    flat([
      [a - 0.12, c],
      [a + 0.12, c],
      [d + 0.12, e],
      [d - 0.12, e],
    ]);
  }
}

/** The back, plain but for the thistle and the steel that holds it up. */
function back(wall: Elevation) {
  const { b, length } = wall;
  const [out, painted] = [0.03, 0.05];

  b.use(SAGE);
  wall.face(
    [
      [0, DOWN, out],
      [length, DOWN, out],
      [length, TOP, out],
      [5.47, 11.08, out],
      [0, TOP, out],
    ],
    [0, 0, 1]
  );

  b.use(BAND);
  thistle(wall, [4.3, 6.4], 0.62, painted);

  for (const [text, y, size] of [
    ["community venue", 5.2, 0.36],
    ["thistle hall", 4.4, 0.72],
    ["www.thistlehall.org.nz", 4.02, 0.21],
  ] as const)
    wall.letters(text, [6.1, y, painted], size, { flat: true, depth: 0.01 });

  b.use(0x6c6c6c);

  for (const u of [2.2, 4.6, 5.9, 7.2])
    wall.block([u - 0.05, u + 0.05], [3, 9.5], 0.12, out, "upright");
  b.use(CREAM);

  for (const y of [2.86, 6.76])
    wall.block([0.3, length - 0.6], [y, y + 0.2], 0.2, out);
}

export const thistleHall: Civic = {
  id: "thistle-hall",
  name: "Thistle Hall",
  osm: 252709772,
  site: [1748498.7, 5426712.8, 19.1],
  // A lorry that stood at the back when the council measured it.
  gone: [
    {
      outline: [
        [8.6, 3.2],
        [10.9, 4.3],
        [13.8, -1.6],
        [11.3, -2.7],
      ],
      high: 2.6,
    },
  ],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    // Each as it's seen from outside, left to right.
    const cuba = new Elevation(b, [-6.9, -11.2], [-11.5, -0.9]);
    const arthur = new Elevation(b, [11.5, -3], [-6.9, -11.2]);

    front(cuba, glass);
    side(arthur, glass);
    back(new Elevation(b, [7.2, 6.6], [11.4, -3]));
    parapet(cuba, [0, cuba.length], SAGE);

    // The bands go round the corner, and are finer near it.
    bands(cuba, [-0.5, cuba.length], true);
    bands(arthur, [arthur.length - 3.5, arthur.length + 0.5], true);
    bands(arthur, [0, arthur.length - 3.5], false);

    return { solid: b.build(), glass: glass.build() };
  },
};
