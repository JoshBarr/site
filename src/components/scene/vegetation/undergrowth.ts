import { Float32BufferAttribute } from "three/webgpu";
import { compileLOD } from "../assets/lod";
import { ModelBuilder, type Vec } from "../models/builder";
import { random } from "../random";
import { barkLayer, SPRAY_ASPECT, sprayLayer } from "../trees/foliage";
import { FERN, KANUKA, MAHOE } from "../trees/species";
import type { Species } from "./planting";

// The bush floor, a clump at a time. Wellington's bush is closed from the
// canopy down, so each of these fills its 4 m cell and runs into the next.
// Far off a clump is one card, with a centre vertex to give it depth.

/** Clumps switch to cards at 45 m and need more detail than distant trees. */
export const CLUMP_FRAME = 128;

type Pictured = { plant: ModelBuilder; skin: number[]; normals: number[] };

/** A clump's leaf stays this near its middle, and this near the ground, m. */
const REACH = 3.8;
const BURIED = 0.8;

const unit = ([x, y, z]: Vec): Vec => {
  const l = Math.hypot(x, y, z) || 1;

  return [x / l, y / l, z / l];
};

const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

const plus = (a: Vec, b: Vec, k: number): Vec => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
];

// Darker than the crowns, or the floor's what shows in a view over the bush.
const grey = (tone: number) => Math.round(tone * 0.88) * 0x010101;

function model(build: (into: Pictured) => void) {
  const into: Pictured = { plant: new ModelBuilder(), skin: [], normals: [] };
  build(into);
  const geometry = into.plant.build();
  geometry.setAttribute("skin", new Float32BufferAttribute(into.skin, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(into.normals, 3));

  return geometry;
}

/** A leaf card from `foot` along `up`, lit as if it faced `lit`. */
function leaf(
  { plant, skin, normals }: Pictured,
  foot: Vec,
  tip: Vec,
  across: Vec,
  lit: Vec,
  layer: number,
  v0 = 0,
  v1 = 1
) {
  const facing = cross(across, plus(tip, foot, -1));
  const middle = plus(foot, plus(tip, foot, -1), 0.5);

  plant.quad(
    // Behind the card, so its corners keep their order for the picture.
    plus(middle, facing, -1),
    plus(foot, across, -1),
    plus(foot, across, 1),
    plus(tip, across, 1),
    plus(tip, across, -1)
  );
  skin.push(0, v0, layer, 1, v0, layer, 1, v1, layer);
  skin.push(0, v0, layer, 1, v1, layer, 0, v1, layer);

  for (let i = 0; i < 6; i++) normals.push(...lit);
}

/** Finish a plain part (a stem, a dark core) built since the last leaf. */
function bark({ plant, skin, normals }: Pictured, kind: number, from: number) {
  for (let i = from; i < plant.size; i++) {
    skin.push(0, 0, barkLayer(kind));
    normals.push(0, 1, 0);
  }
}

/** One of the bushes grown together in a thicket: a dome of leaf. */
interface Bush {
  x: number;
  z: number;
  radius: number;
  height: number;
}

const within = (bush: Bush, [x, y, z]: Vec, scale: number) =>
  ((x - bush.x) ** 2 + (z - bush.z) ** 2) / bush.radius ** 2 +
    (y / bush.height) ** 2 <
  scale * scale;

/** Leaf over `bushes`, shingled down their sides, dark inside. */
function foliage(
  into: Pictured,
  bushes: Bush[],
  kind: number,
  { leaves, length, seed }: { leaves: number; length: number; seed: number }
) {
  let n = seed;
  const next = () => random(n++);
  const half = length / SPRAY_ASPECT[kind] / 2;
  const top = Math.max(...bushes.map((b) => b.height));

  for (const bush of bushes) {
    // A dark heart, or the sunlit ground shows between the leaves.
    const from = into.plant.size;
    into.plant.sides = 6;
    into.plant.use(0x1b1b1b);

    const ring = (r: number, y: number) =>
      Array.from({ length: 6 }, (_, i): Vec => {
        const a = (i / 6) * Math.PI * 2;

        return [
          bush.x + Math.cos(a) * bush.radius * r,
          bush.height * y,
          bush.z + Math.sin(a) * bush.radius * r,
        ];
      });

    into.plant.loft([ring(0.66, -0.2), ring(0.6, 0.34), ring(0.26, 0.64)]);
    bark(into, kind, from);

    for (let i = 0; i < leaves; i++) {
      // Even over the dome, from a little under its widest to its crown.
      const y = 1 - ((i + 0.5) / leaves) * 1.32;
      const turn = i * 2.39996 + bush.x * 3;
      const flat = Math.sqrt(1 - y * y);
      const out: Vec = [Math.cos(turn) * flat, y, Math.sin(turn) * flat];
      const swell = 0.86 + next() * 0.2;

      const at: Vec = [
        bush.x + out[0] * bush.radius * swell,
        out[1] * bush.height * swell,
        bush.z + out[2] * bush.radius * swell,
      ];

      if (bushes.some((b) => b !== bush && within(b, at, 0.82))) continue;

      const facing = unit([
        out[0] + (next() - 0.5) * 1.1,
        out[1] + (next() - 0.5) * 0.9 + 0.25,
        out[2] + (next() - 0.5) * 1.1,
      ]);

      // Shoots grow out and up, and the leaf hangs off them.
      const grow = unit([
        out[0] * 0.7 + (next() - 0.5) * 1.4,
        0.55 + (next() - 0.5) * 0.9,
        out[2] * 0.7 + (next() - 0.5) * 1.4,
      ]);

      const across = unit(cross(grow, facing));
      // Here and there a shoot stands out of the top.
      const proud = y > 0.35 && next() < 0.22 ? 1.35 : 1;
      const size = (0.8 + next() * 0.45) * proud;
      let foot = plus(at, grow, -0.45 * length * size);
      let tip = plus(at, grow, 0.55 * length * size);

      // Bring a stray in, or every view has to be wide enough for it.
      const span = half * size;

      const wide = Math.max(
        Math.hypot(foot[0], foot[2]),
        Math.hypot(tip[0], tip[2])
      );

      const inward = Math.min(REACH - span - wide, 0) / wide;
      const lift = Math.max(span - BURIED - Math.min(foot[1], tip[1]), 0);
      const shift: Vec = [at[0] * inward, lift, at[2] * inward];
      foot = plus(foot, shift, 1);
      tip = plus(tip, shift, 1);
      const high = Math.max(0, Math.min(1, at[1] / top));
      into.plant.use(grey(36 + 48 * high + (next() - 0.5) * 52));
      leaf(
        into,
        foot,
        tip,
        plus([0, 0, 0], across, half * size),
        // Mostly the dome's own light, roughened by each leaf's.
        unit(plus(plus([0, 0.9, 0], out, 0.75), facing, 0.95)),
        sprayLayer(kind)
      );
    }
  }
}

const HEART: Bush = { x: 0.3, z: -0.2, radius: 1.6, height: 2.5 };

/** Bushes set round a middle one, no two alike. */
function ring(count: number, seed: number, low: number, high: number): Bush[] {
  return Array.from({ length: count }, (_, i) => {
    const turn = (i / count) * Math.PI * 2 + random(seed + i) * 0.7;
    const reach = 1.35 + random(seed + i + 20) * 0.75;

    return {
      x: Math.cos(turn) * reach,
      z: Math.sin(turn) * reach,
      radius: 1.05 + random(seed + i + 40) * 0.5,
      height: low + (high - low) * random(seed + i + 60),
    };
  });
}

/** One arching frond, a strip of the fern's spray from `foot` out. */
function frond(
  into: Pictured,
  foot: Vec,
  angle: number,
  [up, over]: [up: number, over: number],
  length: number,
  pieces: number,
  tone: number
) {
  const half = length / SPRAY_ASPECT[FERN] / 2;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const across: Vec = [-s * half, 0, c * half];
  let at = foot;
  into.plant.use(grey(tone));

  for (let i = 0; i < pieces; i++) {
    const tilt = up - over * ((i + 0.5) / pieces) ** 1.4;
    const out = (Math.cos(tilt) * length) / pieces;
    const rise = (Math.sin(tilt) * length) / pieces;
    const to: Vec = [at[0] + c * out, at[1] + rise, at[2] + s * out];
    const lit = unit([c * 0.5 - c * rise, 1 + out, s * 0.5 - s * rise]);
    leaf(
      into,
      at,
      to,
      across,
      lit,
      sprayLayer(FERN),
      i / pieces,
      (i + 1) / pieces
    );
    at = to;
  }
}

/** Kiokio and crown fern: low rosettes, their fronds crossing. */
function rosettes(into: Pictured, spots: number, reach: number, seed: number) {
  const next = (i: number) => random(seed + i);

  for (let spot = 0; spot < spots; spot++) {
    const turn = spot * 2.39996;
    const r = reach * Math.sqrt((spot + 0.3) / spots);
    const size = 0.95 + next(spot) * 0.35;

    for (let i = 0; i < 7; i++) {
      const n = spot * 7 + i;
      frond(
        into,
        [Math.cos(turn) * r, -0.12, Math.sin(turn) * r],
        i * 2.39996 + spot + next(n + 30) * 0.5,
        [0.95 + next(n + 130) * 0.4, 1.55 + next(n + 230) * 0.3],
        size * (0.95 + next(n + 330) * 0.3),
        3,
        58 + next(n + 430) * 38
      );
    }
  }
}

/** Ponga or whekī: a trunk, long fronds arching over, dead ones under. */
function ponga(
  into: Pictured,
  x: number,
  z: number,
  tall: number,
  seed: number
) {
  const next = (i: number) => random(seed + i);
  const head: Vec = [x + next(1) * 0.2, tall, z + next(2) * 0.2];
  const from = into.plant.size;
  into.plant.sides = 4;
  into.plant.use(0x2c2926);
  into.plant.cylinder([x, -0.4, z], head, 0.09);
  bark(into, FERN, from);

  for (let i = 0; i < 13; i++) {
    const young = i / 12;
    frond(
      into,
      head,
      i * 2.39996 + next(i + 5) * 0.4,
      [
        0.4 + young ** 1.5 * 0.7 + next(i + 25) * 0.14,
        1.5 - young * 0.35 + next(i + 45) * 0.2,
      ],
      1.75 - young * 0.5 + next(i + 65) * 0.15,
      4,
      66 + next(i + 85) * 34
    );
  }

  for (let i = 0; i < 3; i++)
    frond(into, head, i * 2.1 + next(i + 105), [-0.6, 0.8], 1.2, 2, 34);
}

// Māhoe, coprosma, kawakawa and the like, grown together.
const thicket = () =>
  model((into) =>
    foliage(into, [HEART, ...ring(7, 410, 1.1, 2.5)], MAHOE, {
      leaves: 84,
      length: 1.02,
      seed: 5200,
    })
  );

// Young kānuka, small-leaved coprosma, and gorse giving way to them.
const regrowth = () =>
  model((into) =>
    foliage(into, [HEART, ...ring(7, 730, 1.1, 2.6)], KANUKA, {
      leaves: 104,
      length: 1.08,
      seed: 8800,
    })
  );

// Tree ferns of a few ages, over a skirt of low growth.
const treeFerns = () =>
  model((into) => {
    foliage(into, ring(6, 950, 0.8, 1.45), MAHOE, {
      leaves: 44,
      length: 0.86,
      seed: 9400,
    });
    ponga(into, 0.25, 0.15, 2.35, 6100);
    ponga(into, -0.95, 0.55, 1.6, 6300);
    ponga(into, 0.35, -1.1, 1.15, 6500);
  });

const groundFerns = () => model((into) => rosettes(into, 12, 2.05, 7300));

// Raise ?bushmesh to compare the same hillside with the close meshes.
const reach =
  Number(
    new URLSearchParams(
      typeof location === "undefined" ? "" : location.search
    ).get("bushmesh")
  ) || 45;

const common = {
  // One look on both sides of a leaf, so the card and the model agree.
  thinBlades: true,
  leans: true,
  lod: compileLOD([
    {
      kind: "mesh",
      id: "mesh",
      maxMetresPerPixel: reach / 1000,
      maxDistance: reach,
    },
    { kind: "impostor", id: "card" },
  ]),
  cut: [0.3, 0.14],
  // In a mass the meshes hide a little more of each other’s dark skirts.
  cardTone: 1.04,
  lightest: 0.14,
  sway: 0.003,
} satisfies Partial<Species>;

export const [THICKET, REGROWTH, TREE_FERNS, GROUND_FERNS] = [0, 1, 2, 3];

export const undergrowth: Species[] = [
  {
    ...common,
    name: "Thicket",
    geometry: thicket,
    height: 3.5 + BURIED,
    root: BURIED,
    radius: REACH,
  },
  {
    ...common,
    name: "Regrowth",
    geometry: regrowth,
    height: 3.5 + BURIED,
    root: BURIED,
    radius: REACH,
  },
  {
    ...common,
    name: "Tree ferns",
    geometry: treeFerns,
    height: 3.2 + BURIED,
    root: BURIED,
    radius: REACH,
  },
  {
    ...common,
    name: "Ground ferns",
    geometry: groundFerns,
    height: 0.95,
    root: 0.15,
    radius: 3.1,
  },
];
