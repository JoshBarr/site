// What stands round a building, for its close mesh (shell.mjs): where its
// neighbours leave no room for eaves, and which of its own walls are inside it.
import { roofAbove } from "./awnings.mjs";
import { mappedWall, towerWall } from "./openings.mjs";
import { shellMesh } from "./shell.mjs";

/** Taller than this and it has a parapet, m. */
const EAVE_MAX_HEIGHT = 40;

/** Buildings are looked up by squares this size, m. */
const CELL = 40;

/** A wall's inside when there's roof this far past all of it, probed so, m. */
const PROBE = 0.03;
const SPACING = 0.5;

/** What a building's mesh needs of the others: the roofs right beside it. */
export function createNeighbours(buildings) {
  const cells = new Map();
  const boxes = new Map();

  const cellsOf = ([x0, y0, x1, y1]) => {
    const keys = [];

    for (let i = Math.floor(x0 / CELL); i <= x1 / CELL; i++)
      for (let j = Math.floor(y0 / CELL); j <= y1 / CELL; j++)
        keys.push(`${i},${j}`);

    return keys;
  };

  for (const b of buildings) {
    if (b.deckAt) continue;
    const box = [Infinity, Infinity, -Infinity, -Infinity];

    for (const v of b.roof) {
      const [x, y] = [b.positions[3 * v], b.positions[3 * v + 1]];
      box[0] = Math.min(box[0], x);
      box[1] = Math.min(box[1], y);
      box[2] = Math.max(box[2], x);
      box[3] = Math.max(box[3], y);
    }

    boxes.set(b, box);

    for (const key of cellsOf(box)) {
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(b);
    }
  }

  return (b) => {
    const [x0, y0, x1, y1] = boxes.get(b);
    const reach = [x0 - 0.5, y0 - 0.5, x1 + 0.5, y1 + 0.5];
    const near = new Set(cellsOf(reach).flatMap((key) => cells.get(key) ?? []));
    near.delete(b);

    return [...near].flatMap((other) => {
      const box = boxes.get(other);

      return box[0] < reach[2] &&
        box[1] < reach[3] &&
        box[2] > reach[0] &&
        box[3] > reach[1]
        ? [
            {
              positions: other.positions,
              roof: other.roof,
              shift: other.shift - b.shift,
            },
          ]
        : [];
    });
  };
}

/** A building's close mesh. Needs nothing but its arguments: see close_pool. */
export function closeMesh(b, bottom, neighbours) {
  const eaves = b.top - b.base < EAVE_MAX_HEIGHT;
  const { positions, roof, patterns, openings } = b;

  // A footprint's own pieces run into each other, eaves and all.
  const against = b.source
    ? [{ positions, roof, shift: 0, own: true }, ...neighbours]
    : neighbours;

  const blocked = (x, y, z) =>
    against.some((o) =>
      roofAbove(
        o.positions,
        o.roof,
        o.roof.length,
        x,
        y,
        z - o.shift - (o.own ? 0 : 0.4)
      )
    );

  const draw = patterns ? towerWall : mappedWall;
  const planes = patterns ?? (eaves ? openings : undefined);

  return shellMesh(b, bottom, {
    eaves,
    attic: eaves && !b.windowless && !patterns,
    blocked,
    wall: planes && ((...args) => draw(...args, planes)),
    hidden:
      b.source || !inPieces(roof)
        ? undefined
        : (p, facet) => inside(b, p, facet),
    covered: (x, y, z) => roofAbove(positions, roof, roof.length, x, y, z),
  });
}

/** Whether a roof's in several pieces, with no edges shared between them. */
function inPieces(roof) {
  const parent = new Map();

  const root = (f) => {
    while (parent.has(f)) f = parent.get(f);

    return f;
  };

  const first = new Map();
  let pieces = roof.length / 3;

  for (let i = 0; i < roof.length; i++) {
    const [a, b] = [roof[i], roof[i % 3 === 2 ? i - 2 : i + 1]];
    const key = `${Math.min(a, b)},${Math.max(a, b)}`;
    const f = Math.floor(i / 3);
    const other = first.get(key);

    if (other === undefined) first.set(key, f);
    else if (root(f) !== root(other)) {
      parent.set(root(f), root(other));
      pieces--;
    }
  }

  return pieces > 1;
}

/** Whether a wall's inside another piece of its own footprint, all along. */
function inside({ positions, roof }, p, { loops, plane }) {
  const middle = plane.z;
  let probed = false;

  for (const loop of loops)
    for (const [i, a] of loop.entries()) {
      const b = loop[(i + 1) % loop.length];
      const [p0, p1] = [a, b].map((v) => p.slice(3 * v, 3 * v + 3));
      const long = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);

      if (long < 0.05 || Math.max(p0[2], p1[2]) < middle) continue;
      const probes = Math.max(3, Math.ceil(long / SPACING));

      for (let s = 1; s <= probes; s++) {
        const f = s / (probes + 1);
        const [x, y, z] = [0, 1, 2].map((k) => p0[k] + (p1[k] - p0[k]) * f);

        if (
          !roofAbove(
            positions,
            roof,
            roof.length,
            x + plane.nx * PROBE,
            y + plane.ny * PROBE,
            z
          )
        )
          return false;
      }

      probed = true;
    }

  return probed;
}
