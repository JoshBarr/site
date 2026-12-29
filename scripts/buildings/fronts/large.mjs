// Large buildings only have the windows that were read off their photos, or
// measured (../tower_patterns.json). The rest have blank walls and a few lamps
// at night, as the build gives its halls and sheds, where a made-up grid of
// windows would be plain to see. Houses keep theirs.
import { createJiti } from "jiti";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

const load = createJiti(import.meta.url);

const { CLADDING, LATER_ROWS, TRIM_BIT, TRIM_END_BIT, WINDOWLESS_SEED } = load(
  "../../../src/components/scene/buildings/seed.ts"
);

/** Over this much roof, m2, or this tall, m: as find.py's BROAD and TALL. */
const BROAD = 400;
const TALL = 12;

/** Those whose cladding is known (dress.mjs), by name: it stays as it is. */
export const graded = new Set();

/** What a vertex's fifth word has besides its ground: a tower's mapping. */
export const MAPPED = 8192;

/** A wall's normal is this level, or it's a roof. */
export const UPRIGHT = 0.3;

/** A corner's coarse place can be this far off its close one, m. */
const NEAR = 12;

/** A building by its ground and seed, which every level of detail shares. */
export const nameOf = (words, v) =>
  (words[6 * v + 4] & 8191) * 65536 + words[6 * v + 5];

/**
 * What a corner says of its building: how far the ground drops there, its
 * ground, its seed and its material's word. A measured tower's walls have a
 * pattern's coordinates in place of some of it, which is found on the nearest
 * corner of its roof or its foot.
 */
export function plainly({ words, material }) {
  const others = new Map();
  const count = material.length;
  const found = new Map();

  const itself = (v) => {
    const [drop, ground, seed] = words.slice(6 * v + 3, 6 * v + 6);
    // A board along the eaves is marked in the top bits of its drop.
    const trim = ground >>> 14 === 1 && drop & TRIM_BIT;

    return [trim ? drop & (TRIM_END_BIT - 1) : drop, ground, seed, material[v]];
  };

  const keyOf = (v) =>
    (words[6 * v + 4] & 8191) * 1024 + (words[6 * v + 5] & 1023);

  // Past the second, a corner's drop is something else (build_tiles.mjs).
  for (let v = 0; v < count; v++)
    if (!(words[6 * v + 4] & MAPPED) && words[6 * v + 4] >>> 14 < 2) {
      const key = keyOf(v);

      if (others.has(key)) others.get(key).push(v);
      else others.set(key, [v]);
    }

  return (v) => {
    if (!(words[6 * v + 4] & MAPPED)) return itself(v);

    if (!found.has(v)) {
      let best;
      let least = Infinity;

      for (const w of others.get(keyOf(v)) ?? []) {
        const off = Math.hypot(
          words[6 * w] - words[6 * v],
          words[6 * w + 1] - words[6 * v + 1]
        );

        if (off < least) [best, least] = [w, off];
      }

      if (best === undefined) throw Error("A tower with neither roof nor foot");
      const [drop, ground, seed, word] = itself(best);
      found.set(v, [drop, ground & 8191, seed, word]);
    }

    return found.get(v);
  };
}

export const normalOf = (point, a, b, c) => {
  const [A, B, C] = [a, b, c].map(point);
  const [ux, uy, uz] = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
  const [vx, vy, vz] = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];

  return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
};

/** Whether a wall's own word says it's a surveyed or a likely house. */
const homely = (word) => {
  const rows = word & 255;

  return rows < 208 && (rows >= LATER_ROWS || ((word >> 11) & 3) > 0);
};

/**
 * A tile's large buildings by name, with where they stand, but for houses and
 * those with measured walls. `rel` is how the tile keeps heights.
 */
export function largeIn({ words, index, material }, point, rel) {
  const found = new Map();
  const measured = new Set();

  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const ground = words[6 * a + 4] & 8191;

    if (words[6 * a + 4] & MAPPED) {
      measured.add(ground * 1024 + (words[6 * a + 5] & 1023));
      continue;
    }

    const name = nameOf(words, a);
    let own = found.get(name);

    if (!own) {
      own = { area: 0, top: 0, house: false, box: [1e9, 1e9, -1e9, -1e9] };
      found.set(name, own);
    }

    own.house ||= homely(material[a]);
    own.area += Math.max(normalOf(point, a, b, c)[1], 0) / 2;

    for (const v of [a, b, c]) {
      const [x, , z] = point(v);
      const { box } = own;

      own.top = Math.max(
        own.top,
        (words[6 * v + 2] / 65535) * rel.range + rel.min
      );
      own.box = [
        Math.min(box[0], x),
        Math.min(box[1], z),
        Math.max(box[2], x),
        Math.max(box[3], z),
      ];
    }
  }

  for (const [name, { area, top, house }] of found) {
    const seed = name % 65536;

    if (
      house ||
      (area < BROAD && top <= TALL) ||
      measured.has(Math.floor(name / 65536) * 1024 + (seed & 1023))
    )
      found.delete(name);
  }

  return found;
}

/**
 * A corner again, for a wall with no windows. One with none laid out has the
 * shader's grid, by its corners' word, which the roof can share.
 */
export function bareOf({ words, material }, plain) {
  const own = new Map();

  return (v) => {
    if (!own.has(v)) {
      const [drop, ground, seed, word] = plain(v);
      own.set(v, material.length);
      words.push(...words.slice(6 * v, 6 * v + 3), drop, ground, seed);
      material.push(word & ~255);
    }

    return own.get(v);
  };
}

/** Gives the vertices and lights `chosen` blank walls, with lamps. */
function darken(tile, chosen) {
  const { words, material } = tile;
  let changed = false;

  for (let v = 0; v < material.length; v++) {
    const name = nameOf(words, v);

    if (words[6 * v + 4] & MAPPED || !chosen(name, v)) continue;

    if (!graded.has(name))
      material[v] = (material[v] & ~768) | (CLADDING.panels << 8);
    words[6 * v + 5] |= WINDOWLESS_SEED;
    changed = true;
  }

  const [count, bytes] = tile.h.subarray(6, 8);

  if (!count) return changed;
  const lights = new Uint16Array(count * 8);
  MeshoptDecoder.decodeVertexBuffer(
    new Uint8Array(lights.buffer),
    count,
    16,
    tile.lights.subarray(0, bytes)
  );
  let lit = false;

  for (let i = 0; i < lights.length; i += 8)
    if (
      !(lights[i + 4] & WINDOWLESS_SEED) &&
      chosen(lights[i + 2] * 65536 + lights[i + 4], undefined, [
        lights[i],
        lights[i + 1],
      ])
    ) {
      lights[i + 4] |= WINDOWLESS_SEED;
      lit = true;
    }

  if (!lit) return changed;

  const encoded = MeshoptEncoder.encodeVertexBuffer(
    new Uint8Array(lights.buffer),
    count,
    16
  );

  tile.lights = new Uint8Array(Math.ceil(encoded.length / 4) * 4);
  tile.lights.set(encoded);
  tile.h = tile.h.slice();
  tile.h[7] = encoded.length;

  return true;
}

/**
 * Takes the made-up windows off a finest tile's large buildings: all of them,
 * or for those `read`, by name, off the walls that weren't. `made` are the
 * walls' windows from before anything was read, `faces` finds a wall's
 * triangles, and `plain` is plainly()'s. Returns those left with none, for the coarser tiles.
 */
export function blankLarge(
  tile,
  large,
  { read, records, made, faces, point, plain }
) {
  const { words, index, material } = tile;
  const named = (v) => (plain(v)[1] & 8191) * 65536 + plain(v)[2];
  const kept = new Set();

  for (const [id, record] of records) {
    const name = named(record.corners[0]);

    if (!large.has(name) && !(words[6 * record.corners[0] + 4] & MAPPED))
      continue;

    if (made.get(id) === record && record.panes.length) records.delete(id);
    else for (const face of faces(...record.corners)) kept.add(face);
  }

  const bare = bareOf(tile, plain);

  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i], index[i + 1], index[i + 2]];
    const rows = material[a] & 255;

    // A measured wall has its own pattern, and one that was read has gone.
    if (kept.has(i) || words[6 * a + 4] & MAPPED || !rows || rows >= 208)
      continue;
    const name = nameOf(words, a);

    if (!large.has(name) || !read.has(name)) continue;
    const [x, y, z] = normalOf(point, a, b, c);

    if (Math.abs(y) > UPRIGHT * Math.hypot(x, y, z)) continue;
    index[i] = bare(a);
    index[i + 1] = bare(b);
    index[i + 2] = bare(c);
  }

  const blank = new Map([...large].filter(([name]) => !read.has(name)));
  darken(tile, (name) => blank.has(name));

  // A hall the build took to be blank, and has glass after all.
  for (let v = 0; v < material.length; v++)
    if (!(words[6 * v + 4] & MAPPED) && read.has(nameOf(words, v)))
      words[6 * v + 5] &= WINDOWLESS_SEED - 1;

  return blank;
}

/** The same for a coarser tile's, by what `blankLarge` returned of them. */
export function blankFar(tile, blank, { minX, minZ, maxX, maxZ }) {
  const { words } = tile;

  return darken(tile, (name, v, at) => {
    const near = blank.get(name);

    if (!near) return false;
    const [u, w] = at ?? [words[6 * v], words[6 * v + 1]];
    const x = minX + (u / 65535) * (maxX - minX);
    const z = minZ + (w / 65535) * (maxZ - minZ);

    return near.some(
      ({ box }) =>
        x > box[0] - NEAR &&
        z > box[1] - NEAR &&
        x < box[2] + NEAR &&
        z < box[3] + NEAR
    );
  });
}
