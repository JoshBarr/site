import { Float32BufferAttribute } from "three/webgpu";
import { compileLOD } from "../assets/lod";
import { barkLayer, sprayLayer } from "../trees/foliage";
import { KANUKA, MAHOE } from "../trees/species";
import { ModelBuilder, type Vec } from "../models/builder";
import { random } from "../random";
import type { Species } from "./planting";

/** Texels a view. A card takes over at some 60 px tall, twice that on a dense
 * screen. */
export const SHRUB_FRAME = 128;

// Wellington growth forms. The 2 m lidar samples resolve the clump, so
// the last few pairs of leaves are grouped into sprays at this scale.
function woody(fine: boolean) {
  const plant = new ModelBuilder();
  plant.sides = 3;
  let seed = fine ? 904 : 357;
  const next = () => random(seed++);
  const root: Vec = [0, -0.18, 0];
  const stems = fine ? 15 : 12;
  const skin: number[] = [];
  const kind = fine ? KANUKA : MAHOE;
  const layer = sprayLayer(kind);

  for (let i = 0; i < stems; i++) {
    const turn = i * 2.4 + next() * 0.35;
    const reach = Math.sqrt(i / stems) * (fine ? 0.58 : 0.73);
    const top = 1.52 - reach * reach * (fine ? 1.7 : 1.45) - next() * 0.2;

    const at = (r: number, y: number, angle = turn): Vec => [
      Math.cos(angle) * r,
      y,
      Math.sin(angle) * r,
    ];

    const fork = at(reach * 0.48, top * 0.39);
    plant.use(0x423c36);
    plant.cylinder(root, fork, 0.027);
    plant.cylinder(fork, at(reach, top), 0.014);

    while (skin.length < plant.size * 3) skin.push(0, 0, barkLayer(kind));

    for (let j = 0; j < 10; j++) {
      const t = j / 10;
      const axis = turn + j * 2.4;
      const start = at(reach * (0.48 + 0.52 * t), top * (0.39 + 0.61 * t));
      const length = (0.46 - t * 0.12) * (0.7 + next() * 0.3);
      const lift = (fine ? 0.41 : 0.27) * (0.6 + next() * 0.4);

      const shoot = (u: number, width: number, y: number): Vec => [
        start[0] + Math.cos(axis) * length * u - Math.sin(axis) * width,
        start[1] + lift * u + y,
        start[2] + Math.sin(axis) * length * u + Math.cos(axis) * width,
      ];

      // Each pair of sprays shares a twig, with the second turned
      // out of the first's plane so the tip also reads from above.
      const tone = Math.round(71 + 23 * t + next() * 26);
      plant.use(tone * 0x010101);
      const span = 0.5 * Math.hypot(length, lift);

      for (const roll of [next() * 0.6, 1.3 + next() * 0.6]) {
        const corner = (u: number, w: number): Vec => {
          const dy = w * span * Math.sin(roll);

          return shoot(
            u - (dy * lift) / (length * length + lift * lift),
            w * span * Math.cos(roll),
            dy
          );
        };

        const a = corner(0, -1),
          b = corner(0, 1),
          c = corner(1, 1),
          d = corner(1, -1);

        // Choose a point just behind the plane to keep the UV winding.
        const inside: Vec = [
          a[0] +
            Math.cos(axis) * lift * Math.cos(roll) -
            Math.sin(axis) * Math.sin(roll) * length,
          a[1] - length * Math.cos(roll),
          a[2] +
            Math.sin(axis) * lift * Math.cos(roll) +
            Math.cos(axis) * Math.sin(roll) * length,
        ];

        plant.quad(inside, a, b, c, d);
        skin.push(0, 0, layer, 1, 0, layer, 1, 1, layer);
        skin.push(0, 0, layer, 1, 1, layer, 0, 1, layer);
      }
    }
  }

  const geometry = plant.build();
  geometry.setAttribute("skin", new Float32BufferAttribute(skin, 3));

  return geometry;
}

// Overlapping fans of folded, arching blades. Outer blades droop well
// below the upright leaves at the heart of each rosette.
function flax() {
  const plant = new ModelBuilder();

  for (let i = 0; i < 7; i++) {
    const angle = i * 2.4;

    const x = Math.cos(angle),
      z = Math.sin(angle);

    for (let j = -6; j <= 6; j++) {
      const t = j / 6;
      const run = t * (0.65 + 0.22 * random(i * 27 + j));
      const up = 1.4 + random(i * 19 + j) * 0.32 - t * t * 0.85;

      const point = (u: number, w: number): Vec => {
        const r = 0.13 + run * u;
        const side = w + u * u * 0.24 * Math.sin(j * 4);

        return [
          x * r - z * side,
          -0.16 + u * (up + 0.16) + u * (1 - u) * t * t * 2.1,
          z * r + x * side,
        ];
      };

      plant.use([0x535353, 0x737373, 0x606060][(i + j + 6) % 3]);
      const a = point(0, 0);

      for (let k = 0; k < 3; k++) {
        const u = k / 4;
        plant.quad(
          [0, -1, 0],
          point(u, -0.035),
          point(u, 0.035),
          point(u + 0.25, 0.035),
          point(u + 0.25, -0.035)
        );
      }

      plant.triangle(a, point(0.75, -0.035), point(0.75, 0.035), point(1, 0));
    }
  }

  return plant.build();
}

// Chunk visibility owns the far cutoff. Every submitted shrub gets a draw.
const common: Omit<Species, "name" | "geometry"> = {
  height: 2.1,
  root: 0.2,
  radius: 1.22,
  lod: compileLOD([
    { kind: "mesh", id: "mesh", maxMetresPerPixel: 0.045, maxDistance: 45 },
    { kind: "impostor", id: "card" },
  ]),
  cut: [0.3, 0.14],
  crisp: true,
  cardTone: 0.9,
  lightest: 0.2,
  sway: 0.004,
};

// Same order as the two form bits in build_shrubs.py.
export const shrubs: Species[] = [
  { ...common, name: "Broadleaf shrub", geometry: () => woody(false) },
  { ...common, name: "Fine scrub", geometry: () => woody(true), radius: 1.05 },
  { ...common, name: "Flax", geometry: flax, thinBlades: true, sway: 0.008 },
];
