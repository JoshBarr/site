import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  blackwell,
  corners,
  CREAM,
  doors,
  DOWN,
  panelled,
  street,
  up,
} from "./blairParts";
import type { Elevation, Opening } from "./elevation";
import { pierced } from "./lowerCubaParts";
import { around, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { ribs } from "./wakefieldParts";

// The right half of the Blackwell Building, 13 to 19 Blair Street, a produce
// warehouse of 1905: the mirror image of blackwellBuilding.ts upstairs, with
// the building's name on the panel of its end bay. Three Sisters, a brewery,
// opened its bar here in January 2026, behind the wide green doorways a bar
// before it put in.
//
// The council's block has the walls and roof. The front was measured off an
// agent's photo taken square on (listed in January 2026), and the council's
// from the air (2022).
//
// Guessed: how far things stand out, and what's behind the glass.

const GREEN = 0x7a7a7a;
const DARK = 0x464646;
const EDGE = 0x565656;
const LOUVRE = 0x404040;
const INK = 0xb8b8b8;

const STREET = 0.34;
const GLASS = 0.14;

/** What shows through a pair of doors: a counter, and bottles behind it. */
function bar17(wall: Elevation, { u: [l, r], y: [foot] }: Opening) {
  const { b } = wall;
  b.use(0x5c5c5c, 0x3c3c3c);
  patch(wall, [l, r], [foot + 0.6, foot + 1.12], GLASS - 0.045);
  b.use(0x484848, 0x141414);

  for (const y of [1.75, 2.15])
    patch(wall, [l, r], [foot + y, foot + y + 0.04], GLASS - 0.045);

  for (let i = 0; i < 9; i++) {
    const u = l + 0.2 + ((r - l - 0.4) * i) / 8;
    b.use(i % 3 ? 0x5e5e5e : 0x7c7c7c, i % 2 ? 0x1c1c1c : 0x343434);
    patch(
      wall,
      around(u, 0.05),
      [foot + 1.79, foot + 1.98 + 0.06 * (i % 3)],
      GLASS - 0.042
    );
  }
}

export const blair17: Civic = {
  id: "blair-17",
  name: "Blackwell Building, 17 to 19 Blair Street",
  osm: 919975835,
  site: [1749325.4, 5427144.2, 2.7],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = street(b, [4.0, -33.1]);
    blackwell(wall, glass, 1, "THE BLACKWELL BUILDING");

    const door: Opening = {
      u: [25.52, 26.5],
      y: [up(26, 0.2), up(26, 3.25)],
      rise: 0.42,
    };

    const wide: Opening = { u: [27.35, 30.86], y: [up(29, 0), up(29, 3.35)] };
    const other: Opening = { u: [31.62, 34.5], y: [up(33, 0), up(33, 3.35)] };

    b.use(CREAM);
    pierced(
      wall,
      [25.17, 35.27],
      [DOWN, 4.3],
      STREET,
      [door, wide, other],
      0.06
    );

    for (const hole of [wide, other]) corners(wall, hole, 0.5, STREET, 0.06);

    for (const [l, r, v] of [
      [26.62, 27.22, 0.44],
      [30.96, 31.56, 0.48],
      [34.66, 35.27, 0.52],
    ]) {
      wall.block([l, r], [DOWN, 4.24], v, 0.2, "upright");
      wall.block([l - 0.03, r + 0.03], [DOWN, up(l, 0.3)], v + 0.05, 0.2);
    }

    wall.surround(door, 0.1, STREET + 0.05, STREET);

    // Number 19, its dark door panelled under a light with its number on.
    doors(wall, glass, door, {
      v: GLASS,
      paint: DARK,
      leaves: 1,
      over: 0.82,
      seed: 31,
    });
    b.use(DARK);
    const leaf = [door.y[0], door.y[1] - 0.9] as const;
    patch(wall, door.u, leaf, GLASS + 0.05);

    const tall = leaf[1] - leaf[0];
    panelled(
      wall,
      door.u,
      [
        [leaf[0] + tall * 0.06, leaf[0] + tall * 0.3],
        [leaf[0] + tall * 0.36, leaf[0] + tall * 0.72],
        [leaf[0] + tall * 0.78, leaf[0] + tall * 0.95],
      ],
      GLASS + 0.055,
      [DARK, EDGE]
    );
    b.use(INK);
    wall.letters("19", [26.01, up(26, 2.6), GLASS + 0.05], 0.26, {
      flat: true,
    });

    // The bar's doorways: green frames and doors, louvres over them.
    for (const [hole, split, seed] of [
      [wide, 28.55, 41],
      [other, 33.9, 47],
    ] as const) {
      const [l, r] = hole.u;
      const [foot, top] = hole.y;
      const over = foot + 2.62 * 1.15;
      const side = split - l < 2;

      const [pair, light]: Opening[] = side
        ? [
            { u: [split, r - 0.08], y: [foot, over] },
            { u: [l + 0.08, split], y: [foot, over] },
          ]
        : [
            { u: [l + 0.08, split], y: [foot, over] },
            { u: [split, r - 0.08], y: [foot, over] },
          ];

      doors(wall, glass, pair, {
        v: GLASS,
        paint: GREEN,
        leaves: 2,
        kick: 0.62,
        seed,
      });
      bar17(wall, pair);

      if (side)
        doors(wall, glass, light, {
          v: GLASS,
          paint: GREEN,
          leaves: 1,
          kick: 0.72,
          seed: seed + 2,
        });
      else {
        b.use(GREEN);
        patch(wall, light.u, light.y, GLASS + 0.04);
      }

      // The bar's name on each door's glass, too small to read.
      b.use(INK, 0x707070);
      const half = (pair.u[1] - pair.u[0]) / 2;

      for (const i of [0.5, 1.5])
        patch(
          wall,
          around(pair.u[0] + half * i, half * 0.34),
          around(foot + 1.62, 0.035),
          GLASS + 0.012
        );

      b.use(LOUVRE);
      patch(wall, [l, r], [over, top], 0.1);
      b.use(EDGE);
      ribs(wall, [l + 0.08, r - 0.08], [over + 0.1, top - 0.08], 7, 0.15, 0.1);
      b.use(GREEN);
      wall.block([l, r], [over - 0.02, over + 0.12], 0.27, 0.1);

      for (const u of [
        [l, l + 0.09],
        [r - 0.09, r],
      ] as const)
        patch(wall, u, [foot, top], 0.2);

      corners(wall, hole, 0.56, 0.2, 0.16);
    }

    // A case for the menu on the pier between them.
    b.use(GREEN);
    wall.block([31.02, 31.5], [up(31, 1.25), up(31, 2.35)], 0.6, 0.4);
    b.use(LOUVRE);
    patch(wall, [31.08, 31.44], [up(31, 1.32), up(31, 2.28)], 0.604);

    return { solid: b.build(), glass: glass.build() };
  },
};
