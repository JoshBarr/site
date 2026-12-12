// node scripts/traffic/build_streets.mjs from the repo root, after the
// terrain build. © OpenStreetMap contributors, ODbL, same extract as terrain.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createGroundSampler, toNztm } from "../lib/geo.mjs";

const { elements } = JSON.parse(
  await readFile(".cache/terrain/osm_roads.json", "utf8")
);

const {
  groundHeight,
  manifest: { origin },
} = await createGroundSampler("public/terrain");

const widths = {
  primary: 11,
  secondary: 10,
  tertiary: 9,
  residential: 7,
  unclassified: 6,
  living_street: 5,
};

const ways = [];

// Keep all suburbs in the terrain extract. Coordinates are relative to
// the terrain origin, with positive z pointing south.
const size = 1024;
const tiles = new Map();

for (const { tags: t, geometry } of elements) {
  const width = widths[t.highway];

  if (
    !width ||
    t.area === "yes" ||
    t.access === "private" ||
    t.tunnel === "yes" ||
    t.bridge === "yes" ||
    t.ref?.startsWith("SH") ||
    t.junction === "roundabout"
  )
    continue;
  const one = ["yes", "1", "-1"].includes(t.oneway);
  let path = [];

  function flush() {
    if (path.length > 1)
      ways.push({
        name: t.name,
        width,
        one,
        path: t.oneway === "-1" ? path.reverse() : path,
      });
    path = [];
  }

  for (const p of geometry) {
    const [e, n] = toNztm(p.lat, p.lon);
    const point = [e - origin[0], origin[1] - n];

    if (!path.length || distance(path.at(-1), point) > 0.2) path.push(point);
  }

  flush();
}

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

// Stitch OSM splits so traffic continues through side-street junctions.
const ends = new Map();

for (const way of ways) {
  for (const point of [way.path[0], way.path.at(-1)]) {
    const key = String(point);

    if (!ends.has(key)) ends.set(key, []);
    ends.get(key).push(way);
  }
}

const used = new Set();

let streets = 0,
  segments = 0;

let total = 0;

for (const way of ways) {
  if (used.has(way)) continue;
  used.add(way);
  const { name, width, one, path } = way;

  for (const start of [false, true]) {
    while (name) {
      const end = path.at(start ? 0 : -1);

      const next = ends
        .get(String(end))
        .find(
          (w) =>
            !used.has(w) &&
            w.name === name &&
            w.width === width &&
            w.one === one &&
            (!one || !distance(w.path.at(start ? -1 : 0), end))
        );

      if (!next) break;
      used.add(next);
      const more = next.path;

      if (distance(more.at(start ? -1 : 0), end)) more.reverse();

      if (start) path.unshift(...more.slice(0, -1));
      else path.push(...more.slice(1));
    }
  }

  const points = [path[0]];

  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      length = distance(a, b);

    total += length;
    const steps = Math.ceil(length / 5);

    for (let j = 1; j <= steps; j++)
      points.push(a.map((v, k) => v + ((b[k] - v) * j) / steps));
  }

  // Each cross-section carries the centre and two independently sampled
  // kerb heights. Store decimetres horizontally and centimetres vertically.
  const rows = [];

  for (const [i, [x, z]] of points.entries()) {
    const a = points[Math.max(i - 1, 0)],
      b = points[Math.min(i + 1, points.length - 1)];

    const r = width / 2 / (distance(a, b) || 1);

    const dx = (b[1] - a[1]) * r,
      dz = (a[0] - b[0]) * r;

    rows.push(...[x, z, dx, dz].map((v) => Math.round(v * 10)));

    for (const side of [-1, 0, 1]) {
      const y = await groundHeight(
        origin[0] + x + side * dx,
        origin[1] - z - side * dz
      );

      if (!Number.isFinite(y)) throw new Error("Missing terrain");
      rows.push(Math.round(y * 100));
    }
  }

  // Assign each segment to one tile, copying the shared endpoint into
  // both. Keep distance and the traffic seed relative to the whole street.
  let length = 0;
  const pieces = [];
  let piece;

  for (let i = 7; i < rows.length; i += 7) {
    const x = Math.floor(rows[i - 7] / (10 * size));
    const z = Math.floor(rows[i - 6] / (10 * size));
    const key = x + "_" + z;

    if (!piece || piece.key !== key) {
      piece = { key, start: length, rows: rows.slice(i - 7, i) };
      pieces.push(piece);
    }

    length += Math.hypot(rows[i] - rows[i - 7], rows[i + 1] - rows[i - 6]) / 10;
    piece.rows.push(...rows.slice(i, i + 7));
    segments++;
  }

  streets++;

  for (const piece of pieces) {
    if (!tiles.has(piece.key)) tiles.set(piece.key, []);
    tiles.get(piece.key).push({
      width,
      one,
      seed: streets,
      start: piece.start,
      length,
      rows: piece.rows,
    });
  }
}

const out = "public/roads/streets";

await mkdir(out, { recursive: true });

const manifest = [];

for (const [key, parts] of tiles) {
  let min = Infinity,
    max = -Infinity;

  for (const { rows } of parts) {
    for (let i = 4; i < rows.length; i += 7) {
      min = Math.min(min, rows[i], rows[i + 1], rows[i + 2]);
      max = Math.max(max, rows[i], rows[i + 1], rows[i + 2]);
    }
  }

  manifest.push([
    ...key.split("_").map(Number),
    Math.floor(min / 100),
    Math.ceil(max / 100),
  ]);
  await writeFile(out + "/" + key + ".json", JSON.stringify(parts));
}

await writeFile(
  out + "/manifest.json",
  JSON.stringify({ size, tiles: manifest })
);

console.log(
  streets,
  "streets,",
  Math.round(total),
  "metres,",
  segments * 4,
  "triangles,",
  tiles.size,
  "tiles"
);
