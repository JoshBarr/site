// What was built and taken down after the council's models (2022) and the
// mapped outlines (2021): since.json, for build_tiles.mjs and fit_roofs.mjs.
//
// It was made by holding every drawn roof in Wellington City against the
// January 2025 lidar (.cache/buildings/chm1m) and the 2025 aerial photo:
//
//   gone   drawn roofs with nothing standing under them in the lidar and no
//          roof in the photo, by build_tiles.mjs's keyOf
//   cut    models that lost a wing: a convex outline to take out of each
//   built  roofs in the lidar with no model or outline over them, traced from
//          it with square corners, as [id, height, [e, n, ...], roof?].
//          Heights are the upper quartile of the lidar's over the ground.
//          The few with a roof of their own are newer than the lidar too, so
//          their outline is off the photo and their height is a guess.
//
// Sheets of each were looked through by eye over the photo. Ohariu and
// Makara's farmland has no photo this fine and older lidar, so nothing there
// counts as gone. Append new ones to `built`, as their ids are their seeds.

import { readFileSync } from "node:fs";

const { gone, cut, built } = JSON.parse(
  readFileSync(new URL("since.json", import.meta.url), "utf8")
);

const GONE = new Set(gone);
const CUT = Map.groupBy(cut, ({ key }) => key);

/** Whether the building with this key has been taken down. */
export const isGone = (key) => GONE.has(key);

/** What's been built, in the form of footprints.json's buildings. */
export const BUILT = built;

/**
 * The triangles of `soup` (e, n, h) outside the wings its building has lost,
 * split along their outlines; `soup` itself where it has lost none.
 */
export function withoutLost(key, soup) {
  const lost = CUT.get(key);

  if (!lost) return soup;
  let triangles = [];

  for (let i = 0; i < soup.length; i += 9) {
    triangles.push([0, 3, 6].map((k) => soup.slice(i + k, i + k + 3)));
  }

  for (const { outline } of lost) {
    triangles = triangles.flatMap((triangle) => outside(triangle, outline));
  }

  return triangles.flat(2);
}

/** A triangle's parts outside a convex outline that runs anticlockwise. */
function outside(triangle, outline) {
  const parts = [];
  let inner = triangle;

  for (let i = 0; i < outline.length && inner.length; i++) {
    const a = outline[i];
    const b = outline[(i + 1) % outline.length];
    const [within, beyond] = split(inner, a, b);

    // A fan over the convex part beyond this side.
    for (let k = 2; k < beyond.length; k++) {
      parts.push([beyond[0], beyond[k - 1], beyond[k]]);
    }

    inner = within;
  }

  // One that only touched the outline stays whole.
  return inner.length < 3 ? [triangle] : parts;
}

/** A convex polygon's parts left and right of the line from a to b. */
function split(polygon, [ae, an], [be, bn]) {
  const side = ([e, n]) => (be - ae) * (n - an) - (bn - an) * (e - ae);
  const left = [];
  const right = [];

  for (const [i, p] of polygon.entries()) {
    const q = polygon[(i + 1) % polygon.length];
    const [sp, sq] = [side(p), side(q)];

    if (sp >= 0) left.push(p);

    if (sp <= 0) right.push(p);

    if (sp * sq < 0) {
      const t = sp / (sp - sq);
      const at = p.map((v, k) => v + (q[k] - v) * t);
      left.push(at);
      right.push(at);
    }
  }

  return [left, right].map((part) => (part.length < 3 ? [] : part));
}
