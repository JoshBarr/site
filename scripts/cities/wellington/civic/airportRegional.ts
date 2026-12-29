import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { Elevation, type Span } from "./elevation";
import type { Place } from "./plan";
import { type Look, PaneBuilder, straight } from "./shapes";
import type { Civic } from "./types";

// Wellington Airport's regional pier: a long low lounge on the apron, and the
// ramp that climbs from it to the main terminal. The council's 2022 block and
// the windows read off its photos do most of it. This is the ramp's ribbon of
// glass on the apron side, its ribbed cladding and the pale edge of its roof,
// off a photo on Commons taken from an aircraft beside it.
//
// Guessed: the ribbon's height, the panes' width, and how far the roof's edge
// stands out.

const EDGE = 0xb4b4b4;
const RIB = 0x4c4c4c;
const BEHIND = 0x3e3e3e;

const CLEAR: Look = { tone: 0.05, day: 0.66, night: 0.2, mesh: 0 };

/** The ramp's two walls, from its foot in the south up to the terminal. */
const FOOT = -22;
const HEAD = -97;
const apron = (z: number): Place => [5.2 + (FOOT - z) * 0.0721, z];
const road = (z: number): Place => [13.35 + (FOOT - z) * 0.0735, z];

/** Its roof climbs to where it's level with the bridge's. */
const roof = (z: number) => Math.min(7.3, 3.7 + (FOOT - z) * 0.0575);

/** Where it leaves the ground, and goes on on columns. */
const LIFTS = -52;

/** Under the roof's edge: the ribbon of glass, as metres down from its top. */
const RIBBON: Span = [0.36, 1.78];

function ramp(b: ModelBuilder, glass: PaneBuilder) {
  const west = new Elevation(b, apron(HEAD), apron(FOOT));
  const east = new Elevation(b, road(FOOT), road(HEAD));
  const bend = FOOT - (7.3 - 3.7) / 0.0575;

  const along = (e: Elevation, z: number) =>
    ((e === west ? z - HEAD : FOOT - z) / (FOOT - HEAD)) * e.length;

  /** A line along the ramp, `down` m under its roof. */
  const under = (e: Elevation, down: number): Span[] =>
    (e === west ? [HEAD, bend, FOOT] : [FOOT, bend, HEAD]).map((z) => [
      along(e, z),
      roof(z) - down,
    ]);

  b.use(EDGE);

  for (const e of [west, east]) e.band(under(e, 0.26), 0.34, 0.4, -0.25);

  west.band(under(west, RIBBON[1] + 0.08), 0.08, 0.07);

  // The ribbon, lit from inside, in panes that lean with the ramp.
  const n = 38;

  const stations = straight(
    west.place(0.1, 0.06),
    west.place(west.length - 0.1, 0.06),
    n
  );

  const heights = Array.from({ length: n + 1 }, (_, i) =>
    roof(HEAD + ((FOOT - HEAD) * i) / n)
  );

  for (let i = 1; i <= n; i++) {
    const [p, q] = [heights[i - 1], heights[i]];
    const [l, r] = [i - 1, i].map((k) => 0.1 + ((west.length - 0.2) * k) / n);

    b.use(BEHIND, i % 3 ? 0x484848 : 0x3a3a3a);
    west.face(
      [
        [l, p - RIBBON[1], 0.02],
        [r, q - RIBBON[1], 0.02],
        [r, q - RIBBON[0] + 0.1, 0.02],
        [l, p - RIBBON[0] + 0.1, 0.02],
      ],
      [0, 0, 1]
    );
    glass.bay(stations[i - 1], stations[i], {
      bay: i - 1,
      off: 0,
      foot: [p - RIBBON[1], q - RIBBON[1]],
      head: [p - RIBBON[0] + 0.1, q - RIBBON[0] + 0.1],
      lookAt: CLEAR,
    });
  }

  // The cladding's ribs, that climb with it.
  b.use(RIB);

  const rib = (from: number, to: number, down: number) =>
    west.face(
      [
        [along(west, from), roof(from) - down - 0.035, 0.025],
        [along(west, to), roof(to) - down - 0.035, 0.025],
        [along(west, to), roof(to) - down, 0.025],
        [along(west, from), roof(from) - down, 0.025],
      ],
      [0, 0, 1]
    );

  for (let down = 2.12; down < 5.5; down += 0.28) {
    if (down < 3.4) {
      rib(HEAD, bend, down);
      rib(bend, LIFTS, down);
    }

    // It stops where it meets the ground.
    const end = Math.min(FOOT, FOOT - (down - 3.7) / 0.0575);
    rib(LIFTS, end, down);
  }
}

/** The metal along the lounge's flat roof, on the apron side. */
function lounge(b: ModelBuilder) {
  const west = new Elevation(b, [2.25, -10], [-0.55, 30]);

  b.use(EDGE);
  west.block([0, west.length], [3.5, 3.76], 0.3, -0.2);
}

export const airportRegional: Civic = {
  id: "airportRegional",
  name: "Wellington Airport Regional Terminal",
  osm: 1160300203,
  site: [1751546.7, 5422930.7, 4.3],
  create: () => {
    const b = new ModelBuilder();
    const glass = new PaneBuilder();

    ramp(b, glass);
    lounge(b);

    return { solid: b.build(), glass: glass.build() };
  },
};
