// node scripts/traffic/build_streets.mjs from the repo root, after the
// terrain build. © OpenStreetMap contributors, ODbL, same extract as terrain.
import { network, journeys } from "./street_routes.mjs";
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
  const ring = t.junction === "roundabout";
  const width = ring && widths[t.highway] ? 5 : widths[t.highway];

  if (
    !width ||
    t.area === "yes" ||
    t.access === "private" ||
    t.tunnel === "yes" ||
    t.bridge === "yes" ||
    t.ref?.startsWith("SH") ||
    t.name === "Mungavin Interchange"
  )
    continue;
  const one = ring || ["yes", "1", "-1"].includes(t.oneway);
  let path = [];

  function flush() {
    if (path.length > 1)
      ways.push({
        name: t.name,
        ring,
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

const { nodes, edges } = network(ways);

function tileAt(x, z) {
  const key = Math.floor(x / size) + "_" + Math.floor(z / size);

  if (!tiles.has(key)) tiles.set(key, { roads: [], tracks: [], corners: [] });

  return tiles.get(key);
}

async function height(x, z) {
  const y = await groundHeight(origin[0] + x, origin[1] - z);

  if (!Number.isFinite(y)) throw new Error("Missing terrain");

  return y;
}

// Round the inside corners of intersecting strips. A quadratic fillet
// joins the kerbs at tangents, with each vertex draped over the DEM.
for (const { p, arms, radius } of nodes.values()) {
  if (!radius) continue;
  arms.sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x));

  for (const [i, a] of arms.entries()) {
    const b = arms[(i + 1) % arms.length];
    const cross = a.x * b.z - b.x * a.z;
    const dot = a.x * b.x + a.z * b.z;

    if (cross < 0.48) continue;

    const u = (b.width + a.width * dot) / (2 * cross),
      v = (a.width + b.width * dot) / (2 * cross);

    if (Math.min(u, v) < 0 || Math.max(u, v) > 10) continue;

    const x = p[0] + a.x * u - (a.z * a.width) / 2,
      z = p[1] + a.z * u + (a.x * a.width) / 2;

    const corner = [];

    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const east = x + 2.5 * (a.x * (1 - t) ** 2 + b.x * t * t);
      const south = z + 2.5 * (a.z * (1 - t) ** 2 + b.z * t * t);
      corner.push(
        Math.round(east * 10),
        Math.round(south * 10),
        Math.round((await height(east, south)) * 100)
      );
    }

    tileAt(...p).corners.push([
      Math.round(p[0] * 10),
      Math.round(p[1] * 10),
      Math.round((await height(...p)) * 100),
      ...corner,
    ]);
  }
}

let segments = 0,
  total = 0,
  refined = 0;

for (const { width, one, path } of ways) {
  const points = [path[0]];

  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      length = distance(a, b);

    total += length;
    const steps = Math.ceil(length / 5);

    for (let j = 1; j <= steps; j++)
      points.push(
        j === steps ? b : a.map((v, k) => v + ((b[k] - v) * j) / steps)
      );
  }

  // Each cross-section carries the centre and two independently sampled
  // kerb heights. Store decimetres horizontally and centimetres vertically.
  const sections = [];
  let along = 0;
  const gaps = [];

  async function sample(x, z, dx, dz, s) {
    const levels = [];

    for (const side of [-1, 0, 1])
      levels.push(await height(x + side * dx, z + side * dz));

    return { x, z, dx, dz, s, levels };
  }

  for (const [i, p] of points.entries()) {
    const a = points[Math.max(i - 1, 0)],
      b = points[Math.min(i + 1, points.length - 1)];

    const r = width / 2 / (distance(a, b) || 1);

    if (i) along += distance(a, p);
    const radius = nodes.get(String(p))?.radius;

    if (radius) gaps.push([along, radius]);
    const row = await sample(...p, (b[1] - a[1]) * r, (a[0] - b[0]) * r, along);
    const prev = sections.at(-1);

    // Subdivide only where a chord cuts through a crest or floats over
    // a dip at either kerb or the centre.
    if (prev && along - prev.s > 2.2) {
      const mid = await sample(
        (prev.x + row.x) / 2,
        (prev.z + row.z) / 2,
        (prev.dx + row.dx) / 2,
        (prev.dz + row.dz) / 2,
        (prev.s + along) / 2
      );

      if (
        mid.levels.some(
          (v, k) => Math.abs(v - (prev.levels[k] + row.levels[k]) / 2) > 0.09
        )
      ) {
        sections.push(mid);
        refined++;
      }
    }

    sections.push(row);
  }

  let last, part;

  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i];

    const tile = tileAt(a.x, a.z);

    if (tile !== last) {
      part = { paint: width >= 9 && !one, rows: [] };
      tile.roads.push(part);
      last = tile;
    }

    for (const row of part.rows.length ? [b] : [a, b]) {
      const { x, z, dx, dz, levels, s } = row;
      const gap = gaps.some(([at, r]) => Math.abs(at - s) < r);
      part.rows.push(
        ...[x, z, dx, dz].map((v) => Math.round(v * 10)),
        ...levels.map((v) => Math.round(v * 100)),
        Math.round(s * 10),
        gap ? 0 : 1
      );
    }

    segments++;
  }
}

console.log(refined, "extra cross-sections");

await journeys(edges, height, (samples, info) => {
  let last, track;

  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1];
    const tile = tileAt(a[0] / 10, a[1] / 10);

    if (tile !== last) {
      track = { ...info, points: [...a] };
      tile.tracks.push(track);
      last = tile;
    }

    track.points.push(...samples[i]);
  }
});

const out = "public/roads/streets";

await mkdir(out, { recursive: true });

const manifest = [];

for (const [key, parts] of tiles) {
  let min = Infinity,
    max = -Infinity;

  for (const { rows } of parts.roads) {
    for (let i = 4; i < rows.length; i += 9) {
      min = Math.min(min, rows[i], rows[i + 1], rows[i + 2]);
      max = Math.max(max, rows[i], rows[i + 1], rows[i + 2]);
    }
  }

  for (const { points } of parts.tracks) {
    for (let i = 2; i < points.length; i += 5) {
      min = Math.min(min, points[i]);
      max = Math.max(max, points[i]);
    }
  }

  for (const corner of parts.corners) {
    for (let i = 2; i < corner.length; i += 3) {
      min = Math.min(min, corner[i]);
      max = Math.max(max, corner[i]);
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
  ways.length,
  "streets,",
  Math.round(total),
  "metres,",
  segments * 4,
  "triangles,",
  tiles.size,
  "tiles"
);
