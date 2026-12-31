import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { flank } from "./courtenayParts";
import { sashes } from "./cubaParts";
import { Elevation, type Opening, type Span } from "./elevation";
import { footway, shopWindow } from "./ghuzneeParts";
import { around, patch } from "./officeFronts";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import { posts } from "./upperCubaParts";
import { roll } from "./weathered";
import type { Civic } from "./types";

// Cubana Apartments, 158 Cuba Street, from about 2009: a slab of flats only
// two rooms wide, end on to the street behind a box of rusted steel. The end
// has a stack of glass-fronted balconies, beside panels that are rusted and
// grey by turns and a flank of blue-grey sheets.
//
// The council's block is behind it, less the solid lump it has for the
// balconies, and its canopy. The street's end is off an estate agent's two
// photos of 2018, and the long sides and the back are from the council's
// aerial photos (2022).
//
// Guessed: what's under the canopy, which is glass with a dark frame, and is
// drawn solid here.

const LINE: Place[] = [
  [15.1, 11.5],
  [17.9, 5.3],
];

const RUST = 0x565656;
const CLAD = 0x4e4e4e;
const SEAM = 0x3e3e3e;
const PANEL = 0x969696;
const RAW = 0x7c7c7c;
const RECESS = 0x6a6a6a;
const STEEL = 0x444444;
const CONCRETE = 0x8a8a8a;

/** From one floor to the next, and the balconies' floors. */
const STOREY = 3.23;
const BALCONIES = Array.from({ length: 5 }, (_, i) => 10.2 + STOREY * i);

/** How far back the tower's end is, its balconies' edge, and their wall. */
const FLANK = -3.63;
const EDGE = -4;
const INNER = -5.54;

const TOP = 27.3;

const ground = (u: number) => -0.3 - u * 0.03;

/** The box of rusted steel over the street, and the lobby beside it. */
function box(end: Elevation, glass: PaneBuilder) {
  const { b } = end;
  const [l, r]: Span = [2.26, 6.9];
  const [low, high]: Span = [3.55, 8.88];
  const window: Opening = { u: [3.4, 5.86], y: [4.3, 6.52] };
  b.use(RUST);
  end.skin([l, r], [low, high], 0.32, [window], 0.06);

  for (const [u, side] of [
    [l, -1],
    [r, 1],
  ] as const)
    flank(end, u, side, [low, high], 0.32, -0.2);
  b.use(0x4c4c4c);
  end.block([l - 0.02, r + 0.02], [high - 0.02, high + 0.06], 0.36, -0.2);

  // The seams between its plates.
  for (const y of [5.45, 7.2])
    for (const u of [
      [l, y > 6.6 ? r : window.u[0]],
      [y > 6.6 ? l : window.u[1], r],
    ] satisfies Span[])
      patch(end, u, around(y, 0.012), 0.326);

  for (const u of [3.4, 4.63, 5.86])
    patch(end, around(u, 0.012), [6.6, high], 0.326);
  b.use(0x9c9c9c);
  end.surround(window, 0.07, 0.35, 0.3);
  end.block([3.3, 5.96], [4.16, 4.3], 0.42, 0.3);
  sashes(end, glass, window, {
    v: 0.14,
    paint: 0x8a8a8a,
    meet: 0,
    lit: 1,
    glow: 0x60,
  });

  // At the street: glass under the box, and glass all the way up the lobby.
  b.use(STEEL);
  end.skin(
    [l, r],
    [-1.2, low],
    0.12,
    [
      { u: [2.6, 4.5], y: [-0.1, 2.95] },
      { u: [4.75, 6.6], y: [-0.1, 2.95] },
    ],
    -0.05
  );

  for (const [i, u] of (
    [
      [2.6, 4.5],
      [4.75, 6.6],
    ] satisfies Span[]
  ).entries())
    shopWindow(
      end,
      glass,
      { u, y: [-0.1, 2.95] },
      {
        v: 0.03,
        across: 2,
        frame: 0x5a5a5a,
        show: "tables",
        seed: 158 + i,
      }
    );

  const lobby: Opening = { u: [0.35, 2.05], y: [-0.36, 4.7] };
  b.use(CONCRETE);
  end.skin([0, l], [-1.2, 5.05], 0.06, [lobby], -0.02);
  sashes(end, glass, lobby, {
    v: 0.01,
    paint: STEEL,
    meet: 0.5,
    across: 2,
    lit: 1,
    glow: 0x70,
  });
  b.use(CONCRETE);
  end.block([0, l], [5.05, 5.16], 0.12, -0.3);
}

/** Glass on a dark steel frame over the footpath. */
function canopy(end: Elevation) {
  const { b } = end;
  const [l, r]: Span = [0.04, 6.84];
  const [foot, reach] = [3.36, 2.66];
  b.use(0x8c8c8c);
  end.block([l, r], [foot + 0.12, foot + 0.15], reach, 0.1);
  b.use(STEEL);

  for (const v of [0.4, 1.5, reach])
    end.block([l, r], [foot, foot + 0.12], v + 0.03, v - 0.03);

  for (let i = 0; i <= 8; i++)
    end.block(
      around(l + 0.03 + ((r - l - 0.06) * i) / 8, 0.025),
      [foot + 0.04, foot + 0.19],
      reach + 0.02,
      0.1
    );
  posts(end, [0.35, 3.5, 6.5], reach - 0.25, ground, foot, 0.055);
  b.use(0x808080, 0xffffff);

  for (const u of [1.2, 3.4, 5.7])
    end.block(around(u, 0.06), [foot - 0.02, foot + 0.06], 1.36, 1.24, "hung");
}

/** The tower's end: its sheeted flank, the panels, and the balconies. */
function tower(end: Elevation, glass: PaneBuilder) {
  const { b } = end;
  b.use(CLAD);
  patch(end, [0.04, 2.76], [5, TOP - 0.04], FLANK);
  b.use(SEAM);

  for (let y = 5.9; y < TOP - 0.3; y += 0.92)
    patch(end, [0.04, 2.76], around(y, 0.013), FLANK + 0.006);
  b.use(SEAM);
  flank(end, 2.76, 1, [7.4, TOP - 0.04], FLANK, INNER);

  // The low windows at its corner, one to a floor, in pale boxes.
  for (let i = 0; i < 6; i++) {
    const y = 8.7 + STOREY * i;
    b.use(0xb0b0b0);
    end.block([1.55, 2.66], [y - 0.36, y + 0.3], FLANK + 0.1, FLANK);
    end.glaze(
      glass,
      { u: [1.63, 2.58], y: [y - 0.28, y + 0.22] },
      { v: FLANK + 0.17, across: 1, lit: 0.5, glow: 0x70, seed: i * 17 }
    );
  }

  // The flats' own glass, behind the balconies.
  for (const [i, floor] of [7.4, ...BALCONIES].entries()) {
    const head = i === 5 ? 26.2 : floor + STOREY - 0.62;

    for (const [k, u] of (
      [
        [3.5, 4.9],
        [4.9, 6.35],
      ] satisfies Span[]
    ).entries())
      sashes(
        end,
        glass,
        { u, y: [floor + 0.05, head] },
        {
          v: INNER + 0.1,
          paint: STEEL,
          meet: 0,
          lit: 0.55,
          glow: 0x80,
          seed: i * 5 + k * 91 + 3,
        }
      );
    b.use(0x747474);
    patch(end, [2.76, 6.46], [head, head + 0.6], INNER + 0.13);
  }

  for (const floor of BALCONIES) {
    b.use(CONCRETE);
    end.block([3.42, 6.5], [floor - 0.22, floor], EDGE, INNER);
    // Glass in a pale frame, along the front and round the side.
    b.use(0x868686);
    end.block([3.95, 6.46], [floor + 0.1, floor + 1], EDGE - 0.02, EDGE - 0.05);
    end.block([6.42, 6.46], [floor + 0.1, floor + 1], EDGE - 0.05, INNER);
    b.use(0xb0b0b0);
    end.block([3.92, 6.5], [floor + 1, floor + 1.06], EDGE + 0.01, EDGE - 0.07);
    end.block([6.42, 6.5], [floor + 1, floor + 1.06], EDGE - 0.07, INNER);

    for (const u of [3.95, 5.2, 6.46])
      end.block(
        around(u, 0.025),
        [floor, floor + 1],
        EDGE,
        EDGE - 0.06,
        "upright"
      );
  }

  // Rusted and grey by turns, each between two of the floors, with a post in
  // front of them all the way up.
  for (const [i, floor] of [7.4, ...BALCONIES].entries()) {
    const y: Span = i ? [floor - 0.75, floor + 1.05] : [8.6, 9.2];
    b.use(i % 2 ? 0x5a5a5a : 0x767676);
    end.block([2.86, 3.66], y, EDGE + 0.12, EDGE - 0.02);
    b.use(STEEL);
    end.block(
      [2.84, 3.68],
      [y[0] - 0.04, y[0] + 0.03],
      EDGE + 0.14,
      EDGE - 0.5
    );
    end.block(
      [2.84, 3.68],
      [y[1] - 0.03, y[1] + 0.04],
      EDGE + 0.14,
      EDGE - 0.5
    );
  }

  b.use(STEEL);

  for (const u of [3.76, 2.84])
    end.block(around(u, 0.05), [8.4, 26.6], EDGE + 0.2, EDGE + 0.08, "upright");

  // The frame over the top one.
  end.block([2.8, 6.5], [26.46, 26.6], EDGE + 0.2, EDGE + 0.04);
  end.block([6.36, 6.5], [26.46, 26.6], EDGE + 0.04, INNER);
  end.block([2.8, 2.92], [26.46, 26.6], EDGE + 0.04, INNER);
  end.block(
    [6.38, 6.48],
    [BALCONIES[4], 26.5],
    EDGE + 0.12,
    EDGE + 0.02,
    "upright"
  );
}

/** A long low window flat on a wall, in so many lights. */
function slot(
  wall: Elevation,
  glass: PaneBuilder,
  u: Span,
  y: Span,
  across: number,
  row = false
) {
  const { b } = wall;
  const seed = u[0] * 3 + y[0] * 11;
  wall.glaze(
    glass,
    { u, y },
    { v: 0.115, across: 1, lit: 0.4, glow: 0x6c, seed }
  );
  b.use(STEEL);

  for (let i = 0; i <= across; i++)
    patch(wall, around(u[0] + ((u[1] - u[0]) * i) / across, 0.03), y, 0.13);

  if (row) patch(wall, u, around((y[0] + y[1]) / 2, 0.06), 0.13);
}

const middling = ([l, r]: Span, width: number): Span => [width - r, width - l];

/** The long side to the south-west, over the car park. */
function south(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [-23.2, -5.6], [11.9, 9.94]);
  const { length } = wall;
  b.use(PANEL);
  patch(wall, [2.2, 15.6], [7.35, TOP - 0.05], 0.05);
  patch(wall, [22.8, 36.35], [7.35, TOP - 0.05], 0.05);
  b.use(RAW);
  patch(wall, [15.6, 22.8], [7.35, TOP - 0.05], 0.045);
  b.use(CLAD);
  patch(wall, [0, 2.2], [7.35, TOP - 0.05], 0.045);
  patch(wall, [36.35, length], [7.35, TOP - 0.05], 0.045);
  b.use(0x6a6a6a);

  for (let i = 0; i < 5; i++)
    patch(wall, [15.6, 22.8], around(10.6 + STOREY * i, 0.03), 0.052);

  for (const u of [15.6, 18.05, 20.2, 22.8])
    patch(wall, around(u, 0.025), [7.35, TOP - 0.05], 0.054);
  b.use(PANEL);
  wall.block([0, length], [7.2, 7.38], 0.1);

  // Each flat has a low window at one end and a higher one at the other, with
  // a grey strip in the wall between.
  for (let i = 0; i < 6; i++) {
    const y = 8.95 + 3.22 * i;

    for (const flip of [false, true]) {
      const at = (u: Span) => (flip ? middling(u, 38.55) : u);
      b.use(RECESS);
      patch(wall, at([4.75, 12.4]), [y + 0.3, y + 0.72], 0.056);
      slot(wall, glass, at([4.85, 7.45]), [y - 0.3, y + 0.26], 6);
      slot(wall, glass, at([12.4, 14.8]), [y + 0.28, y + 0.74], 6);
    }
  }
}

/** The long side to the north-east, with two stacks of balconies in it. */
function north(b: ModelBuilder, glass: PaneBuilder) {
  const wall = new Elevation(b, [20.3, 6.5], [-20, -11.5]);
  const high = TOP - 0.05;
  b.use(PANEL);
  patch(wall, [8.3, 18.5], [7.35, high], 0.05);
  patch(wall, [32.9, 42.3], [7.35, high], 0.05);
  b.use(RAW);
  patch(wall, [18.5, 22.1], [7.35, high], 0.045);
  patch(wall, [28.95, 32.9], [7.35, high], 0.045);
  b.use(PANEL);
  wall.block([28.9, 44], [7.2, 7.38], 0.1);

  for (let i = 0; i < 6; i++) {
    const y = 9.2 + 3.22 * i;

    for (const flip of [false, true]) {
      const at = (u: Span) => (flip ? middling(u, 50.85) : u);

      if (i > 3) {
        slot(wall, glass, at([9, 17.8]), [y - 1.3, y + 0.35], 8, true);
        continue;
      }

      const low = flip ? -0.28 : 0;
      b.use(RECESS);
      patch(wall, at([11.6, 15.2]), [y - 0.2, y + 0.3], 0.056);
      slot(wall, glass, at([9, 11.6]), [y - 0.3 + low, y + 0.3 + low], 6);
      slot(wall, glass, at([15.2, 17.7]), [y - 0.02, y + 0.3], 6);
    }
  }

  for (const [l, r] of [
    [22.2, 24.1],
    [26.75, 28.85],
  ] satisfies Span[])
    for (let i = 0; i < 6; i++) {
      const floor = 7.35 + STOREY * i;
      b.use(0x3e3e3e, roll(i * 7 + l) < 0.4 ? 0x505050 : 0x0c0c0c);
      patch(wall, [l, r], [floor, floor + STOREY], -0.5);
      b.use(0xa0a0a0);
      wall.block([l, r], [floor - 0.16, floor + 0.98], 0.04, -0.5);
    }
}

/** The far end: more balconies, and panels like those on the street's. */
function west(b: ModelBuilder, glass: PaneBuilder) {
  const balconies = new Elevation(b, [-20, -11.4], [-21.2, -8.9]);
  const strip = new Elevation(b, [-22.2, -9.4], [-22.8, -8]);

  for (let i = 0; i < 5; i++) {
    const floor = 7.35 + STOREY * i;
    const u: Span = [0.1, balconies.length - 0.1];
    sashes(
      balconies,
      glass,
      { u, y: [floor + 0.3, floor + 2.7] },
      {
        v: 0.08,
        paint: STEEL,
        meet: 0,
        across: 3,
        lit: 0.5,
        glow: 0x70,
        seed: i + 60,
      }
    );
    b.use(CONCRETE);
    balconies.block([0, balconies.length], [floor - 0.1, floor + 0.1], 0.9, 0);
    b.use(0x969696);
    balconies.block(u, [floor + 0.1, floor + 1.1], 0.88, 0.84);
    b.use(i % 2 ? 0x6a6a6a : 0x868686);
    patch(strip, [0.05, strip.length - 0.05], [floor - 0.3, floor + 1.1], 0.05);
    b.use(0x3e3e3e);
    patch(
      strip,
      [0.05, strip.length - 0.05],
      [floor + 1.1, floor + 2.9],
      0.045
    );
  }
}

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [start, stop] = LINE;
  const end = new Elevation(b, start, stop);
  box(end, glass);
  canopy(end);
  tower(end, glass);
  south(b, glass);
  north(b, glass);
  west(b, glass);

  return { solid: b.build(), glass: glass.build() };
}

export const cubanaApartments: Civic = {
  id: "cubana-apartments",
  name: "Cubana Apartments",
  osm: 256814953,
  site: [1748613.7, 5427079.7, 12.1],
  gone: [
    // The canopy, and the lump in place of the balconies.
    {
      outline: footway(
        [
          [14.5, 11.6],
          [17.6, 4.7],
        ],
        3.6
      ),
      high: 3.8,
    },
    {
      outline: [
        [12.45, 7.65],
        [14.35, 3.35],
        [12.75, 2.7],
        [10.85, 7],
      ],
      high: 24.6,
    },
  ],
  create,
};
