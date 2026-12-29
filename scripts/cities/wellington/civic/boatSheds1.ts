import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import {
  apron,
  behind,
  clerestory,
  doors,
  endWall,
  gables,
  hood,
  lamp,
  type Line,
  panels,
  recessed,
  RED,
  roofs,
  streetWall,
  TRIM,
  WHITE,
  YELLOW,
} from "./boatShedParts";
import { strip } from "./chapelParts";
import { Elevation, type Opening, type Span } from "./elevation";
import type { Place } from "./plan";
import { PaneBuilder } from "./shapes";
import type { Civic } from "./types";

// The first row of boat sheds at Clyde Quay, 1905: thirteen gables of white
// boarded concrete on the slip, blue doors under them with red panels beside
// one pair and yellow beside the next, and a brick wall on Oriental Parade no
// higher than people's chests.
//
// All of it is modelled, on the walls and heights of the council's block. The
// doors' and panels' places are off the council's aerial photos of 2022, the
// rest of the front off Bernard Spragg's photo of 2023 and Michael Coghlan's of
// 2016, the wall on the street off another of Coghlan's, and the roofs off the
// aerial photos of 2025.
//
// Guessed: the numbers 4 to 13, counted on from the 1, 2 and 3 in the photos,
// and the brick on the short side to the west, which is only just in one.

const GROUND = -0.73;
const HEAD = 1.33;
const HOOD = 1.52;
const VALLEY = 1.78;
const PEAK = 2.6;
const TOP = 2.48;

/** The front from its east end, and the walls on the street behind it. */
const FRONT: [Place, Place] = [
  [28.1, -3.8],
  [-22.2, -1.2],
];

const EAST: Place = [28.75, 3.05];
const BEND: Place = [-16.65, 5.55];
const WEST: Place = [-22.6, -0.75];
const STREET = [EAST, BEND, WEST];

/** The middle of each pair of doors, from 13 at the east end down to 2. */
const MIDDLES = [
  1.48, 4.9, 8.38, 11.83, 15.3, 18.8, 22.4, 25.88, 29.35, 32.85, 36.4, 39.85,
];

/** The bay with a window and no doors, and number 1. */
const STORE = 42.85;
const LAST = 46.1;

const DOOR = 2.36;
const PANEL: Span = [-0.5, 1.1];

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const e = new Elevation(b, ...FRONT);
  const end = e.length;

  const line = (u: number): Line => ({ u, back: behind(e, u, STREET) });
  const middles = [...MIDDLES, STORE, LAST];

  const valleys: Line[] = [
    { u: 0, back: EAST },
    ...middles.slice(1).map((u, i) => line((u + middles[i]) / 2)),
    line(47.95),
  ];

  const ridges: Line[] = [...middles.map(line), { u: end, back: WEST }];

  roofs(b, e, {
    valleys: [...valleys, { u: end, back: WEST }],
    ridges,
    street: STREET,
    low: VALLEY,
    high: PEAK,
    back: TOP - 0.04,
    out: 0.16,
    paint: [0x5a5a5a, 0x525252],
  });

  gables(
    e,
    valleys,
    ridges,
    [VALLEY, PEAK],
    [
      [0x606060, 0.03, 0.17],
      [TRIM, 0.13, 0.15],
    ]
  );

  // Yellow panels by the even numbers and red by the odd ones, but for the
  // store's, which are red, and number 1's, which are both.
  const holes: Opening[] = [];
  const red: Span[] = [];
  const yellow: Span[] = [];

  const beside = (u: number, by: Span[], from: number, wide: number) => {
    by.push([u - from - wide, u - from], [u + from, u + from + wide]);
  };

  MIDDLES.forEach((u, i) => {
    const number = 13 - i;
    holes.push({ u: [u - DOOR / 2, u + DOOR / 2], y: [GROUND, HEAD] });

    if (number % 2) beside(u, red, 1.3, 0.32);
    else beside(u, yellow, 1.26, 0.33);
  });

  // There's no room for one at the east corner.
  red.shift();
  beside(STORE, red, 0.77, 0.34);
  beside(LAST, yellow, 1.3, 0.4);
  red.push([48.05, 48.5]);
  holes.push({ u: [LAST - DOOR / 2, LAST + DOOR / 2], y: [GROUND, HEAD] });

  recessed(
    e,
    end,
    [GROUND - 1.6, VALLEY],
    [...holes, ...[...red, ...yellow].map((u): Opening => ({ u, y: PANEL }))]
  );

  panels(e, red, PANEL, RED);
  panels(e, yellow, PANEL, YELLOW);

  [...MIDDLES, LAST].forEach((u, i) => {
    const number = i < MIDDLES.length ? 13 - i : 1;
    doors(e, u, DOOR, [GROUND, HEAD], String(number));
    hood(e, [u - 1.3, u + 1.3], HEAD + 0.02);
    clerestory(e, glass, { u: [u - 0.52, u + 0.52], y: [HOOD, 1.96] }, 4);

    if (number % 2 && number > 1) lamp(e, u, HEAD + 0.06);
  });

  // The store's window, and the slats over it.
  const window: Opening = { u: [STORE - 0.36, STORE + 0.36], y: [0.36, 1.36] };
  clerestory(e, glass, window, 2, WHITE);
  strip(e, window.u, [0.86, 0.9], 0.08);
  b.use(0x8a8a8a);
  strip(e, [STORE - 0.26, STORE + 0.26], [1.68, 2.02], 0.01);
  b.use(WHITE);
  e.row([STORE - 0.26, STORE + 0.26], [1.66, 2.04], 0.03, 0.26, 0.03);

  for (const y of [1.68, 1.76, 1.84, 1.92, 2])
    strip(e, [STORE - 0.28, STORE + 0.28], [y - 0.02, y + 0.025], 0.03);

  // Down the wall from the gutter beside it.
  b.use(0xa8a8a8);
  e.block([41.32, 41.39], [GROUND, VALLEY - 0.1], 0.12, 0.05, "upright");

  // The corner by the street.
  clerestory(e, glass, { u: [49.2, 49.82], y: [1.3, 1.86] }, 1, WHITE);
  b.use(0x5c5c5c);

  for (const [text, y] of [
    ["BOATSHEDS 2-13", 1],
    ["1905", 0.8],
  ] as const)
    e.letters(text, [49.35, y, 0.012], 0.12, { depth: 0, flat: true });

  endWall(b, EAST, FRONT[0], TOP + 0.02);
  streetWall(b, BEND, EAST, TOP, [0.2, 8.4, 16.8, 25.2, 33.6, 41]);
  streetWall(b, WEST, BEND, TOP);
  // A strip for the corner between the front and the wall.
  b.use(WHITE);
  strip(new Elevation(b, FRONT[1], WEST), [0, 0.6], [-3, PEAK - 0.05], 0.01);
  apron(e, [0, end], GROUND, [1.45, GROUND - 0.02]);

  return { solid: b.build(), glass: glass.build() };
}

export const boatSheds1: Civic = {
  id: "boat-sheds-1",
  name: "Clyde Quay Boat Sheds 1 to 13",
  osm: 256922708,
  site: [1749599, 5427340.1, 2.1],
  instead: "building",
  create,
};
