import { perlin } from "../noise";
import { icosphere } from "./icosphere";

// Three kinds of tree, modelled here in code, each a
// unit tall on the origin: the crown's clumps of foliage as lumpy balls, and
// the trunk and stems under them. One model serves three ways: close up, a
// plainer one further off, and a fine one that's only ever drawn into the
// impostors' atlas (impostor.ts), for every tree past those.
//
// The kinds are the trees Wellington's hills and streets are mostly made of,
// by the council's and the Botanical Society's accounts, not by a count:
// māhoe, which the regenerating bush is; the pines and macrocarpa planted
// over the Town Belt; and pōhutukawa, down the streets and round the coast.
// The lidar doesn't say which tree is which, so a tree is given the kind its
// proportions fit: tall and narrow a pine, wider than it's tall a
// pōhutukawa, the rest māhoe.

export type Detail = "close" | "mid" | "bake";

export interface TreeModel {
  /** x, y, z per vertex. */
  at: Float32Array;
  /** Its normal. */
  facing: Float32Array;
  /** Albedo with the crown's own shade in it; sway, 0..1; 1 on bark. */
  paint: Float32Array;
  index: Uint32Array;
}

export interface Species {
  name: string;
  /** Crown radius of a tree one unit tall. */
  aspect: number;
  /** Nothing on the tree is further from its axis, units. */
  girth: number;
}

export const MAHOE = 0;
export const PINE = 1;
export const POHUTUKAWA = 2;

export const SPECIES: Species[] = [
  { name: "māhoe", aspect: 0.4, girth: 0.46 },
  { name: "pine", aspect: 0.22, girth: 0.26 },
  { name: "pōhutukawa", aspect: 0.75, girth: 0.85 },
];

/** Shapes of each kind, so a stand isn't one tree over and over. */
export const VARIANTS = 2;

/**
 * A tree is a pine when it's this many times taller than its crown is wide
 * (with each tree's own leeway), and a pōhutukawa under the other.
 */
export const PINE_FROM = 1.95;
export const BROAD_UNDER = 0.9;

/** Stems start this far under the ground, units. */
export const STEM_ROOT = 0.06;

const FOLIAGE = [0.075, 0.042, 0.058];
const BARK = [0.09, 0.045, 0.05];

/** A clump's radius varies by this much round it, ±. */
const LUMP = 0.16;

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

const smoothstep = (from: number, to: number, value: number) => {
  const u = Math.min(Math.max((value - from) / (to - from), 0), 1);

  return u * u * (3 - 2 * u);
};

type Point = [number, number, number];

interface Clump {
  centre: Point;
  /** Radius across, and its height as a share of that. */
  size: number;
  flat: number;
}

interface Stem {
  points: Point[];
  radii: number[];
}

interface Plan {
  clumps: Clump[];
  stems: Stem[];
  /** The crown as a whole: where it starts and how deep it is. */
  base: number;
  depth: number;
}

/** A seeded random number generator: 0..1. */
function seeded(seed: number) {
  let state = seed >>> 0;

  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);

    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/** Clumps in a ring round the axis, each a little out of place. */
function ring(
  random: () => number,
  count: number,
  phase: number,
  place: () => { out: number; up: number; size: number; flat: number }
): Clump[] {
  return Array.from({ length: count }, (_, i) => {
    const angle =
      ((i + mix(-0.2, 0.2, random())) / count) * Math.PI * 2 + phase;

    const { out, up, size, flat } = place();

    return {
      centre: [Math.cos(angle) * out, up, Math.sin(angle) * out],
      size,
      flat,
    };
  });
}

/** The topmost clump, set so its top is the tree's. */
function crownTop(
  random: () => number,
  wander: number,
  size: number,
  flat: number
): Clump {
  return {
    centre: [
      mix(-wander, wander, random()),
      1 - size * flat * (1 + LUMP),
      mix(-wander, wander, random()),
    ],
    size,
    flat,
  };
}

/** Māhoe: a rounded, uneven crown on a short trunk that soon forks. */
function mahoe(random: () => number): Plan {
  const R = SPECIES[MAHOE].aspect;
  const between = (a: number, b: number) => mix(a, b, random());
  const phase = random() * Math.PI * 2;
  const lean: Point = [between(-0.04, 0.04), 0, between(-0.04, 0.04)];
  const fork = random() * Math.PI * 2;

  return {
    clumps: [
      crownTop(random, R * 0.12, R * between(0.56, 0.66), 0.82),
      ...ring(random, 5, phase, () => ({
        out: R * between(0.44, 0.56),
        up: between(0.56, 0.68),
        size: R * between(0.46, 0.56),
        flat: 0.82,
      })),
      ...ring(random, 3, phase + 0.6, () => ({
        out: R * between(0.55, 0.68),
        up: between(0.4, 0.48),
        size: R * between(0.3, 0.4),
        flat: 0.8,
      })),
    ],
    stems: [
      {
        points: [
          [0, -STEM_ROOT, 0],
          [lean[0] * 0.4, 0.2, lean[2] * 0.4],
          [lean[0], 0.55, lean[2]],
        ],
        radii: [0.03, 0.024, 0.01],
      },
      {
        points: [
          [lean[0] * 0.3, 0.14, lean[2] * 0.3],
          [Math.cos(fork) * R * 0.32, 0.5, Math.sin(fork) * R * 0.32],
        ],
        radii: [0.018, 0.008],
      },
    ],
    base: 0.3,
    depth: 0.7,
  };
}

/** A pine: a bare trunk, and tiers of clumps narrowing to the top. */
function pine(random: () => number): Plan {
  const R = SPECIES[PINE].aspect;
  const between = (a: number, b: number) => mix(a, b, random());
  const phase = random() * Math.PI * 2;
  const levels = [0.5, 0.62, 0.74, 0.85];
  const spread = [1, 0.95, 0.75, 0.52];

  return {
    clumps: [
      crownTop(random, R * 0.1, R * 0.36, 0.95),
      ...levels.flatMap((level, tier) =>
        // A tier's sometimes short a branch, as old pines are.
        ring(random, random() < 0.3 ? 2 : 3, phase + tier * 1.1, () => ({
          out: R * spread[tier] * between(0.42, 0.55),
          up: level + between(-0.02, 0.02),
          size: R * spread[tier] * between(0.5, 0.62),
          flat: between(0.62, 0.8),
        }))
      ),
    ],
    stems: [
      {
        points: [
          [0, -STEM_ROOT, 0],
          [between(-0.01, 0.01), 0.5, between(-0.01, 0.01)],
          [0, 0.93, 0],
        ],
        radii: [0.022, 0.015, 0.004],
      },
    ],
    base: 0.42,
    depth: 0.58,
  };
}

/** Pōhutukawa: wider than it's tall, on stems that part near the ground. */
function pohutukawa(random: () => number): Plan {
  const R = SPECIES[POHUTUKAWA].aspect;
  const between = (a: number, b: number) => mix(a, b, random());
  const phase = random() * Math.PI * 2;
  const stems = 3 + Math.floor(random() * 2);

  return {
    clumps: [
      crownTop(random, R * 0.1, R * between(0.36, 0.42), 0.72),
      ...ring(random, 4, phase + 0.4, () => ({
        out: R * between(0.22, 0.32),
        up: between(0.66, 0.74),
        size: R * between(0.38, 0.44),
        flat: 0.72,
      })),
      ...ring(random, 7, phase, () => ({
        out: R * between(0.55, 0.66),
        up: between(0.46, 0.57),
        size: R * between(0.36, 0.44),
        flat: 0.76,
      })),
    ],
    stems: Array.from({ length: stems }, (_, i) => {
      const angle = ((i + between(-0.2, 0.2)) / stems) * Math.PI * 2 + phase;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];

      return {
        points: [
          [c * 0.03, -STEM_ROOT, s * 0.03],
          [c * R * 0.18, 0.22, s * R * 0.18],
          [c * R * 0.46, 0.52, s * R * 0.46],
        ] satisfies Point[],
        radii: [0.036, 0.028, 0.012],
      };
    }),
    base: 0.3,
    depth: 0.7,
  };
}

const PLANS = [mahoe, pine, pohutukawa];

/** Splits of a clump's faces, and sides of a stem, at each detail. */
const SPLITS: Record<Detail, number> = { close: 1, mid: 0, bake: 3 };
const SIDES: Record<Detail, number> = { close: 5, mid: 3, bake: 8 };

/** A clump's radius in a direction, as a multiple: lumpy, the same at any detail. */
function lump(x: number, y: number, z: number, seed: number) {
  const broad =
    Math.sin(x * 3.1 + seed) *
    Math.sin(y * 3.7 + seed * 1.7) *
    Math.sin(z * 3.3 + seed * 2.3);

  const fine = Math.sin((x + y) * 6.1 + seed * 3.1) * Math.sin((z - y) * 5.3);

  return 1 + (LUMP * (broad + fine * 0.5)) / 1.5;
}

/**
 * The tree of a kind and shape, at a detail. The fine one for the atlas has
 * leaves' worth of roughness worked into its surface and shading, which the
 * others leave to the shader or do without.
 */
export function buildTree(
  kind: number,
  variant: number,
  detail: Detail
): TreeModel {
  const random = seeded(kind * 7919 + variant * 104_729 + 17);
  const plan = PLANS[kind](random);
  const shape = icosphere(SPLITS[detail]);
  const sides = SIDES[detail];
  const at: number[] = [];
  const facing: number[] = [];
  const paint: number[] = [];
  const index: number[] = [];
  const rough = detail === "bake";
  const girth = SPECIES[kind].girth;
  const middle = plan.base + plan.depth / 2;

  plan.clumps.forEach(({ centre, size, flat }, k) => {
    const first = at.length / 3;
    const seed = kind * 31 + variant * 57 + k * 13;

    for (const [dx, dy, dz] of shape.points) {
      let reach = size * lump(dx, dy, dz, seed);
      let x = centre[0] + dx * reach;
      let y = centre[1] + dy * reach * flat;
      let z = centre[2] + dz * reach;
      // Leaves: the surface in and out, at a twentieth of the tree.
      let leaves = 0;

      if (rough) {
        leaves = perlin(x * 22 + 40, y * 22 + 40, z * 22 + 40, 256, seed);
        reach *= 1 + leaves * 0.12;
        x = centre[0] + dx * reach;
        y = centre[1] + dy * reach * flat;
        z = centre[2] + dz * reach;
      }

      // Its normal: the clump's, leaned toward the whole crown's so the
      // crown still reads as one mass under the sun.
      const own = unit(dx, dy / flat, dz);

      const whole = unit(
        x / (girth * girth),
        (y - middle) / ((plan.depth * plan.depth) / 4),
        z / (girth * girth)
      );

      let normal = unit(
        mix(own[0], whole[0], 0.4),
        mix(own[1], whole[1], 0.4),
        mix(own[2], whole[2], 0.4)
      );

      // Faces turned in toward the crown's middle, and its underside, sit
      // in the crown's own shade.
      const turned =
        (normal[0] * whole[0] + normal[1] * whole[1] + normal[2] * whole[2]) *
          0.5 +
        0.5;

      const up = (y - plan.base) / plan.depth;

      let shade =
        mix(0.35, 1, smoothstep(0.1, 0.85, turned)) *
        mix(0.6, 1, smoothstep(0, 0.9, up));

      if (rough) {
        const tip = (n: number) =>
          perlin(x * 30 + 40, y * 30 + 40, z * 30 + 40, 256, seed + n) * 0.7;

        normal = unit(
          normal[0] + tip(3),
          normal[1] + tip(6),
          normal[2] + tip(9)
        );
        // Darker where the surface dips in, between the leaves.
        shade *= mix(0.72, 1.12, smoothstep(-0.5, 0.5, leaves));
      }

      at.push(x, y, z);
      facing.push(...normal);
      paint.push(FOLIAGE[kind] * shade, Math.max(up, 0) ** 2, 0);
    }

    for (const [a, b, c] of shape.faces) {
      index.push(first + a, first + b, first + c);
    }
  });

  for (const { points, radii } of plan.stems) {
    const first = at.length / 3;

    points.forEach(([x, y, z], level) => {
      for (let s = 0; s < sides; s++) {
        const angle = (s / sides) * Math.PI * 2;
        const [c, sn] = [Math.cos(angle), Math.sin(angle)];
        at.push(x + c * radii[level], y, z + sn * radii[level]);
        facing.push(c, 0, sn);
        paint.push(BARK[kind], 0, 1);
      }
    });

    for (let level = 0; level < points.length - 1; level++) {
      for (let s = 0; s < sides; s++) {
        const n = (s + 1) % sides;
        const low = first + level * sides;
        const high = low + sides;
        index.push(low + s, high + s, low + n);
        index.push(low + n, high + s, high + n);
      }
    }
  }

  return {
    at: new Float32Array(at),
    facing: new Float32Array(facing),
    paint: new Float32Array(paint),
    index: new Uint32Array(index),
  };
}

function unit(x: number, y: number, z: number): Point {
  const length = Math.hypot(x, y, z) || 1;

  return [x / length, y / length, z / length];
}
