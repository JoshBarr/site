// Roofs with nothing under them. extractAwnings takes a verandah's slab off
// its building by the underside it finds close below the roof. Plenty of the
// council's houses have one of those all over, a ceiling, and with the whole
// roof taken for a slab nothing was left to stand walls under.
//
// So walk in from outside each finished close mesh, at the ground, over a grid
// of the roof's plan. What that reaches without crossing a wall is open: more
// than an eave's width in from the roof's edge it's a canopy, if the council's
// model is open there too, or walls we lost.
import { triangleNormal } from "./awnings.mjs";
import { sourceShell } from "./roof_recovery.mjs";

const CELL = 0.4;

/** Eaves and the like: open roof this near its edge doesn't count, m. */
const EAVES = 1;

/** A panel this high in the council's models is a wall, m. */
const STOREY = 1.3;

/** With less wall at the ground than this times its side, a roof is bare. */
const BARE = 0.4;

/** Cells each side of a wall that are shut too. */
const SHUT = 2;

/** The least open roof to count as a canopy, or as lost walls, m². */
export const OPEN = 6;

/**
 * Open and whole roof in plan, m², under a mesh in NZTM. Gaps in its walls up
 * to `2 * shut` cells wide don't let anything in: two pieces of a model that
 * don't quite meet aren't a missing wall.
 */
export function openRoof({ positions: p, triangles }, bottom, shut = SHUT) {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];

  for (const v of triangles) {
    x0 = Math.min(x0, p[3 * v]);
    y0 = Math.min(y0, p[3 * v + 1]);
    x1 = Math.max(x1, p[3 * v]);
    y1 = Math.max(y1, p[3 * v + 1]);
  }

  // A margin of outside all round.
  x0 -= (shut + 2) * CELL;
  y0 -= (shut + 2) * CELL;
  const w = Math.ceil((x1 - x0) / CELL) + shut + 3;
  const h = Math.ceil((y1 - y0) / CELL) + shut + 3;

  if (!(w * h < 4e6)) return { open: 0, roof: 0, foot: 0 };
  const roof = new Uint8Array(w * h);
  const wall = new Uint8Array(w * h);
  // The walls' length at the ground, m: each panel's lower triangle.
  let foot = 0;

  for (let t = 0; t < triangles.length; t += 3) {
    const ids = [triangles[t], triangles[t + 1], triangles[t + 2]];
    const n = triangleNormal(p, ...ids);
    const size = Math.hypot(...n);

    if (size < 1e-9) continue;

    const at = ids.map((v) => [
      (p[3 * v] - x0) / CELL,
      (p[3 * v + 1] - y0) / CELL,
    ]);

    if (Math.abs(n[2]) > 0.05 * size) {
      fill(roof, w, at);
      continue;
    }

    if (Math.min(...ids.map((v) => p[3 * v + 2])) > bottom + 0.05) continue;

    // Its longest side in plan, in steps too short to slip between.
    let [a, b] = [at[0], at[1]];

    for (const [c, d] of [
      [at[1], at[2]],
      [at[2], at[0]],
    ])
      if (
        Math.hypot(d[0] - c[0], d[1] - c[1]) >
        Math.hypot(b[0] - a[0], b[1] - a[1])
      )
        [a, b] = [c, d];

    if (ids.filter((v) => p[3 * v + 2] < bottom + 0.05).length === 2)
      foot += CELL * Math.hypot(b[0] - a[0], b[1] - a[1]);
    const steps = Math.ceil(4 * Math.hypot(b[0] - a[0], b[1] - a[1])) + 1;

    for (let k = 0; k <= steps; k++) {
      const x = Math.floor(a[0] + ((b[0] - a[0]) * k) / steps);
      const y = Math.floor(a[1] + ((b[1] - a[1]) * k) / steps);

      for (let v = Math.max(y - shut, 0); v <= Math.min(y + shut, h - 1); v++)
        for (let u = Math.max(x - shut, 0); u <= Math.min(x + shut, w - 1); u++)
          wall[v * w + u] = 1;
    }
  }

  // In from the corner, by sides only: a diagonal wall holds.
  const reached = new Uint8Array(w * h);
  const queue = [0];
  reached[0] = 1;

  for (let i = 0; i < queue.length; i++) {
    const c = queue[i];
    const x = c % w;

    for (const [d, inside] of [
      [c - 1, x > 0],
      [c + 1, x < w - 1],
      [c - w, c >= w],
      [c + w, c < w * (h - 1)],
    ]) {
      if (!inside || reached[d] || wall[d]) continue;
      reached[d] = 1;
      queue.push(d);
    }
  }

  const reach = Math.round(EAVES / CELL);
  let open = 0;
  let covered = 0;
  let [e, n] = [0, 0];

  for (let c = 0; c < roof.length; c++) {
    if (!roof[c]) continue;
    covered++;

    if (!reached[c]) continue;
    const x = c % w;
    const y = (c - x) / w;
    let deep = true;

    for (let dy = -reach; dy <= reach && deep; dy++)
      for (let dx = -reach; dx <= reach && deep; dx++)
        deep = Boolean(roof[(y + dy) * w + x + dx]);

    if (!deep) continue;
    open++;
    e += x;
    n += y;
  }

  return {
    open: open * CELL * CELL,
    roof: covered * CELL * CELL,
    foot,
    at: open && [x0 + (e / open + 0.5) * CELL, y0 + (n / open + 0.5) * CELL],
  };
}

function fill(grid, w, [a, b, c]) {
  const det = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);

  if (Math.abs(det) < 1e-9) return;
  const x0 = Math.floor(Math.min(a[0], b[0], c[0]));
  const x1 = Math.ceil(Math.max(a[0], b[0], c[0]));
  const y0 = Math.floor(Math.min(a[1], b[1], c[1]));
  const y1 = Math.ceil(Math.max(a[1], b[1], c[1]));

  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const [px, py] = [x + 0.5 - c[0], y + 0.5 - c[1]];
      const u = ((b[1] - c[1]) * px + (c[0] - b[0]) * py) / det;
      const v = ((c[1] - a[1]) * px + (a[0] - c[0]) * py) / det;

      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) grid[y * w + x] = 1;
    }
}

/** The council's model, with every wall a storey high taken down to -1000. */
function modelled({ positions, source }) {
  const p = Array.from(positions);
  const triangles = [];

  for (let i = 0; i < source.length; i += 3) {
    const ids = [source[i], source[i + 1], source[i + 2]];
    const z = ids.map((v) => positions[3 * v + 2]);
    const low = z.indexOf(Math.min(...z));

    if (Math.max(...z) - z[low] < STOREY) {
      triangles.push(...ids);
      continue;
    }

    for (const [k, v] of ids.entries()) {
      triangles.push(p.length / 3);
      p.push(p[3 * v], p[3 * v + 1], k === low ? -1000 : z[k]);
    }
  }

  return { positions: p, triangles };
}

/**
 * Reviewed by eye from the audit, by council or OpenStreetMap ID and the metre
 * cell of the centre: drawn with a wall down from every edge of the roof, even
 * one that looks to be inside. A hall in Tawa whose model has no wall along
 * one side, and two houses in Porirua where the roof of one wing hides an edge
 * of another's that does show.
 */
const EVERY_WALL = new Set([
  "22085904@1753945,5439625",
  "1025714622@1759919,5447581",
  "1010773829@1753809,5447453",
]);

export const everyWall = ({ id, centre: [e, n] }) =>
  EVERY_WALL.has(`${id}@${Math.floor(e)},${Math.floor(n)}`);

/**
 * The mesh, or where it's lost walls or posts the council's model has, that
 * model's own. `plain`, the roof's outline taken down to the ground with any
 * verandah filled in, is for where its shell can't be drawn closed, and for
 * measured towers, whose windows are on it. `walled` if it's now closed.
 */
export function withWalls(b, mesh, plain, bottom) {
  if (!mesh) return { mesh };

  if (everyWall(b)) return { mesh: plain, restored: "plain", walled: true };
  const measured = b.patterns || b.openings;
  const ours = openRoof(mesh, bottom);
  const bare = ours.foot < BARE * Math.sqrt(ours.roof);

  if (ours.open < OPEN && !bare) return { mesh };

  if (!measured) {
    const shell = sourceShell(b, bottom);
    const theirs = openRoof(shell, bottom);

    // A street's shops keep their simpler verandahs, if they've lost nothing.
    // Anyone else's canopy has the posts the council gave it.
    const canopy = b.awnings && !b.awnings.street;

    if (
      theirs.open < ours.open - OPEN / 2 ||
      (bare && theirs.foot > ours.foot + 0.3) ||
      (canopy && theirs.open <= ours.open + OPEN / 2)
    )
      return {
        mesh: shell,
        restored: "shell",
        walled: theirs.open < OPEN && theirs.foot >= 2 * Math.sqrt(theirs.roof),
      };
  }

  if (
    plain &&
    ours.open >= OPEN &&
    openRoof(modelled(b), -999).open < ours.open / 3 &&
    openRoof(plain, bottom).open < ours.open / 3
  )
    return { mesh: plain, restored: "plain", walled: true };

  return { mesh };
}
