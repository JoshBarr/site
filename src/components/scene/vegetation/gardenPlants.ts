import { compileLOD } from "../assets/lod";
import type { Vec } from "../models/builder";
import { random } from "../random";
import {
  barkLayer,
  BLOOMS,
  FLOWER_HEAD,
  sprayLayer,
  STRAPS,
} from "../trees/foliage";
import { FERN, KANUKA, MAHOE, POHUTUKAWA } from "../trees/species";
import { arch, Clump, type Rung, shrub, tuft } from "./clump";
import type { Species } from "./planting";

// What's in Wellington's garden beds, a square metre at a time. Greys, like
// everything here: petals are pale, leaves dark, and each plant's dark at its
// foot, which stands in for the soil and mulch under it.

/** Texels a view. They're a metre across, and most are far off. */
export const GARDEN_FRAME = 64;

/** They're put together from the bush's leaves at twice the size, m. */
const SCALE = 0.5;
const REACH = 1.62;
const BURIED = 0.4;

const PETAL = 186;

/** A card facing out from a plant, for a head of flowers. */
function head(into: Clump, at: Vec, out: Vec, radius: number, tone: number) {
  const flat = Math.hypot(out[0], out[2]) || 1;
  const across: Vec = [-out[2] / flat, 0, out[0] / flat];

  const up: Vec = [(-out[0] / flat) * out[1], flat, (-out[2] / flat) * out[1]];

  const rung = (side: number, v: number): Rung => ({
    at: [
      at[0] + up[0] * radius * side,
      at[1] + up[1] * radius * side,
      at[2] + up[2] * radius * side,
    ],
    across: [across[0] * radius, 0, across[2] * radius],
    lit: [out[0] * 0.7, Math.max(out[1], 0) + 0.6, out[2] * 0.7],
    tone: tone * (0.86 + 0.14 * v),
    v,
  });

  into.leaf([rung(-1, 0), rung(1, 1)], FLOWER_HEAD);
}

/** Leaves low round its feet, too dark to make out. They keep pale ground
 * from showing through a bed. */
function skirt(into: Clump, reach: number) {
  const leaves = into.detail === "close" ? 9 : 6;

  for (let i = 0; i < leaves; i++)
    arch(into, [0, 0.04, 0], i * 2.39996 + 0.7, {
      up: 0.35 + 0.2 * random(700 + i),
      over: 0.75,
      length: reach * (1 + 0.15 * random(720 + i)),
      width: reach * (into.detail === "close" ? 0.62 : 0.9),
      pieces: 2,
      layer: sprayLayer(MAHOE),
      tones: [10, 26 + 12 * random(740 + i)],
    });
}

/** Points spread evenly over the top of a dome. */
function* dome(
  count: number,
  lowest: number,
  seed: number
): Generator<Vec, void> {
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * (1 - lowest);
    const turn = i * 2.39996 + random(seed + i) * 0.5;
    const flat = Math.sqrt(1 - y * y);
    yield [Math.cos(turn) * flat, y, Math.sin(turn) * flat];
  }
}

/** Hebe, box, lavender and coprosma clipped or grown to a cushion. */
function mound(into: Clump) {
  skirt(into, 1.35);
  shrub(into, KANUKA, 0, 0, [1.25, 1.25], 11200);
  shrub(into, KANUKA, 0.1, 0.1, [1.05, 1.15], 11300);
}

/** A garden shrub, or a length of hedge: leafy to the ground. */
function bushy(into: Clump) {
  skirt(into, 1.4);
  shrub(into, POHUTUKAWA, 0.12, -0.1, [1.3, 2.45], 11600);
  shrub(into, MAHOE, -0.25, 0.3, [1.2, 1.45], 11900);
}

/** A border's daisies, salvia and catmint. */
function border(into: Clump) {
  const close = into.detail === "close";
  skirt(into, 1.45);

  for (let i = 0; i < (close ? 11 : 6); i++) {
    const turn = i * 2.39996;
    const r = 0.85 * Math.sqrt((i + 0.3) / (close ? 11 : 6));
    const length = 1.15 + 0.35 * random(12200 + i);

    arch(into, [Math.cos(turn) * r, -0.1, Math.sin(turn) * r], turn + 0.8, {
      up: 1.25 + 0.2 * random(12220 + i),
      over: 0.35,
      length,
      width: length * (close ? 0.85 : 1.05),
      pieces: close ? 2 : 1,
      layer: BLOOMS,
      tones: [PETAL * 0.55, PETAL],
      roll: (random(12240 + i) - 0.5) * 0.5,
    });
  }
}

/** Hydrangeas and roses: big pale heads over a leafy bush. */
function hydrangea(into: Clump) {
  const close = into.detail === "close";
  skirt(into, 1.4);
  shrub(into, MAHOE, 0, 0, [1.2, 1.5], 12500);

  for (const out of dome(close ? 15 : 9, 0.05, 12700))
    head(
      into,
      [out[0] * 1.22, 0.42 + out[1] * 1.2, out[2] * 1.22],
      out,
      close ? 0.24 : 0.3,
      PETAL * (0.8 + 0.25 * random(12740 + Math.round(out[1] * 40)))
    );
}

/** Agapanthus, on every bank in the city: straps, and balls on tall stalks. */
function agapanthus(into: Clump) {
  const close = into.detail === "close";
  skirt(into, 1.2);
  tuft(into, 0.25, -0.3, 0.72, 13100);
  tuft(into, -0.4, 0.3, 0.68, 13400);

  if (close) tuft(into, 0.35, 0.55, 0.6, 13700);

  for (let i = 0; i < 5; i++) {
    const turn = i * 2.39996 + 0.6;
    const r = 0.95 * Math.sqrt((i + 0.4) / 5);
    const foot: Vec = [Math.cos(turn) * r * 0.5, 0, Math.sin(turn) * r * 0.5];
    const tall = 1.62 + 0.35 * random(13900 + i);
    const top: Vec = [Math.cos(turn) * r, tall, Math.sin(turn) * r];
    const lit: Vec = [0.2, 0.9, 0.2];

    if (close)
      into.leaf(
        [
          { at: foot, across: [0.022, 0, 0.022], lit, tone: 40, v: 0 },
          { at: top, across: [0.022, 0, 0.022], lit, tone: 84, v: 1 },
        ],
        barkLayer(FERN)
      );

    for (const face of [turn, turn + Math.PI / 2])
      head(
        into,
        top,
        [Math.cos(face), 0.25, Math.sin(face)],
        close ? 0.23 : 0.27,
        PETAL * 0.95
      );
  }
}

/** Toetoe's small cousins, carex and flax cultivars. */
function tussock(into: Clump) {
  const close = into.detail === "close";
  const fans = close ? 17 : 9;
  skirt(into, 1.15);

  for (let i = 0; i < fans; i++) {
    const young = (i + 0.5) / fans;
    const length = 1.55 + 0.35 * random(14200 + i);

    arch(into, [0, -0.1, 0], i * 2.39996 + random(14230 + i) * 0.5, {
      up: 0.85 + 0.6 * young,
      over: 1.8 - 0.6 * young,
      length,
      width: length * (close ? 0.38 : 0.5),
      pieces: close ? 4 : 2,
      layer: STRAPS,
      tones: [16, 98 + 42 * random(14260 + i)],
      roll: (random(14290 + i) - 0.5) * 0.7,
    });
  }
}

const model = (grow: (into: Clump) => void) => {
  const build = (detail: "close" | "mid") => () => {
    const into = new Clump(detail, REACH, BURIED, SCALE, 0.02);
    grow(into);

    return into.build();
  };

  return { geometry: build("close"), mid: build("mid") };
};

const flag = (name: string, otherwise: number) =>
  Number(
    new URLSearchParams(
      typeof location === "undefined" ? "" : location.search
    ).get(name)
  ) || otherwise;

// ?gardenmesh and ?gardenmid move the cuts, to compare them on one bed.
const CLOSE = flag("gardenmesh", 11);
const MID = Math.max(flag("gardenmid", 28), CLOSE + 1);

const common = {
  thinBlades: true,
  clump: true,
  crisp: true,
  spread: { from: 85, most: 1.7 },
  lod: compileLOD([
    {
      kind: "mesh",
      id: "mesh",
      maxMetresPerPixel: CLOSE / 1000,
      maxDistance: CLOSE,
    },
    {
      kind: "mesh",
      id: "mid",
      maxMetresPerPixel: MID / 1000,
      maxDistance: MID,
    },
    { kind: "impostor", id: "card" },
  ]),
  root: BURIED * SCALE + 0.005,
  radius: 0.82,
  cut: [0.3, 0.14],
  cardTone: 0.95,
  lightest: 0.62,
  sway: 0.002,
} satisfies Partial<Species>;

/** In the order of KINDS in scripts/gardens/build_gardens.py. */
export const gardenPlants: Species[] = [
  { ...common, ...model(mound), name: "Hebe and box", height: 1.2 },
  { ...common, ...model(bushy), name: "Garden shrub", height: 1.82 },
  { ...common, ...model(border), name: "Border flowers", height: 0.98 },
  { ...common, ...model(hydrangea), name: "Hydrangea", height: 1.3 },
  { ...common, ...model(agapanthus), name: "Agapanthus", height: 1.28 },
  { ...common, ...model(tussock), name: "Tussock", height: 0.98 },
];
