import { compileLOD } from "../assets/lod";
import type { Vec } from "../models/builder";
import { random } from "../random";
import { barkLayer, sprayLayer } from "../trees/foliage";
import { FERN, KANUKA, MAHOE } from "../trees/species";
import { arch, Clump, shrub, tuft } from "./clump";
import type { Species } from "./planting";

// The bush floor, a clump at a time: a few plants grown together, a bit wider
// than the 4 m cell they fill. Each stands upright on its own roots, whatever
// the slope. What makes them read as plants, and not a carpet, is the dark they
// grow out of: every leaf's near black at its foot and lightest at its tip.

/** Texels a view. */
export const CLUMP_FRAME = 128;

/** A clump's leaf stays this near its middle, and this near the ground, m. */
const REACH = 3.3;
const BURIED = 0.45;

/** Crown fern or kiokio: a shuttlecock of fronds, low and wide. */
function fern(into: Clump, x: number, z: number, size: number, seed: number) {
  const next = (i: number) => random(seed + i);
  const close = into.detail === "close";
  const fronds = close ? 14 : 9;

  for (let i = 0; i < fronds; i++) {
    const length = size * (1.05 + 0.35 * next(i));

    arch(into, [x, -0.1, z], i * 2.39996 + next(i + 20) * 0.5, {
      up: 0.85 + 0.35 * next(i + 40),
      over: 1.35 + 0.35 * next(i + 60),
      length,
      width: length * (close ? 0.27 : 0.34),
      pieces: close ? 3 : 2,
      layer: sprayLayer(FERN),
      tones: [12, 56 + 34 * next(i + 80)],
      roll: (next(i + 100) - 0.5) * 0.4,
    });
  }
}

/** Ponga or whekī: long fronds arching off a trunk, dead ones hung under. */
function ponga(into: Clump, x: number, z: number, tall: number, seed: number) {
  const next = (i: number) => random(seed + i);
  const close = into.detail === "close";
  const head: Vec = [x + next(1) * 0.15, tall, z + next(2) * 0.15];

  // Two crossed strips will do for a trunk this thin.
  for (const turn of [0, Math.PI / 2]) {
    const across: Vec = [Math.cos(turn) * 0.09, 0, Math.sin(turn) * 0.09];
    const lit: Vec = [0.3, 0.9, 0.3];
    into.leaf(
      [
        { at: [x, -0.4, z], across, lit, tone: 20, v: 0 },
        { at: head, across, lit, tone: 40, v: 1 },
      ],
      barkLayer(FERN)
    );
  }

  const fronds = close ? 16 : 11;

  for (let i = 0; i < fronds; i++) {
    const young = (i + 0.5) / fronds;
    const length = 1.85 - young * 0.5 + next(i + 65) * 0.2;

    arch(into, head, i * 2.39996 + next(i + 5) * 0.4, {
      up: 0.35 + young ** 1.4 * 0.75 + next(i + 25) * 0.14,
      over: 1.35 - young * 0.25 + next(i + 45) * 0.25,
      length,
      width: length * (close ? 0.31 : 0.38),
      pieces: close ? 4 : 2,
      layer: sprayLayer(FERN),
      tones: [24, 66 + next(i + 85) * 32],
    });
  }

  for (let i = 0; i < 3; i++)
    arch(into, head, i * 2.1 + next(i + 105), {
      up: -0.6,
      over: 0.8,
      length: 1.1,
      width: 0.4,
      pieces: 2,
      layer: sprayLayer(FERN),
      tones: [18, 34],
    });
}

/** Low fern and litter round a clump's feet, too dark to notice. It covers the
 * lit ground that'd show between one clump and the next. */
function skirt(into: Clump) {
  const fronds = into.detail === "close" ? 26 : 15;

  for (let i = 0; i < fronds; i++) {
    const turn = i * 2.39996;
    // Two rings, the outer reaching past the cell's corners.
    const r = i % 3 ? 1.75 : 0.5;
    const next = (n: number) => random(3100 + i + n);

    arch(into, [Math.cos(turn) * r, 0.02, Math.sin(turn) * r], turn, {
      up: 0.55 + 0.3 * next(40),
      over: 0.95 + 0.3 * next(80),
      length: 1.6 + 0.4 * next(120),
      width: into.detail === "close" ? 0.95 : 1.35,
      pieces: 2,
      layer: sprayLayer(FERN),
      tones: [12, 24 + 18 * next(160)],
    });
  }
}

const model = (grow: (into: Clump) => void) => ({
  geometry: () => {
    const into = new Clump("close", REACH, BURIED);
    skirt(into);
    grow(into);

    return into.build();
  },
  mid: () => {
    const into = new Clump("mid", REACH, BURIED);
    skirt(into);
    grow(into);

    return into.build();
  },
});

// Māhoe, coprosma, kawakawa and the like, with astelia and fern at their feet.
const thicket = model((into) => {
  shrub(into, MAHOE, -0.65, -0.5, [1.35, 2.6], 5200);
  shrub(into, MAHOE, 1.2, 0.15, [1.1, 1.8], 5400);
  shrub(into, MAHOE, -0.35, 1.6, [1.0, 1.35], 5600);
  tuft(into, 1.1, -1.75, 0.95, 5800);
  tuft(into, -2.1, 0.95, 0.85, 6000);
  fern(into, 1.55, 1.85, 1.05, 6200);
});

// Young kānuka, small-leaved coprosma, and gorse giving way to them.
const regrowth = model((into) => {
  shrub(into, KANUKA, 0.5, -0.55, [1.15, 2.7], 8800);
  shrub(into, KANUKA, -1.2, 0.2, [1.1, 2.05], 9000);
  shrub(into, KANUKA, 0.7, 1.35, [1.1, 1.6], 9200);
  shrub(into, KANUKA, -0.85, -1.75, [0.95, 1.3], 9400);
  tuft(into, -0.95, 1.95, 0.85, 9600);
  tuft(into, 2.05, -0.3, 0.8, 9800);
});

// Tree ferns of two ages, over astelia and low fern.
const treeFerns = model((into) => {
  ponga(into, 0.4, 0.1, 2.45, 6100);
  ponga(into, -1.1, 0.85, 1.45, 6300);
  tuft(into, 1.45, -1.25, 0.95, 6500);
  tuft(into, -0.8, -1.4, 1.0, 6700);
  tuft(into, 0.8, 1.75, 0.9, 6900);
  fern(into, -2.05, -0.35, 1.0, 7100);
  fern(into, 2.05, 0.6, 1.0, 7200);
});

const groundFerns = model((into) => {
  for (let i = 0; i < 8; i++) {
    const turn = i * 2.39996 + 0.4;
    const r = 2.2 * Math.sqrt((i + 0.2) / 8);
    const size = 0.95 + random(7300 + i) * 0.35;
    fern(into, Math.cos(turn) * r, Math.sin(turn) * r, size, 7400 + i * 200);
  }
});

// Kahakaha, flax and hook sedge, crowding each other.
const strappy = model((into) => {
  for (let i = 0; i < 7; i++) {
    const turn = i * 2.39996 + 1.1;
    const r = 2.1 * Math.sqrt((i + 0.15) / 7);
    const size = 1.15 - 0.06 * i + random(2300 + i) * 0.2;
    tuft(into, Math.cos(turn) * r, Math.sin(turn) * r, size, 2400 + i * 200);
  }
});

const flag = (name: string, otherwise: number) =>
  Number(
    new URLSearchParams(
      typeof location === "undefined" ? "" : location.search
    ).get(name)
  ) || otherwise;

// Raise ?bushmesh to compare the same hillside with the close meshes, and
// ?bushmid with the plainer ones. A card has a texel to a pixel of a desktop
// screen from about 70 m. The plainer meshes to 110 m were 0.9 ms of a frame
// in one view on an M1, and to 70 m they're within noise.
const CLOSE = flag("bushmesh", 32);
const MID = Math.max(flag("bushmid", 70), CLOSE + 1);

const common = {
  // One look on both sides of a leaf, so the card and the model agree.
  thinBlades: true,
  clump: true,
  spread: { from: 260, most: 1.4 },
  crisp: true,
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
  root: BURIED,
  radius: 3.31,
  cut: [0.3, 0.14],
  cardTone: 0.92,
  lightest: 0.17,
  sway: 0.003,
} satisfies Partial<Species>;

export const [THICKET, REGROWTH, TREE_FERNS, GROUND_FERNS, STRAPPY] = [
  0, 1, 2, 3, 4,
];

export const undergrowth: Species[] = [
  { ...common, ...thicket, name: "Thicket", height: 3.6 },
  { ...common, ...regrowth, name: "Regrowth", height: 3.9 },
  { ...common, ...treeFerns, name: "Tree ferns", height: 4.1 },
  { ...common, ...groundFerns, name: "Ground ferns", height: 1.7 },
  { ...common, ...strappy, name: "Astelia and flax", height: 2.6 },
];
