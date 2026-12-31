import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Opening, type Span } from "./elevation";
import { around } from "./officeFronts";
import { PaneBuilder } from "./shapes";
import { plainWindows } from "./upperCubaParts";
import type { Civic } from "./types";

// The north annexe of the People's Palace Hotel, 203 to 205 Cuba Street (1904,
// with a floor added in 2003).
//
// Its front, its verandah and the signs on its north wall are part of the hotel
// itself, in peoplesPalace.ts, as it's all one front in life. Here is only what
// that leaves plain: the windows in the wall over the Downes Building, and the
// two columns of them at the back, all from the council's aerial photos (2022)
// and the top of the first off Heritage New Zealand's photo of the corner by
// Chris Horwell (2021).
//
// Guessed: which of them are lit.

const TRIM = 0xb0b0b0;
const SASH = 0x5a5a5a;
const PIPE = 0x747474;

const pair = (y: Span): Opening[] => [
  { u: [1.75, 2.55], y },
  { u: [3.58, 4.36], y },
];

export const peoplesPalaceNorth: Civic = {
  id: "peoples-palace-north",
  name: "People’s Palace, North Annexe",
  osm: 261174386,
  site: [1748611.4, 5426965.6, 14.7],
  create() {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();
    const north = new Elevation(b, [5.5, -2], [-6.9, -7.5]);
    const back = new Elevation(b, [6.1, 7], [8.9, 0.6]);
    const look = { paint: SASH, sill: TRIM, lit: 0.5 };

    plainWindows(
      north,
      glass,
      [
        ...[2.3, 5.68, 8.08, 11.52].map((u): Opening => ({
          u: around(u, 0.41),
          y: [16.04, 17.5],
        })),
        { u: [1.9, 2.7], y: [13, 14.3] },
        { u: [6.9, 7.7], y: [13, 14.4] },
        { u: [8.76, 9.58], y: [13, 14.4] },
        { u: [7, 7.84], y: [9.95, 11.1] },
      ],
      look
    );
    plainWindows(north, glass, [{ u: [2.64, 4.02], y: [9.35, 10.35] }], {
      ...look,
      meet: 0,
      across: 2,
    });
    plainWindows(
      back,
      glass,
      [
        [16.3, 17.8],
        [12.85, 14.15],
        [8.95, 10.55],
        [5.3, 7.05],
      ].flatMap(([low, high]) => pair([low, high])),
      look
    );

    // The ledge where the old wall stops, and those between the back's floors.
    b.use(TRIM);
    north.moulding(
      [0.02, 11.9],
      [
        [0, 11.94],
        [0.12, 12],
        [0.12, 12.14],
        [0, 12.2],
      ]
    );

    for (const y of [10.72, 7.56, 3.9])
      back.block([0, 6.2], [y, y + 0.16], 0.1);
    b.use(PIPE);
    back.block([2.72, 2.82], [0, 18.6], 0.14, 0.02, "upright");

    return { solid: b.build(), glass: glass.build() };
  },
};
