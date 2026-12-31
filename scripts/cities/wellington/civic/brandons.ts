import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { course } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { ruled } from "./featherstonParts";
import { around, bar, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// Brandon's Building of 1931, 150 Featherston Street, Change House now: white
// piers from the street to the parapet, blue-green panels between the windows,
// and stepped ornaments that climb over the top. It's a front on the council's
// block, round the corner into Brandon Street. Panamitsu's photos on Wikimedia
// Commons (July 2026) show both streets, Gordon Haws's of 2005 the door and
// the ornaments, and the sizes are off the council's pictures from the air
// (2022). The panels' raised pattern is simplified to a fan and a few bars.

const STONE = 0x9e;
const TRIM = 0x56;
const RAISED = 0x70;
const GRANITE = 0x46;

const grey = (tone: number) => tone * 0x010101;

const WALL = 0.3;
const PANEL = 0.13;

/** Each storey's pale line, over its windows. */
const LINES = [22.9, 19.75, 16.5, 13.35, 10.15, 7];
const HIGH = 27.7;
const LOW = 24.2;

/** Along Featherston Street, by the council's picture. */
const BAYS: Span[] = [
  [5.5, 7.65],
  [9.15, 11.3],
  [12.75, 14.95],
  [16.45, 18.6],
  [20.1, 22.3],
];

const PYLONS = [8.4, 12, 15.7, 19.35];
const PORTAL: Span = [11.3, 16.45];

/** The corner's faces, from Brandon Street round to Featherston Street. */
const CORNER: Place[] = [
  [-0.95, 16.7],
  [-0.3, 18.3],
  [3, 17.2],
  [3.7, 15.8],
];

/** One bay's windows and panels, from the top storey to the teal band. */
function bay(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  { attic = false, wide = u[1] - u[0] > 1 } = {}
) {
  const { b } = wall;
  const middle = (u[0] + u[1]) / 2;

  const windows: Span[] = [
    ...(attic ? [[24.1, 25.6] as const] : []),
    ...LINES.map((y, i): Span => [
      i === LINES.length - 1 ? 5.02 : y - 1.55,
      y - 0.12,
    ]),
  ];

  const panels: Span[] = [
    ...(attic ? [[23.02, 24.1] as const] : []),
    ...LINES.slice(0, -1).map((y): Span => [y - 3.05, y - 1.55]),
  ];

  for (const y of windows)
    wall.glaze(
      glass,
      { u, y },
      {
        v: 0.1,
        across: wide ? 3 : 1,
        rise: 0.92,
        lit: 0.35,
        glow: 0x80,
        seed: u[0] * 3.1 + y[0] * 7.7 + wall.length,
      }
    );

  for (const y of panels) {
    b.use(grey(TRIM));
    patch(wall, u, y, PANEL);
    bar(wall, u, [y[1] - 0.12, y[1] + 0.03], PANEL + 0.08, PANEL);

    if (!wide) continue;

    const rise = y[1] - y[0];
    b.use(grey(RAISED));
    wall.disc(middle, y[0] + rise * 0.46, 0.26, PANEL + 0.05, { sides: 6 });

    for (const side of [-1, 1])
      for (const [k, far] of [
        [0.24, 0.95],
        [0.48, 0.82],
        [0.72, 0.68],
      ])
        patch(
          wall,
          side < 0
            ? [middle - far, middle - 0.36]
            : [middle + 0.36, middle + far],
          around(y[0] + rise * k, 0.05),
          PANEL + 0.04
        );
  }

  // The pale line between storeys runs behind the piers.
  b.use(grey(STONE));

  for (const y of LINES.slice(1))
    bar(wall, u, [y - 0.12, y + 0.1], PANEL + 0.1, 0.05);
}

/** A stepped ornament up a pier and over the parapet, to a point at its foot. */
function pylon(wall: Elevation, u: number) {
  const { b } = wall;

  for (const [half, foot, shoulder, top, out, tone] of [
    [0.6, 23.9, 25.9, 26.75, 0.2, TRIM],
    [0.36, 23.6, 26.9, 27.4, 0.36, RAISED],
    [0.14, 23.3, 28.3, 28.6, 0.56, TRIM],
  ]) {
    b.use(grey(tone));
    wall.shape(
      [
        [u - half, foot],
        [u, foot - half * 1.5],
        [u + half, foot],
        [u + half, shoulder],
        [u + half * 0.55, top],
        [u - half * 0.55, top],
        [u - half, shoulder],
      ],
      WALL + out,
      half < 0.3 ? -0.12 : WALL
    );
  }
}

/** A scroll where the parapet steps down to a lower end. */
function step(wall: Elevation, u: number, side: 1 | -1) {
  const { b } = wall;

  b.use(grey(TRIM));
  wall.block(around(u, 0.42), [24.7, 25.35], WALL + 0.16, WALL);
  wall.disc(u + side * 0.1, 25.7, 0.4, WALL + 0.22, { sides: 10, back: WALL });
  b.use(grey(RAISED));
  wall.disc(u + side * 0.1, 25.7, 0.2, WALL + 0.25, { sides: 8 });
}

/** A dark key pattern along the lower ends' tops. */
function key(wall: Elevation, [l, r]: Span) {
  const { b } = wall;

  b.use(grey(TRIM));
  patch(wall, [l, r], [23.3, 23.42], WALL + 0.02);
  patch(wall, [l, r], [23.82, 23.94], WALL + 0.02);
  wall.row([l, r], [23.42, 23.82], WALL + 0.02, 0.5, 0.2);
}

function skin(
  wall: Elevation,
  span: Span,
  top: number,
  bays: readonly Span[],
  attic = false
) {
  wall.b.use(grey(STONE));
  wall.skin(
    span,
    [4.9, top],
    WALL,
    bays.map((u): Opening => ({ u, y: [5, attic ? 25.6 : 22.85] }))
  );
}

/** What's under the teal band: three slits of window to a bay. */
function ground(
  wall: Elevation,
  glass: PaneBuilder,
  span: Span,
  bays: readonly Span[]
) {
  const { b } = wall;

  const holes = bays.flatMap(([l, r]): Opening[] => {
    const slits = r - l > 1 ? 3 : 1;
    const wide = (r - l) / slits;

    return Array.from({ length: slits }, (_, i) => ({
      u: [l + i * wide + 0.08, l + (i + 1) * wide - 0.08],
      y: [1.45, 3.45],
    }));
  });

  b.use(grey(STONE));
  wall.skin(span, [1.4, 3.6], WALL, holes);

  for (const hole of holes)
    wall.glaze(glass, hole, { v: 0.1, across: 1, lit: 0.8, glow: 0x90 });
}

function portal(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const [l, r] = PORTAL;
  const door: Opening = { u: [12.85, 14.9], y: [-1, 3.3] };
  const inner: Opening = { u: [12.45, 15.3], y: [-1, 3.68] };

  b.use(grey(GRANITE));
  wall.skin([l, r], [-2, 5.08], 0.66, [inner]);
  wall.skin(inner.u, [-2, 3.7], 0.5, [door]);
  bar(wall, [l, r], [5.04, 5.1], 0.66, 0.2);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ])
    wall.face(
      [
        [u, -2, 0.2],
        [u, -2, 0.66],
        [u, 5.08, 0.66],
        [u, 5.08, 0.2],
      ],
      [side, 0, 0]
    );

  wall.glaze(
    glass,
    { u: door.u, y: [-0.7, 3.3] },
    { v: 0.2, across: 2, rise: 3, lit: 1, glow: 0x90 }
  );
  b.use(grey(0xa0));
  wall.letters("CHANGE HOUSE", [(l + r) / 2, 4.1, 0.67], 0.4, {
    flat: true,
    depth: 0.03,
  });
}

/** The café's black awning, and its window and door under it. */
function cafe(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  const span: Span = [19.4, 23.9];
  const front: Opening = { u: [19.7, 23.6], y: [-0.4, 2.55] };

  wall.glaze(glass, front, { v: 0.1, across: 4, lit: 1, glow: 0xa8 });
  b.use(grey(GRANITE));
  wall.skin(span, [-2, 2.7], WALL + 0.02, [front]);
  b.use(grey(0x3e));
  wall.moulding(span, [
    [WALL, 2.55],
    [1.35, 2.5],
    [1.35, 3],
    [WALL, 3.75],
  ]);
}

/** The set-back top storey, its small windows and the crest along it. */
function penthouse(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  for (const u of [
    [6.3, 6.85],
    [10, 10.55],
    [12.95, 13.5],
    [13.7, 14.3],
    [14.5, 15.05],
    [17.3, 17.85],
    [20.9, 21.45],
  ] satisfies Span[])
    wall.glaze(
      glass,
      { u, y: [27.75, 28.9] },
      { v: 0.09, across: 1, lit: 0.3 }
    );

  b.use(grey(TRIM));
  bar(wall, [8, 19.5], [29.75, 30.15], 0.14, -0.06);
  wall.row([8, 19.5], [30.15, 30.4], 0.1, 1.9, 0.7, -0.05);
}

function build() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const featherston = ruled(b, [3.8, 16], [12.8, -4.2], 3.29, 0.1);
  const brandon = ruled(b, [-6.5, 15.3], [-1.3, 17.6], 8.08, 0.05);

  // Featherston Street: the tall part, and its lower end to the north.
  skin(featherston, [3.35, 24], HIGH, BAYS, true);

  for (const u of BAYS) bay(featherston, glass, u, { attic: true });

  for (const u of PYLONS) pylon(featherston, u);

  const slit: Span = [24.1, 24.65];
  skin(featherston, [24, featherston.length + 0.2], LOW, [slit]);
  bay(featherston, glass, slit);
  key(featherston, [24.1, featherston.length + 0.1]);
  step(featherston, 23.5, 1);
  step(featherston, 4.4, -1);

  // Brandon Street has one bay of it.
  const side: Span = [9.8, 11.85];
  skin(brandon, [8.12, 13.55], HIGH, [side], true);
  bay(brandon, glass, side, { attic: true });

  for (const u of [9.1, 12.55]) pylon(brandon, u);

  for (const [wall, span] of [
    [featherston, [3.35, 24]],
    [brandon, [8.12, 13.55]],
  ] as const) {
    b.use(grey(STONE));
    wall.block(span, [27.5, 27.82], WALL + 0.07, -0.2);
    b.use(grey(TRIM));

    const slots =
      wall === brandon
        ? [side]
        : BAYS.map(([l, r]): Span => [l - 0.2, r + 0.2]);

    for (const u of slots) patch(wall, u, [26.98, 27.2], WALL + 0.02);
  }

  // The cut-off corner between them.
  const faces = CORNER.slice(1).map((q, i) => ruled(b, CORNER[i], q, 0));
  const [left, middle, right] = faces;

  for (const [wall, u] of [
    [left, [0.45, 1.05]],
    [middle, [0.72, 2.75]],
    [right, [0.45, 1.05]],
  ] as const) {
    skin(wall, [0, wall.length], LOW, [u]);
    bay(wall, glass, u);
    ground(wall, glass, [0, wall.length], [u]);
    key(wall, [0.1, wall.length - 0.1]);
  }

  b.use(grey(STONE));
  course(b, CORNER, [
    [WALL, 24.02],
    [WALL + 0.07, 24.06],
    [WALL + 0.07, 24.28],
    [-0.1, 24.28],
  ]);

  ground(
    featherston,
    glass,
    [3.35, PORTAL[0]],
    BAYS.slice(0, 2).map(([l, r]): Span => [l, Math.min(r, 11.1)])
  );
  ground(featherston, glass, [PORTAL[1], 19.4], [[16.7, 18.6]]);
  ground(featherston, glass, [23.9, featherston.length + 0.2], [slit]);
  ground(brandon, glass, [8.12, 13.55], [side]);

  // The teal band and the granite, on Brandon Street and then round the corner,
  // which stands out from it.
  const bands: Place[][] = [
    [brandon.place(8.12, 0), [-1.3, 17.65], [-1, 16.9]],
    [
      ...CORNER.slice(0, -1),
      featherston.place(3.2, 0),
      featherston.place(featherston.length, 0),
    ],
  ];

  for (const line of bands) {
    b.use(grey(TRIM));
    course(b, line, [
      [WALL, 3.5],
      [WALL + 0.1, 3.5],
      [WALL + 0.1, 4.5],
      [WALL + 0.18, 4.56],
      [WALL + 0.18, 5],
      [0, 5.05],
    ]);
    b.use(grey(GRANITE));
    course(b, line, [
      [WALL + 0.06, -2],
      [WALL + 0.06, 1.4],
      [0.1, 1.45],
    ]);
  }

  portal(featherston, glass);
  cafe(featherston, glass);
  penthouse(ruled(b, [1.7, 13.1], [8.8, -2.7], 5.07), glass);

  return { solid: b.build(), glass: glass.build() };
}

export const brandons: Civic = {
  id: "brandons",
  name: "Brandon’s Building",
  osm: 553903457,
  site: [1748793.2, 5428279.9, 1.9],
  create: build,
};
