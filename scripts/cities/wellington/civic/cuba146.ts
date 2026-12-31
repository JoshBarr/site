import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import { awning } from "./courtenayParts";
import { sashes } from "./cubaParts";
import type { Opening, Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { around, ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown } from "./riddifordMiddle";
import { PaneBuilder } from "./shapes";
import { shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 146 Cuba Street, the one-storey shop on the corner of Garrett Street: a pale
// front with a small gable on its parapet, and a flat verandah that carries on
// from Ziggurat's. Round the corner there are shop windows between white posts.
//
// The council's block is behind it, with its roof, the lantern on that and the
// verandah's slab. The rest is off the council's aerial photos (2022 and 2025),
// as there's no photo of it from the street to be had.
//
// Guessed: the shop's front under the verandah.

const FRONT: Place[] = [
  [10.6, 7.6],
  [13.54, 0.43],
];

/** Its side to Garrett Street. */
const SIDE: Place[] = [
  [-3.28, 1.54],
  [10.1, 7.48],
];

const CREAM = 0xa6a6a6;
const PALE = 0xb8b8b8;
const WHITE = 0xc2c2c2;
const PANEL = 0x767676;

const VERANDAH: Span = [3.64, 4.24];
const REACH = 2.52;
const TOP = 6.16;

const ground = (u: number) => 0.1 - u * 0.03;
const alley = (u: number) => 0.5 - u * 0.026;

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, FRONT);
  const { length } = wall;
  const all: Span = [-0.28, length];

  b.use(CREAM);
  wall.skin(all, [VERANDAH[0], 5.6], 0, []);
  // The block has nothing behind it at the bottom, so its ends go right back.
  ends(wall, all, [-0.8, 5.6], 0, -1.1);
  crown(
    wall,
    [
      [all[0], TOP],
      [2.24, TOP],
      [4.09, 7.4],
      [5.72, TOP],
      [length, TOP],
    ],
    5.6,
    [0, -0.85],
    { tone: CREAM, cap: PALE, lip: 0.05 }
  );
  // A line across under the gable, and the corner's own strip.
  b.use(shade(CREAM, 0.84));
  patch(wall, all, around(5.72, 0.02), 0.005);
  b.use(PALE);
  wall.block([all[0], 0.1], [VERANDAH[1], TOP - 0.05], 0.03, 0, "upright");

  shopRow(
    wall,
    glass,
    [
      { u: [0.4, 2.5], across: 2, over: 2, show: "tables" },
      { u: [2.8, 4.7], door: true, across: 2, over: 2 },
      { u: [5, length - 0.35], across: 2, over: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 3.1,
      up: VERANDAH[0],
      line: 2.45,
      tone: PALE,
      frame: 0x4a4a4a,
      riser: 0.4,
      seed: 146,
      along: all,
    }
  );
  awning(wall, [-0.5, length], {
    slab: VERANDAH,
    out: REACH - 0.14,
    tone: 0xb4b4b4,
    lamps: [1.4, 3.8, 6.3],
  });
  // The verandah's end, over the corner.
  b.use(0xb4b4b4);
  wall.block(
    [-0.56, -0.48],
    [VERANDAH[0] - 0.02, VERANDAH[1] + 0.03],
    REACH - 0.07,
    -0.2
  );

  // Garrett Street: windows between posts at the Cuba Street end, then panels
  // with a pale band over them, then plain wall.
  const [side] = fronts(b, SIDE, 0.23);
  const end = side.length;

  const windows = Array.from({ length: 5 }, (_, i): Opening => {
    const u = end - 0.35 - (i + 1) * 1.6;

    return { u: [u + 0.1, u + 1.5], y: [alley(u) + 0.75, 2.75] };
  });

  for (const [i, hole] of windows.entries())
    sashes(side, glass, hole, {
      v: 0.05,
      paint: 0x4a4a4a,
      meet: 0.72,
      frame: 0.055,
      lit: 0.9,
      glow: 0x80,
      seed: 200 + i,
    });
  b.use(WHITE);

  for (let i = 0; i <= 5; i++)
    side.block(
      around(end - 0.3 - i * 1.6, 0.1),
      [alley(end) - 0.4, 3.9],
      0.1,
      0,
      "upright"
    );

  const run: Span = [end - 8.4, end - 0.1];
  side.block(run, [2.8, 3.02], 0.12);
  side.block(run, [alley(end) + 0.62, alley(end) + 0.74], 0.13);

  for (let i = 0; i < 2; i++) {
    const u: Span = [run[0] - 2.5 * (i + 1) + 0.12, run[0] - 2.5 * i - 0.12];
    b.use(PANEL);
    patch(side, u, [alley(u[0]) - 0.1, 2.7], 0.012);
    b.use(WHITE);
    side.block([u[0] - 0.12, u[1] + 0.12], [2.7, 2.94], 0.05);
    side.block([u[0] - 0.12, u[1] + 0.12], [1.5, 1.66], 0.04);
  }

  return { solid: b.build(), glass: glass.build() };
}

export const cuba146: Civic = {
  id: "cuba-146",
  name: "146 Cuba Street",
  osm: 1027605024,
  site: [1748639.4, 5427123, 10.5],
  create,
};
