import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { blackwell, CREAM, doors, DOWN, street, up } from "./blairParts";
import type { Opening, Span } from "./elevation";
import { around, bar, patch } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";
import { roundSign } from "./wakefieldParts";
import { awning } from "./warehouseParts";

// The left half of the Blackwell Building, 13 to 19 Blair Street: a produce
// warehouse of 1905, slate blue over a cream street floor, its windows in
// pairs between piers and an arched bay at each end. The other half, with the
// name on it, is blair17.ts. Fratelli, an Italian restaurant, has been in this
// one since 2009.
//
// The council's block has the walls and roof. The front was measured off an
// agent's photo taken square on (listed in January 2026), and the council's
// from the air (2022).
//
// Guessed: how far things stand out, how far the restaurant's door is set
// back, and what's behind the glass.

const BLACK = 0x3e3e3e;
const TIMBER = 0x484848;
const WHITE = 0xc0c0c0;
const INK = 0xb8b8b8;

const STREET = 0.34;
const GLASS = 0.12;

export const blackwellBuilding: Civic = {
  id: "blackwell-building",
  name: "Blackwell Building, 13 to 15 Blair Street",
  osm: 919975834,
  site: [1749329.5, 5427156, 2.7],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const wall = street(b, [-0.1, -21.3]);
    blackwell(wall, glass, -1);

    const entry: Opening = { u: [16.15, 18.35], y: [up(17, 0), up(17, 2.95)] };
    const front: Opening = { u: [19.5, 23.42], y: [up(22, 0.25), up(22, 3.1)] };

    const door: Opening = {
      u: [23.68, 24.66],
      y: [up(24, 0.2), up(24, 3.25)],
      rise: 0.42,
    };

    b.use(CREAM);
    wall.skin([15.07, 25.17], [DOWN, 4.3], STREET, [entry, front, door], 0.06);

    // Piers, and the arch the two street doors in the middle share a look of.
    for (const [l, r, v] of [
      [15.07, 15.85, 0.52],
      [18.45, 19.05, 0.48],
    ]) {
      wall.block([l, r], [DOWN, 4.24], v, 0.2, "upright");
      wall.block([l - 0.03, r + 0.04], [DOWN, up(l, 0.35)], v + 0.05, 0.2);
    }

    wall.surround(door, 0.1, STREET + 0.05, STREET);

    // The restaurant's way in, under its sign.
    doors(wall, glass, entry, {
      v: GLASS,
      paint: TIMBER,
      leaves: 2,
      over: 0.62,
      seed: 5,
    });
    const box: Span = [up(17, 2.95), up(17, 3.6)];
    b.use(BLACK);
    wall.block([15.2, 18.3], box, 0.86, 0.2);
    b.use(WHITE);
    patch(wall, [15.5, 17.8], [box[0] + 0.1, box[1] - 0.1], 0.864);

    // Its four doors on to the street, a black awning over them.
    doors(wall, glass, front, {
      v: GLASS,
      paint: BLACK,
      leaves: 4,
      over: 0.6,
      show: "tables",
      seed: 9,
    });
    b.use(TIMBER);
    wall.block([19.15, 23.5], [DOWN, up(22, 0.25)], 0.62, 0.2);

    const [high, low] = [up(21, 4), up(21, 3.26)];
    awning(wall, [18.35, 23.45], {
      from: 0.3,
      high,
      out: 1.5,
      low,
      fringe: 0.2,
      tone: BLACK,
    });
    roundSign(wall, [18.42, 6.05], {
      from: 0.72,
      wide: 0.62,
      tall: 0.68,
      rim: 0x5a5a5a,
      board: 0xc0c0c0,
    });
    b.use(0x4a4a4a);
    bar(wall, around(18.42, 0.03), [6, 6.06], 0.8, 0.5);

    // Number 15, which goes up to the floors over it.
    doors(wall, glass, door, {
      v: GLASS,
      paint: WHITE,
      leaves: 1,
      kick: 0.55,
      over: 0.85,
      seed: 14,
    });
    b.use(INK);
    wall.letters("15", [24.17, up(24, 2.62), GLASS + 0.05], 0.26, {
      flat: true,
    });

    return { solid: b.build(), glass: glass.build() };
  },
};
