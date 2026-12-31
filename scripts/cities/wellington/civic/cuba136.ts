import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { shops } from "./cubaParts";
import type { Elevation, Opening, Span } from "./elevation";
import { bars, fronts } from "./ghuzneeParts";
import { pierced } from "./lowerCubaParts";
import { around, bar, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { type Look, PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// 136 Cuba Street, at the south end of Cuba Mall: a low concrete shop of the
// 1980s, with ribs up its wall that stand a little over the top, and a small
// white window in the foot of each bay. The balcony of slats from number 134
// next door runs on over half of it, with a plain board over the rest.
//
// The council's block is behind it. The front is off Paora's photo of December
// 2025 on Wikimedia Commons, taken from the corner of Ghuznee Street, and set
// out from the council's aerial photos (2022).
//
// Guessed: the shops at its foot, which a truck hides. The wall has a painting
// from end to end, left off here.

const CONCRETE = 0x868686;
const RIB = 0x949494;
const FRAME = 0xb4b4b4;
const TIMBER = 0x6c6c6c;
const DARK = 0x464646;

const LENGTH = 10.3;
const TOP = 6.36;

const LINE: Place[] = [
  [7.2, 9.6],
  [11.4, 0.2],
];

/** Where each rib is, and the window just before it. */
const RIBS = [1.4, 3, 4.65, 6.45, 8.1, 9.75];

const HOLES = RIBS.map((u): Opening => ({
  u: [u - 0.92, u - 0.24],
  y: [4.1, 5.02],
}));

const PANE: Look = { tone: 0.035, day: 0.62, night: 0.12, mesh: 0 };

const foot = (u: number) => -0.42 - 0.027 * u;

function upper(wall: Elevation, glass: PaneBuilder) {
  const { b } = wall;
  b.use(CONCRETE);
  pierced(wall, [0, LENGTH], [2.9, TOP], 0, HOLES, -0.18);
  wall.block([0, LENGTH], [TOP - 0.02, TOP + 0.05], 0.04, -0.4);

  for (const [i, hole] of HOLES.entries()) {
    const { u, y } = hole;
    wall.glaze(glass, hole, {
      v: -0.1,
      across: 1,
      lit: 0.4,
      glow: 0x70,
      seed: i + 63,
      look: PANE,
    });
    b.use(FRAME);

    for (const side of [
      [u[0], u[0] + 0.07],
      [u[1] - 0.07, u[1]],
    ] satisfies Span[])
      patch(wall, side, y, -0.06);

    for (const line of [
      [y[0], y[0] + 0.07],
      [y[1] - 0.07, y[1]],
    ] satisfies Span[])
      patch(wall, u, line, -0.06);

    b.use(RIB);
    bar(wall, [u[0] - 0.05, u[1] + 0.05], [y[1] + 0.02, y[1] + 0.09], 0.05);
  }

  b.use(RIB);

  for (const u of RIBS)
    wall.block(around(u, 0.17), [2.9, TOP + 0.17], 0.16, -0.25);
}

/** The slatted balcony, at the same heights as the one it carries on from. */
function balcony(wall: Elevation) {
  const { b } = wall;
  const span: Span = [5, LENGTH + 0.02];
  const out = 2.45;

  for (const [tone, y, up] of [
    [0x5c5c5c, 3, 1],
    [0x9a9a9a, 2.74, -1],
  ]) {
    b.use(tone);
    wall.face(
      [
        [span[0], y, 0],
        [span[1], y, 0],
        [span[1], y, out],
        [span[0], y, out],
      ],
      [0, up, 0]
    );
  }

  b.use(TIMBER);
  wall.block(span, [2.7, 3.02], out, out - 0.05);
  ends(wall, span, [2.7, 3.02], out);
  bars(wall, span, [2.62, 4.12], out + 0.03, {
    every: 0.135,
    wide: 0.075,
    rail: 0,
  });
  wall.block(span, [4.1, 4.18], out + 0.08, out - 0.08);

  for (const u of [5.07, 7.66])
    wall.block(around(u, 0.07), [2.6, 4.24], out + 0.1, out - 0.04);

  // Round its open end.
  wall.block([5, 5.06], [4.1, 4.18], out, 0);

  for (let v = 0.2; v < out; v += 0.27)
    wall.face(
      [
        [4.99, 2.64, v],
        [4.99, 2.64, v + 0.09],
        [4.99, 4.1, v + 0.09],
        [4.99, 4.1, v],
      ],
      [-1, 0, 0]
    );

  b.use(0x808080, 0xffffff);

  for (const u of [6.4, 8.9])
    wall.block(around(u, 0.25), [2.68, 2.74], 1.4, 1.28, "hung");
}

/** The flat verandah over the other half, with a tall blank board. */
function canopy(wall: Elevation) {
  const { b } = wall;
  const span: Span = [0.02, 4.92];
  b.use(0x626262);
  wall.block(span, [3.02, 3.14], 2.5, 0);
  b.use(0x747474);
  wall.block(span, [2.86, 3.78], 2.6, 2.5);
  b.use(DARK);
  wall.block(span, [3.78, 3.84], 2.62, 2.48);
  b.use(0x808080, 0xffffff);

  for (const u of [1.3, 3.6])
    wall.block(around(u, 0.3), [2.96, 3.02], 1.4, 1.28, "hung");
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);

  upper(wall, glass);
  shops(
    wall,
    glass,
    [
      { span: [0.5, 4.3], door: [2.5, 3.5], seed: 12 },
      { span: [4.9, 7.3], seed: 23 },
      { span: [7.7, 9.8], door: [7.8, 8.8], seed: 34 },
    ],
    { foot, top: 2.35, tone: 0x5e5e5e, frame: DARK, riser: 0.4, back: -0.2 }
  );
  b.use(CONCRETE);
  ends(wall, [0, LENGTH], [-1.2, TOP], 0, -0.3);
  b.use(DARK);
  wall.block([5.1, 9.9], [2.3, 2.66], 0.08);
  balcony(wall);
  canopy(wall);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba136: Civic = {
  id: "cuba-136",
  name: "136 Cuba Street",
  osm: 1027605027,
  site: [1748652.3, 5427147.2, 10.5],
  // The council's verandah.
  gone: [
    {
      outline: [
        [6.86, 10],
        [11.46, -0.32],
        [14.5, 1.05],
        [9.9, 11.4],
      ],
      high: 4.2,
    },
  ],
  create,
};
