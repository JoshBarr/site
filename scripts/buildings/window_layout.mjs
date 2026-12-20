// Source-space planes use the same convention as find_openings.py.
// Every box is [kind, left, right, sill, head]. Offsets run along the
// façade from the origin. Sills and heads are absolute elevations.
import { shaderHash } from "../../src/components/scene/shaderHash.ts";
import { wallBoxes } from "./openings.mjs";

// Pitch, share glazed, sill and head in storeys, upright pane count.
// Same families as character.ts. These are artwork estimates.
const families = [
  ["Standard", 3, 0.64, 0.28, 0.85, 2],
  ["Villa", 3, 0.4, 0.22, 0.85, 1],
  ["Bay villa", 3, 0.73, 0.22, 0.85, 2],
  ["Bungalow", 3, 0.72, 0.32, 0.85, 3],
  ["State house", 3.35, 0.62, 0.3, 0.8, 3],
  ["Picture window", 4.1, 0.83, 0.22, 0.8, 2],
  ["Stucco", 3.1, 0.68, 0.14, 0.8, 2],
  ["Terrace", 2.55, 0.85, 0.055, 0.8, 2],
];

const round = (x) => Math.round(x * 1000) / 1000;
const interpolate = (a, b, t) => a + (b - a) * t;

// Two roof tiers can generate the same wall down to the same foundation.
// The higher one must replace both faces or the lower one fills its holes.
function coincidentWalls(walls) {
  const covered = new Set();
  const same = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.005;

  for (const [i, w] of walls.entries()) {
    const covering = walls.findIndex(
      (other, j) =>
        j !== i &&
        Math.abs(other.bottom - w.bottom) < 0.005 &&
        same(w.a, other.a) &&
        same(w.b, other.b) &&
        other.a[2] >= w.a[2] &&
        other.b[2] >= w.b[2] &&
        (j < i || other.a[2] > w.a[2] || other.b[2] > w.b[2])
    );

    if (covering >= 0) covered.add(i);
  }

  return covered;
}

// A recessed wall can be inside another wing. Require a clear line
// from the street to the proposed entrance, one metre above its sill.
function obstructed(walls, [e, n], dx, dy, height) {
  return walls.some(({ a, b, bottom }) => {
    if (height <= bottom) return false;

    const x = b[0] - a[0],
      y = b[1] - a[1];

    const determinant = dx * y - dy * x;

    if (Math.abs(determinant) < 1e-8) return false;

    const sx = e - a[0],
      sy = n - a[1];

    const ray = (sx * y - sy * x) / determinant;
    const along = (sy * dx - sx * dy) / determinant;

    return (
      ray > 0 &&
      ray < 0.999 &&
      along >= 0 &&
      along <= 1 &&
      height < interpolate(a[2], b[2], along)
    );
  });
}

export function layoutBuilding(
  { walls, ground, top, seed, character, street },
  measured = []
) {
  const late = Boolean(character & 128);
  const style = !late && (character & 7) === 4 ? 1 : character & 7;
  const [family, pitch, ratio, sill, head, lights] = families[style];
  const step = late ? 2.85 : 3.4;
  const floors = (character >> 3) & 15;

  const rise =
    floors && !late
      ? Math.max(
          0,
          Math.min(
            1.75,
            Math.round((top - ground - floors * step - 1.9) * 4) / 4
          )
        )
      : 0;

  const rows = floors || Math.max(1, Math.floor((top - ground) / step + 0.1));

  let entry,
    best = -Infinity;

  const covered = coincidentWalls(walls);

  const planes = walls.map(({ a, b, bottom, grade, shopfront }, wall) => {
    const width = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const origin = a.slice(0, 2);
    const right = [(b[0] - a[0]) / width, (b[1] - a[1]) / width];

    const boxes = [],
      details = [];

    const plane = { origin, right, boxes, details, wall };

    if (covered.has(wall)) return plane;
    const roof = (u) => interpolate(a[2], b[2], u / width);
    const terrain = (u) => interpolate(grade[0], grade[1], u / width);

    const add = (kind, l, r, low, high, source, panes, rail) => {
      const box = [kind, ...[l, r, low, high].map(round)];

      const id = [...origin, ...right, (l + r) * 0.5, (low + high) * 0.5]
        .map(round)
        .join("/");

      boxes.push(box);
      details.push({ id, source, panes, rail });

      return boxes.length - 1;
    };

    for (const { kind, left, right: r, low, high } of wallBoxes(
      a,
      b,
      bottom,
      measured
    )) {
      add(
        kind,
        left,
        r,
        low,
        high,
        "measured",
        kind === "door" ? 1 : lights,
        0
      );
    }

    const count = Math.max(1, Math.round(width / (shopfront ? 3.2 : pitch)));
    const span = width / count;

    for (let row = 0; row < rows; row++) {
      const base = ground + rise + row * step;

      if (base > Math.max(a[2], b[2])) break;

      for (let col = 0; col < count; col++) {
        const centre = span * (col + 0.5);

        const room = shaderHash(
          seed * 123 +
            row * 71 +
            Math.floor(origin[0] * 17 + origin[1] * 23) +
            col
        );

        const shop = shopfront && !row;
        const small = !shop && late && style !== 7 && room < 0.22;

        const fraction = shop
          ? 0.86
          : small
            ? 0.33
            : style === 7 && row
              ? 0.54
              : ratio;

        const half = Math.min(
          0.5 * span * fraction,
          0.5 * span - 0.14,
          pitch * fraction * 0.6
        );

        const l = centre - half,
          r = centre + half;

        if (half < 0.33) continue;

        const low = shop
          ? Math.max(terrain(l), terrain(r), ground) + 0.38
          : base + step * (small ? 0.44 : style === 7 && row ? 0.17 : sill);

        const high = Math.min(
          shop ? ground + 2.57 : base + step * head,
          roof(l) - 0.14,
          roof(r) - 0.14
        );

        if (
          low < Math.max(bottom + 0.09, terrain(l) + 0.09, terrain(r) + 0.09) ||
          high - low < 0.74 ||
          (!shop && high < base + step * head - 0.4)
        )
          continue;

        if (
          boxes.some(
            ([, x, y, u, v]) =>
              l < y + 0.1 && r > x - 0.1 && base < v + 0.1 && high > u - 0.1
          )
        )
          continue;

        const rail = shop
          ? 0.78
          : style === 1 || style === 2
            ? 0.5
            : style === 3 || style === 4
              ? 0.74
              : 0;

        const index = add(
          "window",
          l,
          r,
          low,
          high,
          "rules",
          shop ? 2 : small || half < 0.54 ? 1 : lights,
          rail
        );

        if (row || !street || width < 2.2 || bottom >= ground + 0.2) continue;

        const dx = street[0] - origin[0] - centre * right[0],
          dy = street[1] - origin[1] - centre * right[1];

        const distance = Math.hypot(dx, dy);
        const facing = (dx * right[1] - dy * right[0]) / distance;

        const threshold =
          Math.max(terrain(centre - 0.5), terrain(centre + 0.5)) + 0.04;

        const doorHead = threshold + 2.16;

        if (
          facing < 0.45 ||
          Math.abs(threshold - ground) > 0.85 ||
          doorHead > Math.min(roof(centre - 0.5), roof(centre + 0.5)) - 0.14 ||
          threshold <= bottom + 0.05
        )
          continue;

        if (
          boxes.some(
            ([, x, y, u, v], k) =>
              k !== index &&
              centre - 0.6 < y &&
              centre + 0.6 > x &&
              threshold < v + 0.1 &&
              doorHead > u - 0.1
          )
        )
          continue;

        const score =
          (shop ? 6 : 0) +
          facing * 10 -
          distance * 0.35 +
          Math.min(width, 10) * 0.22;

        if (score > best && !obstructed(walls, street, dx, dy, threshold + 1)) {
          best = score;
          entry = { plane, index, centre, threshold, doorHead };
        }
      }
    }

    return plane;
  });

  if (entry && !planes.some((p) => p.boxes.some(([k]) => k === "door"))) {
    const { plane, index, centre, threshold, doorHead } = entry;
    plane.boxes[index] = [
      "door",
      round(centre - 0.48),
      round(centre + 0.48),
      round(threshold),
      round(doorHead),
    ];
    plane.details[index] = {
      id: [
        ...plane.origin,
        ...plane.right,
        centre,
        (threshold + doorHead) * 0.5,
      ]
        .map(round)
        .join("/"),
      source: "rules",
      panes: 1,
      rail: 0,
    };
  }

  return {
    family,
    planes: planes.filter((p) => p.boxes.length),
    hidden: [...covered],
  };
}
