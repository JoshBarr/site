// npx jiti scripts/trees/fitCards.ts
// Fit four vertices to each variant at low, oblique and overhead angles.
// Sample the same three reprojected pictures as createOctMaterial. Keep a
// margin in alpha and card space for sampling between these directions.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import {
  ATLAS_WIDTH,
  atlasCorner,
  bakeAtlas,
  CUT,
  FRAME,
  frameAxes,
  frameDirection,
  FRAMES,
  LEVELS,
  TREE_LAYERS,
} from "../../src/components/scene/trees/impostor";
import { SPECIES, VARIANTS } from "../../src/components/scene/trees/species";

const levels = bakeAtlas();
const bands = 3;
const samples = 64;
const last = 3;

type V = ReturnType<typeof frameDirection>;

const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

function picture(layer: number, view: V, i: number, j: number, weight: number) {
  const girth = SPECIES[Math.floor(layer / VARIANTS)].girth;
  const facing = frameAxes(view, girth);
  const target = frameDirection(i, j);
  const frame = frameAxes(target, girth);
  const [left, bottom] = atlasCorner(layer);
  const denom = Math.max(0.2, dot(view, target));

  const project = (axis: V, to: V) =>
    dot(axis, to) - (dot(axis, target) * dot(view, to)) / denom;

  const xx = project(facing.right, frame.right);
  const xy = (project(facing.up, frame.right) * facing.half) / girth;
  const yx = (project(facing.right, frame.up) * girth) / frame.half;
  const yy = (project(facing.up, frame.up) * facing.half) / frame.half;

  return (x: number, y: number, mip: number) => {
    const size = FRAME >> mip;
    const width = ATLAS_WIDTH >> mip;

    const texel = (t: number) =>
      Math.max(0, Math.min(size - 1, ((t + 1) * size) / 2 - 0.5));

    const u = texel(x * xx + y * xy),
      v = texel(x * yx + y * yy);

    const a = Math.floor(u),
      b = Math.floor(v);

    const dx = u - a,
      dy = v - b;

    const at =
      (((bottom + j) * size + b) * width + (left + i) * size + a) * 4 + 3;

    const bytes = levels[mip];

    const row = (p: number) =>
      bytes[p] * (1 - dx) + (dx ? bytes[p + 4] * dx : 0);

    return weight * (row(at) * (1 - dy) + (dy ? row(at + width * 4) * dy : 0));
  };
}

type Point = [number, number];

function silhouettes(layer: number) {
  const masks = Array.from(
    { length: bands },
    () => new Uint8Array(samples * samples)
  );

  const side = FRAMES - 1;

  for (let j = 0; j <= side * 4; j++)
    for (let i = 0; i <= side * 4; i++) {
      if (i === side * 2 && j === side * 2) continue;
      const view = frameDirection(i / 4, j / 4);
      const mask = masks[Math.min(bands - 1, Math.floor(view[1] * bands))];

      const a = Math.min(side - 1, Math.floor(i / 4)),
        b = Math.min(side - 1, Math.floor(j / 4));

      const u = i / 4 - a,
        v = j / 4 - b;

      const lower = u + v < 1;

      const read = [
        picture(
          layer,
          view,
          a + (lower ? 0 : 1),
          b + (lower ? 0 : 1),
          Math.abs(1 - u - v)
        ),
        picture(layer, view, a + 1, b, lower ? u : 1 - v),
        picture(layer, view, a, b + 1, lower ? v : 1 - u),
      ];

      for (let k = 0; k < mask.length; k++) {
        if (mask[k]) continue;
        const x = (2 * (k % samples) + 1) / samples - 1;
        const y = (2 * Math.floor(k / samples) + 1) / samples - 1;

        for (let mip = 0; mip <= last; mip++) {
          const threshold =
            255 * (CUT[0] + ((CUT[1] - CUT[0]) * mip) / (LEVELS - 1) - 0.04);

          if (
            read[0](x, y, mip) + read[1](x, y, mip) + read[2](x, y, mip) >
            threshold
          ) {
            mask[k] = 1;
            break;
          }
        }
      }
    }

  return masks.map((mask) => {
    const points: Point[] = [];

    // Only the outermost samples on a row can constrain a straight edge.
    for (let y = 0; y < samples; y++) {
      const row = mask.subarray(y * samples, (y + 1) * samples);

      for (const x of [row.indexOf(1), row.lastIndexOf(1)]) {
        if (x >= 0)
          points.push([(2 * x + 1) / samples - 1, (2 * y + 1) / samples - 1]);
      }
    }

    return points;
  });
}

// Find the closest supporting line x = intercept + slope*y. Constrain
// both ends to the original card, so clamped UVs never extend its edges.
function edge(points: Point[], tilt: boolean) {
  let best = { intercept: 1, slope: 0 };
  const limit = tilt ? 32 : 0;

  for (let n = -limit; n <= limit; n++) {
    const slope = n / 64;
    const intercept = Math.max(...points.map(([x, y]) => x - y * slope)) + 0.05;

    if (intercept + Math.abs(slope) <= 1 && intercept < best.intercept)
      best = { intercept, slope };
  }

  return best;
}

function fit(points: Point[], mode: string) {
  const asymmetric = mode === "fitted";
  const out: number[] = [];

  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const side = edge(
      points.map(([x, y]) => [asymmetric ? sx * x : Math.abs(x), sy * y]),
      mode !== "rect"
    );

    const end = edge(
      points.map(([x, y]) => [sy * y, sx * x]),
      asymmetric
    );

    const x =
      (side.intercept + side.slope * end.intercept) /
      (1 - side.slope * end.slope);

    const y = end.intercept + end.slope * x;
    out.push(sx * Math.ceil(x * 1000), sy * Math.ceil(y * 1000));
  }

  return out;
}

const masks = Array.from({ length: TREE_LAYERS }, (_, i) =>
  silhouettes(i)
).flat();

const shapes = Object.fromEntries(
  ["rect", "trapezoid", "fitted"].map((mode) => {
    const rows = masks.map((points) => fit(points, mode));

    for (const [index, row] of rows.entries()) {
      for (let i = 0; i < 8; i += 2) {
        const j = (i + 2) % 8;
        const dx = row[j] - row[i];
        const dy = row[j + 1] - row[i + 1];

        if (
          masks[index].some(
            ([x, y]) => dx * (1000 * y - row[i + 1]) < dy * (1000 * x - row[i])
          )
        ) {
          throw new Error(`${mode} row ${index} clips sampled foliage`);
        }
      }
    }

    const area = rows.map(
      ([a, b, c, d, e, f, g, h]) =>
        ((e - a) * (h - d) - (f - b) * (g - c)) / 8e6
    );

    console.log(
      mode,
      "mean card area",
      area.reduce((a, b) => a + b) / area.length
    );

    return [mode, rows];
  })
);

const hash = createHash("sha256");

for (const level of levels) hash.update(level);

const source = hash.digest("hex");
const file = "src/components/scene/trees/cardFits.json";

writeFileSync(file, JSON.stringify({ source, bands, last, ...shapes }) + "\n");

execFileSync("node_modules/.bin/oxfmt", [file]);
