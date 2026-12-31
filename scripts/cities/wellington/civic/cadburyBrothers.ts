import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { sashes, turned } from "./cubaParts";
import { Elevation, head, type Opening, type Span } from "./elevation";
import { footway, fronts, shopWindow } from "./ghuzneeParts";
import { around, ends, patch, rim, sheet } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { hanging } from "./shopParts";
import type { Civic } from "./types";

// Cadbury Brothers' old warehouse in Ghuznee Street (Hoggard and Price,
// 1909), the Intrepid Hotel now: red brick, three white arches, and stout
// banded columns along its top floor on dark carved drops.
//
// The council's block is behind it, with the floor that's been put on its roof.
// The front is off a photo on Miyamoto's site, one of 2009 on Flickr and the
// hotel's own two of its sign, and its sizes are from the council's aerial
// photos (2022).
//
// Guessed: all that's under the verandah. The chocolate firm's old painted
// sign on its side wall had all but gone by 2022, and is left out.

const BRICK = 0x5a5a5a;
const DEEP = 0x4a4a4a;
const WHITE = 0xc0c0c0;
const PLASTER = 0xacacac;
const GREY = 0x8a8a8a;
const DARK = 0x444444;

const LINE: Place[] = [
  [-10.24, 9.94],
  [-1.14, 13.95],
];

const LENGTH = 9.94;
const MIDDLE = 4.97;
const BAYS = [-1, 0, 1].map((side) => MIDDLE + side * 3.05);

/** Between the bays, and at both ends of them. */
const PIERS = [-1.5, -0.5, 0.5, 1.5].map((k) => MIDDLE + k * 2.98);

const BASE = 5.95;
const SPRING = 11.25;
const SILL = 13.05;
const EAVES = 15.95;

/** The three great arches, their windows and the ones below. */
function arcade(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const arches = BAYS.map((at): Opening => ({
    u: around(at, 0.8),
    y: [10.02, SPRING + 0.8],
    rise: 0.8,
  }));

  const lower = BAYS.map((at): Opening => ({
    u: around(at, 0.98),
    y: [BASE, 8.5],
  }));

  b.use(BRICK);
  wall.skin([0, LENGTH], [BASE, SILL], 0, [...arches, ...lower], -0.24);

  for (const [i, hole] of arches.entries()) {
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: DARK,
      meet: 0.52,
      grid: [4, 4],
      frame: 0.07,
      lit: 0.7,
      seed: 5 + i,
    });
    sashes(wall, glass, lower[i], {
      v: -0.18,
      paint: DARK,
      meet: 0.62,
      grid: [4, 4],
      frame: 0.07,
      lit: 0.7,
      seed: 15 + i,
    });
    b.use(DARK);
    patch(wall, around(BAYS[i], 0.05), lower[i].y, -0.135);

    // Each arch is white from its springing up, in two steps, under a thin
    // grey hood that comes down on a boss.
    b.use(WHITE);
    const line = head({ u: around(BAYS[i], 0.8), y: hole.y, rise: 0.8 });
    wall.band(line, 0.2, 0.05, -0.1);
    wall.band(
      head({
        u: around(BAYS[i], 1),
        y: [0, SPRING + 1],
        rise: 1,
      }),
      0.36,
      0.11
    );

    for (const side of [-1, 1])
      wall.block(
        side < 0
          ? [BAYS[i] - 1.36, BAYS[i] - 0.8]
          : [BAYS[i] + 0.8, BAYS[i] + 1.36],
        [SPRING - 0.42, SPRING],
        0.08
      );
    b.use(GREY);
    wall.band(
      head({
        u: around(BAYS[i], 1.36),
        y: [0, SPRING + 1.36],
        rise: 1.36,
      }),
      0.09,
      0.19
    );

    // The sill, and the lintel with its little moulding.
    b.use(WHITE);
    wall.block(around(BAYS[i], 0.98), [9.78, 10], 0.1);
    b.use(GREY);
    wall.block(around(BAYS[i], 1), [8.52, 9.06], 0.05);
    wall.block(around(BAYS[i], 1.02), [9.06, 9.18], 0.13);
  }

  for (const [i, at] of PIERS.entries()) {
    const half = i % 3 ? 0.5 : 0.34;
    b.use(BRICK);
    wall.block(
      around(at, half),
      [BASE + 0.45, SPRING - 0.42],
      0.09,
      0,
      "upright"
    );
    b.use(DEEP);
    wall.block(
      around(at, half),
      [SPRING - 1.3, SPRING - 0.42],
      0.095,
      0,
      "upright"
    );
    b.use(GREY);
    wall.block(around(at, half + 0.02), [BASE, BASE + 0.45], 0.13);
    b.use(DARK);
    wall.disc(at, SPRING - 0.06, 0.1, 0.26, { sides: 7, back: 0 });
  }
}

/** The top floor, behind its banded columns. */
function gallery(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const holes = BAYS.map((at): Opening => ({
    u: around(at, 0.84),
    y: [13.85, 15.12],
  }));

  b.use(PLASTER);
  wall.skin([0, LENGTH], [SILL, EAVES], 0, holes, -0.24);

  for (const [i, hole] of holes.entries()) {
    sashes(wall, glass, hole, {
      v: -0.18,
      paint: DARK,
      meet: 0,
      grid: [4, 3],
      frame: 0.06,
      seed: 25 + i,
    });
    b.use(WHITE);
    wall.surround(hole, 0.14, 0.06);
  }

  wall.moulding(
    [0, LENGTH],
    [
      [0, SILL - 0.06],
      [0.1, SILL - 0.02],
      [0.1, SILL + 0.1],
      [0.2, SILL + 0.16],
      [0.2, SILL + 0.3],
      [0, SILL + 0.4],
    ]
  );

  const facets = [-1, -0.62, 0.62, 1];
  const out = 0.12;
  const bands = 5;
  const [foot, top]: Span = [SILL + 0.42, 15.5];

  for (const at of PIERS) {
    const step = (top - foot) / bands;

    for (let i = 0; i < bands; i++) {
      b.use(i % 2 ? DEEP : WHITE);
      const thick = i % 2 ? 0.29 : 0.31;
      turned(
        wall,
        [at, out],
        [
          [foot + i * step, thick],
          [foot + (i + 1) * step, thick],
        ],
        facets
      );
    }

    // What it stands on, and the carved drop under that.
    b.use(WHITE);
    turned(
      wall,
      [at, out],
      [
        [SILL - 0.16, 0.25],
        [SILL - 0.02, 0.34],
        [SILL + 0.16, 0.36],
        [SILL + 0.3, 0.42],
        [SILL + 0.38, 0.42],
        [SILL + 0.42, 0.3],
      ],
      facets
    );
    b.use(DARK);
    turned(
      wall,
      [at, 0.06],
      [
        [SILL - 0.68, 0.03],
        [SILL - 0.56, 0.12],
        [SILL - 0.4, 0.2],
        [SILL - 0.28, 0.26],
        [SILL - 0.16, 0.26],
      ],
      facets
    );
    b.use(WHITE);
    wall.block(around(at, 0.36), [top, EAVES], 0.46);
    wall.block(around(at, 0.42), [top - 0.02, top + 0.12], 0.52);
  }
}

/** The gutter, and the parapet with its half round over the middle. */
function crown(wall: Elevation) {
  const { b } = wall;
  b.use(WHITE);
  wall.moulding(
    [-0.02, LENGTH + 0.02],
    [
      [0, 15.78],
      [0.42, 15.86],
      [0.5, 16.02],
      [0.62, 16.06],
    ]
  );
  b.use(DARK);
  wall.moulding(
    [-0.02, LENGTH + 0.02],
    [
      [0.4, 16.06],
      [0.68, 16.08],
      [0.72, 16.26],
      [0.3, 16.3],
    ]
  );
  b.use(PLASTER);
  wall.block([0, LENGTH], [16, 17.16], 0.02, -0.32);
  b.use(WHITE);
  wall.block([0, LENGTH], [17.12, 17.28], 0.1, -0.36);

  for (const at of [0.36, MIDDLE - 1.72, MIDDLE + 1.72, LENGTH - 0.36]) {
    wall.block(around(at, 0.3), [16.2, 17.36], 0.1, -0.36);
    wall.block(around(at, 0.36), [17.36, 17.48], 0.16, -0.42);
    turned(
      wall,
      [at, -0.12],
      [
        [17.48, 0.24],
        [17.62, 0.2],
        [17.76, 0.02],
      ]
    );
  }

  const round = (radius: number) =>
    head({
      u: around(MIDDLE, radius),
      y: [16.4, 16.62 + radius],
      rise: radius,
    });

  b.use(PLASTER);
  wall.shape(round(1.18), 0.06, -0.34);
  b.use(WHITE);
  wall.band(round(1.16), 0.2, 0.2, -0.36);
  b.use(GREY);
  rim(wall, round(0.9), 0.06, 0.07);
}

/** The hotel's sign, eight blocks hung out from the right-hand pier. */
function name(wall: Elevation) {
  const { b } = wall;
  const at = 9.1;
  const [near, far]: Span = [0.42, 0.98];
  const tall = 0.43;
  const top = 11.35;

  b.use(DARK);

  for (const y of [top - 0.75, top - tall * 6.6])
    wall.block(around(at, 0.03), [y, y + 0.07], near, 0);

  for (let i = 0; i < 8; i++) {
    const y = top - tall * (i + 1);
    const shift = i % 2 ? 0.05 : 0;
    b.use(0x606060, 0x606060);

    const faces = hanging(
      wall,
      at,
      [near + shift, far - 0.05 + shift],
      [y + 0.02, y + tall - 0.02],
      0.11
    );

    for (const face of faces) {
      b.use(DARK);
      patch(face, [0.05, 0.46], [y + 0.05, y + tall - 0.05], 0.012);
    }
  }

  const oval = Array.from({ length: 14 }, (_, i): Span => {
    const angle = (i / 14) * Math.PI * 2;

    return [0.42 + Math.cos(angle) * 0.46, top + 0.27 + Math.sin(angle) * 0.25];
  });

  for (const [from, to] of [
    [-0.09, 1],
    [0.09, -1],
  ]) {
    const face =
      to > 0
        ? new Elevation(
            b,
            wall.place(at + from, 0.28),
            wall.place(at + from, 1.2)
          )
        : new Elevation(
            b,
            wall.place(at + from, 1.2),
            wall.place(at + from, 0.28)
          );

    b.use(DARK);
    face.shape(
      oval.map(([u, y]): Span => [u + (to > 0 ? 0 : 0.08), y]),
      0,
      -0.09
    );
  }
}

function street(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;

  const windows: Opening[] = [
    { u: [0.9, 3.35], y: [0.1, 2.7] },
    { u: [3.95, 6.4], y: [0.05, 2.7] },
  ];

  const doors: Opening[] = [
    { u: [7.1, 8], y: [-0.5, 2.7] },
    { u: [8.1, 9.3], y: [-0.5, 2.7] },
  ];

  b.use(DEEP);
  wall.skin([0, LENGTH], [-1.2, 3.8], 0, [...windows, ...doors], -0.24);

  for (const [i, hole] of windows.entries())
    shopWindow(wall, glass, hole, {
      show: "tables",
      seed: 61 + i,
      across: 3,
      glow: 0x60,
    });

  for (const [i, hole] of doors.entries())
    shopWindow(wall, glass, hole, {
      show: "nothing",
      seed: 71 + i,
      across: i + 1,
      thick: 0.09,
      v: -0.18,
      glow: 0x64,
    });
}

/** Sloping iron over the footpath. */
function verandah(wall: Elevation) {
  const { b } = wall;
  const span: Span = [0.1, LENGTH - 0.02];
  const out = 1.75;

  for (const up of [1, -1]) {
    const y = up > 0 ? 0 : -0.06;
    b.use(up > 0 ? 0x686868 : 0x7c7c7c);
    wall.face(
      [
        [span[0], 3.66 + y, 0],
        [span[1], 3.66 + y, 0],
        [span[1], 3 + y, out],
        [span[0], 3 + y, out],
      ],
      [0, up, 0]
    );
  }

  b.use(0x5c5c5c);

  for (let i = 0; i < 26; i++) {
    const u = span[0] + 0.1 + i * 0.4;
    wall.face(
      [
        [u, 3.665, 0],
        [u + 0.12, 3.665, 0],
        [u + 0.12, 3.005, out],
        [u, 3.005, out],
      ],
      [0, 1, 0]
    );
  }

  b.use(DARK);
  wall.block(span, [2.82, 3.04], out + 0.06, out - 0.04);

  for (const u of span)
    sheet(
      new Elevation(
        b,
        u === span[0] ? wall.place(u, 0) : wall.place(u, out),
        u === span[0] ? wall.place(u, out) : wall.place(u, 0)
      ),
      u === span[0]
        ? [
            [0, 2.9],
            [out, 2.9],
            [out, 3],
            [0, 3.66],
          ]
        : [
            [0, 2.9],
            [out, 2.9],
            [out, 3.66],
            [0, 3],
          ],
      0
    );
  b.use(0x808080, 0xffffff);

  for (const at of BAYS)
    wall.disc(at, BASE - 0.3, 0.07, 0.14, { sides: 6, back: 0 });
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  // The white parapet goes on along its side.
  const side = new Elevation(b, [-1, 13.8], [9.45, -9.6]);
  b.use(PLASTER);
  side.block([0, side.length], [15.8, 16.74], 0.05);

  arcade(wall, glass);
  gallery(wall, glass);
  crown(wall);
  b.use(PLASTER);
  wall.skin([0, LENGTH], [3.4, BASE], 0.04, [], 0);
  wall.block([0, LENGTH], [BASE - 0.12, BASE], 0.12);
  b.use(WHITE);

  for (const u of [
    [0, 0.26],
    [LENGTH - 0.26, LENGTH],
  ] satisfies Span[])
    wall.block(u, [BASE, SILL], 0.1, 0, "upright");

  // Rainwater, down both edges.
  for (const u of [0.12, LENGTH - 0.12])
    wall.block(around(u, 0.05), [3.7, 16], 0.2, 0.1, "upright");
  b.use(PLASTER);
  ends(wall, [0, LENGTH], [-1.2, EAVES], 0, -0.3);
  street(wall, glass);
  verandah(wall);
  name(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const cadburyBrothers: Civic = {
  id: "cadbury-brothers",
  name: "Cadbury Brothers Building",
  osm: 666620309,
  site: [1748643.4, 5427205.9, 10.7],
  // The council's verandah.
  gone: [{ outline: footway(LINE, 2), high: 3.8 }],
  create,
};
