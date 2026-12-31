import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Elevation, Opening, Span } from "./elevation";
import { around, ends, patch } from "./officeFronts";
import { signboard } from "./riddifordMiddle";
import { upstand } from "./riddifordRow";
import { canopy, shopFronts, stays, without } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// The Jenkins building at 157 and 159 Riddiford Street in Newtown: a cream
// front with its name cut in a raised parapet, a worn cartouche over that, and
// two windows that have been plastered up.
//
// The council's block is behind it, less its verandah: its wall stands further
// back than the front does, which is level with the Baylis Building's. The
// front, the stays and Ali Baba's board are off Alixun's photos of April 2025
// on Panoramax.
//
// Guessed: the shops' fronts, which are in the verandah's shade in every
// photo, and the cartouche, too worn to make out.

const CREAM = 0xaeaeae;
const WORN = 0x6a6a6a;
const INCISED = 0x787878;

/** The front, out from the site's middle, and its two ends. */
const OUT = 11.14;
const LONG: Span = [-3.7, 4.95];

/** The raised middle of the parapet. */
const RAISED: Span = [-2.6, 3.86];
const REACH = 2.36;
const FASCIA: Span = [3.2, 3.94];

const ground = () => 0.05;

/** Two windows plastered over, and a little doorway onto the verandah. */
const BLIND: Opening[] = [
  { u: [-0.35, 1.75], y: [4.86, 7.1] },
  { u: [2, 3.88], y: [4.86, 7.1] },
];

const HATCH: Opening = { u: [0.42, 1.02], y: [3.9, 4.56] };

/** A piece that's seen from behind as well, over the roof. */
function piece(wall: Elevation, line: Span[], [v, back]: Span, tone: number) {
  wall.b.use(tone);
  wall.shape(line, v, back);
  wall.face(
    line.map(([u, y]) => [u, y, back] as const),
    [0, 0, -1]
  );
}

function parapet(wall: Elevation) {
  const { b } = wall;
  const [l, r] = RAISED;
  const back = -0.4;

  // A shoulder each side, with a small cornice and a block of scrollwork.
  for (const [u, inner] of [
    [[LONG[0], l], l - 0.2],
    [[r, LONG[1]], r + 0.2],
  ] as const) {
    b.use(CREAM);
    upstand(wall, u, [8, 8.26], 0, back);
    b.use(shade(CREAM, 0.94));
    upstand(wall, u, [8.26, 8.4], 0.12, back);
    b.use(WORN);
    upstand(wall, u, [8.4, 8.5], 0.18, back - 0.04);
    upstand(wall, around(inner, 0.17), [8.5, 8.86], 0.16, -0.2);
    upstand(wall, around(inner, 0.1), [8.86, 9.02], 0.12, -0.16);
  }

  b.use(CREAM);
  upstand(wall, RAISED, [8, 8.62], 0.03, back);
  b.use(shade(CREAM, 0.92));
  upstand(wall, [l - 0.06, r + 0.06], [8.62, 8.78], 0.16, back);
  b.use(WORN);
  upstand(wall, [l - 0.2, r + 0.2], [8.78, 9.02], 0.36, back - 0.05);
  upstand(wall, [l - 0.12, r + 0.12], [9.02, 9.1], 0.24, back);

  // The cartouche, and what's left of the finial on it.
  piece(
    wall,
    [
      [0.42, 8.74],
      [0.56, 8.46],
      [0.68, 8.38],
      [0.8, 8.46],
      [0.94, 8.74],
      [0.96, 9.04],
      [0.68, 9.2],
      [0.4, 9.04],
    ],
    [0.42, 0.03],
    shade(WORN, 1.2)
  );
  piece(
    wall,
    [
      [0.46, 9.08],
      [0.9, 9.08],
      [0.8, 9.36],
      [0.56, 9.38],
    ],
    [0.36, 0.02],
    shade(WORN, 1.12)
  );
  piece(
    wall,
    [
      [0.56, 9.36],
      [0.76, 9.34],
      [0.7, 9.6],
      [0.52, 9.84],
      [0.5, 9.6],
    ],
    [0.26, 0.1],
    WORN
  );

  // The name, thin letters set well apart, and a dash each side.
  b.use(INCISED);

  for (const [i, letter] of [..."JENKINS"].entries())
    wall.letters(letter, [-1.2 + i * 0.63, 7.72, 0.036], 0.5, {
      flat: true,
      weight: 0.1,
    });

  for (const u of [-2.05, 3.32])
    patch(wall, around(u, 0.24), [7.96, 8.02], 0.036);
}

/** The thin mouldings that frame the front, stepping up at each end. */
function mouldings(wall: Elevation) {
  const { b } = wall;
  const [l, r] = RAISED;
  b.use(shade(CREAM, 1.06));
  wall.block([l - 0.05, r + 0.04], [7.36, 7.5], 0.08);

  for (const [u, end] of [
    [l - 0.05, -3.35],
    [r + 0.04, 4.6],
  ]) {
    const span: Span = [Math.min(u, end), Math.max(u, end)];
    wall.block(around(u, 0.05), [7.36, 7.96], 0.07);
    wall.block(span, [7.86, 7.96], 0.07);
    wall.block(around(end, 0.05), [4.2, 7.96], 0.06);
    wall.block(around(u, 0.04), [4.72, 7.36], 0.04);
  }

  // The sills run right across.
  wall.block([-2.5, 4], [4.62, 4.74], 0.12);
  b.use(shade(CREAM, 0.86));
  patch(wall, [-2.5, 0.3], [4.3, 4.33], 0.006);
  patch(wall, [1.14, 4], [4.3, 4.33], 0.006);
}

function upstairs(wall: Elevation) {
  const { b } = wall;
  b.use(CREAM);
  wall.skin(LONG, [3.3, 8], 0, [...BLIND, HATCH], -0.1);

  for (const { u, y } of BLIND) {
    b.use(shade(CREAM, 0.96));
    patch(wall, u, y, -0.1);
    b.use(shade(CREAM, 0.8));
    patch(wall, u, [6.18, 6.21], -0.095);
  }

  b.use(0x5a5a5a);
  patch(wall, HATCH.u, HATCH.y, -0.1);
  mouldings(wall);
  parapet(wall);
}

function verandah(wall: Elevation) {
  canopy(wall, LONG, {
    high: 4,
    low: 3.84,
    soffit: 3.3,
    reach: REACH,
    roof: 0x6c6c6c,
  });
  const v = REACH + 0.06;
  signboard(wall, LONG, FASCIA, v, 0x7a7a7a);
  signboard(wall, [LONG[0], 2.83], FASCIA, v + 0.03, 0x3e3e3e);
  stays(wall, [-3.5, -0.43, 1.81, 4.8], [5.45, 3.88], REACH - 0.15, {
    tone: 0xb8b8b8,
  });
  lamps(wall, LONG, 3.3, 1.3, 2.2);
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const { front } = shopFronts(b, "east", LONG, OUT);

  shopRow(
    front,
    glass,
    [
      { u: [-3.3, -1.7], across: 2, over: 2, show: "tables" },
      { u: [-1.45, -0.4], door: true, across: 1, over: 1 },
      { u: [-0.1, 0.8], across: 1, over: 1 },
      { u: [1.35, 3.1], across: 2, over: 2, show: "goods" },
      { u: [3.35, 4.45], door: true, across: 1, over: 1 },
    ],
    {
      foot: ground,
      top: 2.85,
      up: 3.3,
      line: 2.2,
      tone: 0x626262,
      frame: 0x909090,
      riser: 0.5,
      glow: 0x86,
      seed: 159,
      along: LONG,
    }
  );
  upstairs(front);
  b.use(CREAM);
  ends(front, LONG, [-0.8, 8], 0, -0.62);
  verandah(front);

  return { solid: b.build(), glass: glass.build() };
}

export const riddiford159: Civic = {
  id: "riddiford-159",
  name: "Jenkins building, 159 Riddiford Street",
  osm: 553204221,
  site: [1748977, 5424991.6, 21.2],
  // Its verandah, which runs on under the Baylis Building's.
  gone: [{ outline: without("east", [-23, 5], [10.8, 13.5]), high: 3.8 }],
  create,
};
