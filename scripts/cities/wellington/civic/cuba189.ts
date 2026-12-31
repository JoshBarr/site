import { ModelBuilder } from "../../../../src/components/scene/models/builder";
import type { Span } from "./elevation";
import { fronts } from "./ghuzneeParts";
import { ends, patch } from "./officeFronts";
import type { Place } from "./plan";
import { crown, signboard } from "./riddifordMiddle";
import { stays } from "./riddifordSouth";
import { PaneBuilder } from "./shapes";
import { lamps, shade, shopRow } from "./upperCubaParts";
import type { Civic } from "./types";

// 189 Cuba Street, one storey next to Slow Boat Records: a plain pale parapet
// with two low humps in it, over a flat verandah.
//
// The council's block is behind it, with the verandah's slab: the humps and all
// the sizes are off that. The rest is off the council's aerial photos (2022 and
// 2025), as there's no photo of it from the street to be had.
//
// Guessed: the shop's front, and the stays. Its name's a chain's, so it's left
// off.

const LINE: Place[] = [
  [-4.2, -6.5],
  [-8.7, 3.8],
];

const PALE = 0xb2b2b2;
const CAP = 0xa0a0a0;
const DARK = 0x5a5a5a;

const VERANDAH: Span = [4.12, 4.66];
const REACH = 2.62;

/** The parapet, lower at its two ends, and how far along those go. */
const TOP = 6.94;
const END = 6.44;
const INNER: Span = [0.6, 10.08];

/** Where each hump is, along, and how high it goes over the parapet. */
const HUMPS: Span[] = [
  [1.4, 4.3],
  [6.95, 9.7],
];

const RISE = 0.44;

const ground = (u: number) => 0.38 + u * 0.034;

const hump = ([l, r]: Span): Span[] =>
  Array.from({ length: 9 }, (_, i): Span => {
    const t = i / 4 - 1;

    return [l + ((r - l) * i) / 8, TOP + RISE * (1 - t * t)];
  });

function create() {
  const b = new ModelBuilder();
  const glass = new PaneBuilder();
  const [wall] = fronts(b, LINE);
  const { length } = wall;
  const all: Span = [0, length];

  shopRow(
    wall,
    glass,
    [
      { u: [0.45, 3.1], across: 2, over: 2, show: "tables" },
      { u: [3.4, 5.3], door: true, across: 2, over: 2 },
      { u: [5.6, 8.1], across: 2, over: 2, show: "tables" },
      { u: [8.3, length - 0.4], across: 2, over: 2, show: "tables" },
    ],
    {
      foot: ground,
      top: 3.6,
      up: VERANDAH[1],
      line: 2.9,
      tone: 0x7a7a7a,
      frame: 0x424242,
      riser: 0.45,
      seed: 189,
    }
  );
  b.use(PALE);
  wall.skin(all, [VERANDAH[1], 6], 0, []);
  ends(wall, all, [-0.4, 6], 0, -0.5);
  crown(
    wall,
    [
      [0, END],
      [INNER[0], END],
      [INNER[0], TOP],
      ...HUMPS.flatMap(hump),
      [INNER[1], TOP],
      [INNER[1], END],
      [length, END],
    ],
    6,
    [0, -0.72],
    { tone: PALE, cap: CAP, lip: 0.04 }
  );
  // A band across under the humps.
  b.use(shade(PALE, 0.86));
  patch(wall, INNER, [6.3, 6.34], 0.006);

  const v = REACH - 0.02;
  signboard(wall, [-0.02, length], VERANDAH, v + 0.06, PALE, 0.1);
  b.use(DARK);
  patch(wall, [0.1, length - 0.1], [4.24, 4.54], v + 0.066);
  stays(wall, [0.5, 3.6, 7, 10.6], [5.75, 4.66], REACH - 0.3, {
    tone: 0x5a5a5a,
  });
  lamps(wall, all, 4.18, 1.2, 2.6);

  return { solid: b.build(), glass: glass.build() };
}

export const cuba189: Civic = {
  id: "cuba-189",
  name: "189 Cuba Street",
  osm: 644824746,
  site: [1748634.9, 5427028.4, 12.1],
  create,
};
