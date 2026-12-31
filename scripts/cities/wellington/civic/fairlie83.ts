import {
  ModelBuilder,
  type Vec,
} from "../../../../src/components/scene/models/builder";
import { axes, sheet } from "./axes";
import type { Elevation, Opening, Span } from "./elevation";
import { panes } from "./kelburnScience";
import { rod } from "./majesticCentre";
import { around, bar, patch } from "./officeFronts";
import type { Civic } from "./types";

// 83 Fairlie Terrace, one of the university's older buildings: two tall
// storeys in terracotta render under a long hipped iron roof, with a square
// tower room on top, an iron stair up to its door, and two dark boxes added on
// its western end.
//
// No photo of it from the street came up, so all of it is off the council's
// textured model (2022) and its aerial (2025).
//
// Guessed: the windows of the north side's lower floor, half hidden by the
// building next door, and everything below them; the stair's rails.

const RENDER = 0x7c7c7c;
const STAIN = 0x707070;
const TRIM = 0xb8b8b8;
const FRAME = 0x3e3e3e;
const ROOF = 0x5e5e5e;
const RIDGE = 0x8a8a8a;
const BLACK = 0x444444;

const { at, block, deck, side } = axes(14);

const NORTH = 5.2;
const SOUTH = -6.7;
const WEST = -4.4;
const EAST = 19.5;
const EAVES = 9.15;
const FOOT = -6;

/** Dark casements, with a pale sill and a hood over them. */
function window(
  wall: Elevation,
  { u, y }: Opening,
  seed: number,
  { frames = 0, rails = 1, hood = true } = {}
) {
  const { b } = wall;
  b.use(FRAME);
  patch(wall, [u[0] - 0.09, u[1] + 0.09], [y[0] - 0.05, y[1] + 0.09], 0.03);
  panes(wall, { u, y }, 0.05, {
    frames,
    rails: rails ? [y[1] - (y[1] - y[0]) * 0.36] : [],
    frame: FRAME,
    wide: 0.09,
    lit: 0.4,
    glow: 0x8c,
    tones: [0x38, 0x44, 0x54],
    seed,
  });
  b.use(TRIM);
  bar(wall, [u[0] - 0.14, u[1] + 0.14], [y[0] - 0.15, y[0] - 0.05], 0.13, 0);

  if (hood)
    bar(wall, [u[0] - 0.2, u[1] + 0.2], [y[1] + 0.12, y[1] + 0.24], 0.22, 0);
}

function walls(b: ModelBuilder) {
  const north = side(b, [NORTH, EAST], [NORTH, WEST]);
  const south = side(b, [SOUTH, WEST], [SOUTH, EAST]);
  const east = side(b, [SOUTH, EAST], [NORTH, EAST]);
  const west = side(b, [NORTH, WEST], [SOUTH, WEST]);

  for (const wall of [north, south, east, west]) {
    const whole: Span = [0, wall.length];
    b.use(RENDER);
    patch(wall, whole, [FOOT, EAVES], 0);
    b.use(STAIN);
    bar(wall, [-0.05, wall.length + 0.05], [FOOT, 1.1], 0.07, 0);
  }

  // From the hill's metres to each wall's.
  const n = ([p, q]: Span): Span => [EAST - q, EAST - p];
  const s = ([p, q]: Span): Span => [p - WEST, q - WEST];
  const e = ([p, q]: Span): Span => [p - SOUTH, q - SOUTH];

  for (const [i, [p, q, low]] of [
    [12.45, 14.45, 1],
    [9.6, 10.2, 0],
    [8, 8.5, 0],
    [3.75, 5.75, 1],
    [1.1, 2.2, 1],
    [-2.05, 0.1, 1],
  ].entries()) {
    const frames = Math.max(0, Math.round((q - p) / 0.68) - 1);
    window(north, { u: n([p, q]), y: [7.4, 8.6] }, 10 + i, { frames });
    window(north, { u: n([p, q]), y: [3.55, 4.75] }, 20 + i, {
      frames,
      hood: low > 0,
    });
  }

  for (const [i, [p, q]] of [
    [-2.8, -1.8],
    [-1.6, -0.6],
    [1.4, 2.4],
    [4.35, 5.35],
    [5.5, 6.5],
    [8.1, 9.1],
    [9.7, 10.7],
    [12.35, 12.95],
  ].entries())
    window(south, { u: s([p, q]), y: [6.9, 8.25] }, 30 + i, { hood: false });

  for (const [i, [p, q]] of [
    [-1.15, 0.05],
    [0.25, 1.4],
    [2.5, 3.65],
    [3.9, 5.05],
    [7.75, 8.95],
    [9.15, 10.35],
  ].entries())
    window(south, { u: s([p, q]), y: [3, 4.95] }, 40 + i, { hood: false });

  window(south, { u: s([14.1, 15.7]), y: [4.15, 4.8] }, 50, {
    frames: 1,
    rails: 0,
    hood: false,
  });

  // The street's end: bands of casements either side of the door.
  for (const [i, [p, q, low, high]] of [
    [-6.2, -3.8, 6.95, 8.15],
    [-3.35, -0.85, 6.95, 8.15],
    [1.4, 3.75, 6.95, 8.15],
    [-5.9, -4.5, 3.05, 4.25],
    [-3.35, -0.85, 3.05, 4.25],
  ].entries())
    window(east, { u: e([p, q]), y: [low, high] }, 60 + i, {
      frames: Math.round((q - p) / 0.62) - 1,
    });

  for (const y of [6.8, 5.7, 5])
    window(east, { u: e([4.2, 4.65]), y: [y, y + 0.55] }, 70 + y, {
      rails: 0,
      hood: false,
    });

  // The porch is a slot as tall as both floors.
  b.use(FRAME);
  patch(east, e([-0.6, 0.4]), [FOOT, 8.3], 0.04);
  b.use(0x5e5e5e);
  patch(east, e([-0.5, 0.3]), [5.4, 7.5], 0.05);
  b.use(0x808080, 0xffffff);
  patch(east, e([-0.2, 0]), [7.75, 7.9], 0.06);

  // Gutters, with pipes from them.
  b.use(TRIM);

  for (const wall of [north, south])
    bar(
      wall,
      [-0.3, wall.length + 0.3],
      [EAVES - 0.05, EAVES + 0.1],
      0.38,
      0.2
    );

  for (const [wall, u] of [
    [south, s([6.95, 6.95])[0]],
    [north, n([-3.9, -3.9])[0]],
    [north, n([6.9, 6.9])[0]],
  ] as const)
    wall.block(around(u, 0.05), [0, EAVES], 0.12, 0, "upright");

  // The dark shadow under the eaves, all round.
  b.use(0x4c4c4c);
  deck(b, [SOUTH - 0.36, NORTH + 0.36], [WEST, 17.5], EAVES - 0.04, false);
}

/** Roof planes with a pale roll along every ridge and hip. */
function roof(b: ModelBuilder) {
  const [south, north] = [SOUTH - 0.4, NORTH + 0.4];
  const west = WEST - 0.3;
  const east = 17.35;
  const y = EAVES + 0.08;
  const p = at(-0.4, 1.4, 11.55);
  const q = at(-0.6, 13.25, 11.65);

  const [sw, nw, ne, se] = [
    at(south, west, y),
    at(north, west, y),
    at(north, east, y),
    at(south, east, y),
  ];

  const planes: Vec[][] = [
    [sw, nw, p],
    [nw, ne, q, p],
    [ne, se, q],
    [se, sw, p, q],
  ];

  for (const plane of planes) {
    b.use(ROOF);
    sheet(b, plane);
  }

  // The lean-to over the street's end.
  b.use(ROOF);
  b.loft(
    [south, north].map((u) => [
      at(u, east - 0.1, 8.95),
      at(u, EAST + 0.35, 8.42),
      at(u, EAST + 0.35, 8.28),
      at(u, east - 0.1, 8.7),
    ])
  );
  b.use(RENDER);
  block(b, [SOUTH, NORTH], [east - 0.3, east], [8.6, y]);
  b.use(RIDGE);

  for (const [from, to] of [
    [sw, p],
    [nw, p],
    [ne, q],
    [se, q],
    [p, q],
  ])
    rod(b, from, to, 0.09);

  rod(b, at(south, EAST + 0.4, 8.36), at(north, EAST + 0.4, 8.36), 0.07);
  rod(b, at(south, east, y), at(north, east, y), 0.07);
  rod(b, at(south, west, y), at(north, west, y), 0.07);

  // Ribs down the two long slopes.
  b.use(0x545454);

  for (let v = west + 0.5; v < east; v += 0.95)
    for (const [eave, way] of [
      [south, -1],
      [north, 1],
    ]) {
      // How far up it gets before it meets a hip.
      const share = Math.min(1, (v - west) / 5.8, (east - v) / 4.1);
      const ridge = -0.5;
      const top = eave + (ridge - eave) * share;
      const high = y + (11.6 - y) * share;
      const lift = 0.03;

      sheet(b, [
        at(eave, v, y + lift),
        at(eave, v + 0.12, y + lift),
        at(top + way * 0.05, v + 0.12, high + lift),
        at(top + way * 0.05, v, high + lift),
      ]);
    }

  // A dish for the satellites.
  b.use(TRIM);
  rod(b, at(1, 6.2, 10.6), at(1, 6.2, 11.9), 0.04);
  const dish = side(b, [0.55, 6.25], [1.45, 6.25]);
  dish.disc(0.45, 11.85, 0.42, 0, { sides: 10, back: -0.08 });
}

/** The room on the roof, its cap, and the low box between it and the ridge. */
function tower(b: ModelBuilder) {
  const [u0, u1] = [-0.2, 5.25];
  const [v0, v1] = [10.45, 15.9];
  const high = 12.25;

  const faces = [
    side(b, [u1, v1], [u1, v0]),
    side(b, [u0, v1], [u1, v1]),
    side(b, [u0, v0], [u0, v1]),
    side(b, [u1, v0], [u0, v0]),
  ];

  for (const wall of faces) {
    b.use(RENDER);
    patch(wall, [0, wall.length], [8.9, high], 0);
    b.use(FRAME);
    bar(wall, [-0.05, wall.length + 0.05], [high - 0.35, high], 0.06, 0);
  }

  window(faces[0], { u: [1.9, 3.75], y: [10.3, 11.45] }, 81, { frames: 2 });
  window(faces[1], { u: [1.8, 3.7], y: [10.3, 11.45] }, 82, { frames: 2 });
  window(faces[2], { u: [2.6, 3.5], y: [10.75, 11.45] }, 83, { hood: false });

  const over = 0.35;
  const [s, n, w, e] = [u0 - over, u1 + over, v0 - over, v1 + over];

  const eave: Vec[] = [
    at(s, w, high),
    at(s, e, high),
    at(n, e, high),
    at(n, w, high),
  ];

  const cap: Vec[] = [
    at(1.45, 12, 13.1),
    at(1.45, 14.1, 13.1),
    at(3.6, 14.1, 13.1),
    at(3.6, 12, 13.1),
  ];

  b.use(0x4c4c4c);
  sheet(b, eave, false);

  eave.forEach((corner, i) => {
    const j = (i + 1) % 4;
    b.use(ROOF);
    sheet(b, [corner, eave[j], cap[j], cap[i]]);
    b.use(RIDGE);
    rod(b, corner, cap[i], 0.07);
    b.use(TRIM);
    rod(b, corner, eave[j], 0.07);
  });

  b.use(BLACK);
  block(b, [1.42, 3.63], [11.97, 14.13], [12.95, 13.42]);

  // The box beside it, flat on top.
  b.use(RENDER);
  block(b, [0.1, 4.9], [8.65, v0], [9.3, 11.72]);
  b.use(ROOF);
  block(b, [0, 5], [8.55, v0], [11.7, 11.82]);
}

/** Two boxes in black sheeting on the west end, one beyond the other. */
function additions(b: ModelBuilder) {
  for (const [u, v, top] of [
    [[-6.1, 4.85], [-6.2, WEST], 8.45],
    [[-1.65, 3.45], [-8.1, -6.2], 8.1],
  ] satisfies [Span, Span, number][]) {
    b.use(BLACK);
    block(b, u, v, [FOOT, top]);
    b.use(0x505050);
    deck(b, u, v, top + 0.03);
    b.use(0x5a5a5a);
    const north = side(b, [u[1], v[1]], [u[1], v[0]]);
    const west = side(b, [u[1], v[0]], [u[0], v[0]]);

    for (const wall of [north, west])
      bar(
        wall,
        [-0.06, wall.length + 0.06],
        [top - 0.14, top + 0.07],
        0.06,
        -0.2
      );
  }

  const near = side(b, [4.85, WEST], [4.85, -6.2]);
  const far = side(b, [3.45, -6.2], [3.45, -8.1]);
  const west = side(b, [4.85, -6.2], [-6.1, -6.2]);

  for (const [i, y] of [7, 3.2].entries())
    window(near, { u: [0.25, 1.35], y: [y, y + 1.05] }, 90 + i, {
      hood: false,
      frames: 1,
    });

  for (const [i, y] of [6.4, 4.4, 2.2, 0.6].entries())
    window(far, { u: [0.7, 1.25], y: [y, y + 1.2] }, 94 + i, {
      hood: false,
      rails: 0,
    });

  window(west, { u: [7.4, 8.4], y: [6.9, 7.7] }, 98, { hood: false });
}

/** An iron stair from the pavement up to the upper floor's door. */
function stair(b: ModelBuilder) {
  const [landing, ground] = [5.35, 1.6];
  const [near, far] = [EAST + 0.05, EAST + 1.15];
  const [from, to] = [0.45, 4.2];
  b.use(0x8a8a8a);
  block(b, [-0.7, from], [near, far], [landing - 0.12, landing]);

  const steps = 14;

  for (let i = 0; i < steps; i++) {
    const u = from + ((to - from) * i) / steps;
    const y = landing - ((landing - ground) * (i + 1)) / (steps + 1);
    block(b, [u, u + 0.27], [near, far], [y - 0.05, y]);
  }

  b.use(0x6e6e6e);

  for (const v of [near + 0.04, far]) {
    rod(b, at(from, v, landing - 0.12), at(to, v, ground), 0.09);
    rod(b, at(from, v, landing + 0.95), at(to, v, ground + 1), 0.04);
    rod(b, at(from, v, landing - 0.1), at(from, v, landing + 0.95), 0.04);
    rod(b, at(to, v, FOOT), at(to, v, ground + 1), 0.04);
  }

  rod(b, at(-0.7, far, landing + 0.95), at(from, far, landing + 0.95), 0.04);
  rod(b, at(-0.7, near, landing + 0.95), at(-0.7, far, landing + 0.95), 0.04);

  for (const u of [-0.65, from])
    rod(b, at(u, far, FOOT), at(u, far, landing), 0.06);
}

function build() {
  const b = new ModelBuilder();
  walls(b);
  roof(b);
  tower(b);
  additions(b);
  stair(b);

  return { solid: b.build() };
}

export const fairlie83: Civic = {
  id: "fairlie-83",
  name: "83 Fairlie Terrace",
  osm: 749369186,
  site: [1747892.2, 5427304.4, 100],
  instead: "building",
  create: build,
};
