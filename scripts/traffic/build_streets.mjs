// node scripts/traffic/build_streets.mjs from the repo root, after the
// terrain, highway and building builds. © OpenStreetMap contributors, ODbL, same extract as terrain.
import {
  highwayOverlap,
  subdivide,
  profileDecks,
  deckLevel,
} from "./street_decks.mjs";
import { lowerRoutes, placePiers, constrainCrossings } from "./overpasses.mjs";
import { forksOf, joinTwins, openEdges, openFork } from "./forks.mjs";
import { normal, solveGrades, stripHeight } from "./grade.mjs";
import { controlsFor, lanesFor } from "./junctions.mjs";
import { rampMerges } from "./merges.mjs";
import { network, journeys } from "./street_routes.mjs";
import { createHash } from "node:crypto";
import { createJiti } from "jiti";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createGroundSampler, toNztm } from "../lib/geo.mjs";
import { underpasses } from "../lib/underpasses.mjs";
import { ownedBy } from "./owned.mjs";

const load = createJiti(import.meta.url);
const { wharfGround } = load("../cities/wellington/terrain.ts");

const { WATERFRONT_ORIGIN } = load(
  "../../src/components/scene/port/wharfPlan.ts"
);

const { elements } = JSON.parse(
  await readFile(".cache/terrain/osm_roads.json", "utf8")
);

const { groundHeight, manifest: terrain } =
  await createGroundSampler("public/terrain");

const { origin } = terrain;

const widths = {
  motorway: 11,
  trunk: 11,
  primary: 11,
  secondary: 10,
  tertiary: 9,
  residential: 7,
  unclassified: 6,
  living_street: 5,
};

// Kerb to kerb, m, off the aerial photos, where they show it. The class above
// still ranks the street for traffic: who gives way, and how fast it moves.
const measured = JSON.parse(
  await readFile("scripts/traffic/street-widths.json", "utf8")
);

const ways = [];

// Keep all suburbs in the terrain extract. Coordinates are relative to
// the terrain origin, with positive z pointing south.
const size = 1024;
const tiles = new Map();

const highwayFile = JSON.parse(
  await readFile("public/roads/roads.json", "utf8")
);

// The highways follow one route each way. A road that has their number but
// isn't on it, a spur or a slip, is a street like any other.
const owned = ownedBy(highwayFile, origin);
const under = underpasses(elements);

for (const { id, tags: t, geometry } of elements) {
  const ring = t.junction === "roundabout";
  const ramp = t.highway.endsWith("_link");
  const bridge = !!t.bridge && t.bridge !== "no";
  const one = ring || ["yes", "1", "-1"].includes(t.oneway);
  const n = Math.min(6, Number(t.lanes) || (one ? 1 : 2));
  const widthTag = parseFloat(t.width);
  let width = widths[t.highway];

  if (ramp || (width && (bridge || t.lanes || t.width))) {
    if (widthTag >= 3 && widthTag <= 24) width = widthTag;
    else if (ramp || one || n >= 3) width = 3.3 * n + (ramp ? 1.1 : 0.6);
  }

  if (ring && width) width = n > 1 ? 3.3 * n + 0.6 : 5;

  const drawn =
    ring || ramp || bridge || widthTag ? width : (measured[id] ?? width);

  if (
    !width ||
    t.area === "yes" ||
    t.access === "private" ||
    (t.tunnel === "yes" && !under.has(id))
  )
    continue;
  let path = [];

  function flush() {
    if (path.length > 1)
      ways.push({
        id,
        bridge,
        ramp,
        under: under.has(id),
        name: t.name,
        reversed: t.oneway === "-1",
        lanes:
          (bridge || ramp) && !ring && t.lane_markings !== "no"
            ? n
            : lanesFor(t, one, width),
        ring,
        width: drawn,
        // Its kerbs show in the photos, and wellington/kerbside.py draws them.
        kerbed: !bridge && !ramp && id in measured,
        rank: width,
        one,
        path: t.oneway === "-1" ? path.reverse() : path,
      });
    path = [];
  }

  const line = [];

  for (const p of geometry) {
    const [e, n] = toNztm(p.lat, p.lon);
    const point = [e - origin[0], origin[1] - n];

    if (!line.length || distance(line.at(-1), point) > 0.2) line.push(point);
  }

  // A ramp leaves along the highway, and is trimmed to it later.
  for (const part of owned(line, ramp || ring)) {
    path = part;
    flush();
  }
}

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

// Canonical order also fixes the order of route choices and seeded departures.
ways.sort((a, b) => a.id - b.id);

const { nodes, edges } = network(ways);

function tileAt(x, z) {
  const key = Math.floor(x / size) + "_" + Math.floor(z / size);

  if (!tiles.has(key))
    tiles.set(key, { roads: [], tracks: [], corners: [], controls: [] });

  return tiles.get(key);
}

async function height(x, z, way) {
  if (way?.sections) return stripHeight(way, x, z);
  const deck = deckLevel(way, x, z);

  if (deck !== undefined) return deck;
  const east = origin[0] + x;
  const north = origin[1] - z;
  const y = await groundHeight(east, north);

  if (!Number.isFinite(y)) throw new Error("Missing terrain");

  // A wharf's deck, where the terrain has the water under it.
  return wharfGround(
    [east - WATERFRONT_ORIGIN[0], north - WATERFRONT_ORIGIN[1]],
    y,
    true
  );
}

const near = await lowerRoutes(terrain, highwayFile);
const { cuts } = await profileDecks(ways, nodes, height, near);

const { roads, overlap } = await highwayOverlap(
  highwayFile,
  terrain,
  height,
  cuts
);

let segments = 0,
  total = 0,
  refined = 0;

for (const way of ways) {
  const { width, lanes, path } = way;
  const points = way.profile?.map((a) => a.p) ?? subdivide(path);

  const length = path
    .slice(1)
    .reduce((sum, p, i) => sum + distance(p, path[i]), 0);

  total += length;
  way.lengthDm = Math.round(length * 10);

  // Adjacent ways with different lane counts share a cross section at
  // their seam. Taper the wider strip into it over the last 25 metres.
  function join(p) {
    const arms = nodes.get(String(p)).arms;

    if (arms.length !== 2) return { width, lanes };

    return {
      width: Math.min(...arms.map((a) => a.width)),
      lanes: Math.min(...arms.map((a) => a.lanes || lanes)),
    };
  }

  const start = join(path[0]),
    end = join(path.at(-1));

  const taper = Math.min(25, length / 2);

  const blend = (s, field, full) =>
    full -
    (full - start[field]) * Math.max(0, 1 - s / taper) -
    (full - end[field]) * Math.max(0, 1 - (length - s) / taper);

  const divides = lanes > 0 && (start.lanes !== lanes || end.lanes !== lanes);
  const under = way.profile?.some((a) => a.cut);
  // Each cross-section carries the centre and two independently sampled
  // kerb heights. Store decimetres horizontally and centimetres vertically.
  const sections = [];
  let along = 0;
  const gaps = [];

  async function sample(x, z, dx, dz, s) {
    const levels = [],
      earth = [];

    const deck = deckLevel(way, x, z);

    const cut =
      under && way.profile.some((a) => a.cut && distance([x, z], a.p) < 3);

    for (const side of [-1, 0, 1]) {
      const ground = await height(x + side * dx, z + side * dz);
      earth.push(ground);
      levels.push(
        deck === undefined ? ground : cut ? deck : Math.max(deck, ground)
      );
    }

    // A deck can't come down. A road in a cutting can.
    const raised = deck !== undefined && !cut;

    return { x, z, dx, dz, s, levels, earth, raised };
  }

  for (const [i, p] of points.entries()) {
    const a = points[Math.max(i - 1, 0)],
      b = points[Math.min(i + 1, points.length - 1)];

    if (i) along += distance(a, p);
    const w = blend(along, "width", width);
    const node = nodes.get(String(p));
    const radius = node?.radius;

    if (radius) gaps.push([along, radius]);
    const [dx, dz] = normal(node, a, b, w / 2);
    const row = await sample(...p, dx, dz, along);
    row.node = node;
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

  way.sections = sections;
  way.gaps = gaps;

  if (divides)
    for (const row of sections)
      row.count = Math.round(blend(row.s, "lanes", lanes) * 100) / 100;
}

constrainCrossings(ways, near);

solveGrades(ways);

// Preserve graph identity through rounding. Two roads crossing at the
// same pixel need not be joined. Only record vertices shared by strips.
let serial = 0;

for (const node of nodes.values()) {
  if (node.arms.length > 2) node.join = ++serial;
}

for (const { sections } of ways) {
  for (const { node } of [sections[0], sections.at(-1)]) {
    if (node.arms.length === 2) node.join ??= ++serial;
  }
}

const mapped = new Map();

for (const [lon, lat, kind, direction] of JSON.parse(
  await readFile("scripts/traffic/controls.json", "utf8")
)) {
  const [e, n] = toNztm(lat, lon);
  mapped.set(String([e - origin[0], origin[1] - n]), { kind, direction });
}

const controls = controlsFor(nodes, mapped);

for (const { kind, x, z, dx, dz, width, one, phase, way } of controls) {
  const half = width / 2;
  const side = one ? 0 : half / 2;

  const east = x + dz * side,
    south = z - dx * side;

  tileAt(east, south).controls.push([
    Math.round(east * 10),
    Math.round(south * 10),
    Math.round(100 * (await height(east, south, way))),
    Math.round(Math.atan2(dx, dz) * 10000),
    one ? width : half,
    kind === "give_way" ? 0 : kind === "stop" ? 1 : 2,
    phase,
  ]);
}

for (const kind of ["give_way", "stop", "traffic_signals"])
  console.log(kind, controls.filter((c) => c.kind === kind).length);

const onDeck = ({ bridge, ramp, profile }) =>
  bridge || (ramp && profile?.some((a) => a.floor > a.ground + 1));

const forks = forksOf(ways, onDeck);

for (const { node } of forks) node.fork = true;

// Round the inside corners of intersecting strips. A quadratic fillet
// joins the kerbs at tangents, on the fitted junction plane.
for (const { p, arms, radius, station, fork } of nodes.values()) {
  if (!radius || fork) continue;
  const [u0, v0] = station.plane;
  const level = (x, z) => station.h + (x - p[0]) * u0 + (z - p[1]) * v0;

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
        Math.round(level(east, south) * 100)
      );
    }

    tileAt(...p).corners.push([
      Math.round(p[0] * 10),
      Math.round(p[1] * 10),
      Math.round(station.h * 100),
      ...corner,
    ]);
  }
}

placePiers(ways, near);

// What seals the gaps in the surface of a bridge, each like a way.
const seals = [];

const seal = (sections) =>
  seals.push({
    id: -1 - seals.length,
    seal: true,
    bridge: true,
    lanes: 0,
    sections,
    gaps: [],
  });

for (const fork of forks) {
  for (const [{ way, row }] of [fork.road, fork.left, fork.right])
    way.gaps = way.gaps.filter(([at]) => Math.abs(at - row.s) > 0.01);
  const sections = openFork(fork);

  if (sections) seal(sections);
}

const split = seals.length;

joinTwins(ways, onDeck).forEach(seal);

console.log(
  split,
  "forks and",
  seals.length - split,
  "medians sealed on bridges,",
  openEdges([...ways.filter(onDeck), ...seals]),
  "edges with a road beside them"
);

for (const way of [...ways, ...seals]) {
  const { id, lanes, sections, bridge, ramp, gaps } = way;
  let last, part;

  const deck = onDeck(way);

  for (let i = 1; i < sections.length; i++) {
    const a = sections[i - 1],
      b = sections[i];

    const tile = tileAt(a.x, a.z);

    if (tile !== last) {
      part = {
        id,
        deck: deck || undefined,
        bridge: bridge || undefined,
        ramp: ramp || undefined,
        counts: a.count !== undefined ? [] : undefined,
        paint: lanes > 0,
        kerbed: way.kerbed || undefined,
        lanes,
        rows: [],
      };
      tile.roads.push(part);
      last = tile;
    }

    for (const row of part.rows.length ? [b] : [a, b]) {
      const { x, z, dx, dz, levels, s } = row;

      const gap =
        gaps.some(([at, r]) => Math.abs(at - s) < r) ||
        (ramp && overlap(x, z, levels[1], -dz, dx));

      const k = part.rows.length / 9;

      if (row.pier !== undefined && (k > 0 || row === sections[0]))
        (part.piers ??= []).push(k, row.pier);

      if (row.node?.join)
        (part[row.node.fork ? "forks" : "joins"] ??= []).push(k, row.node.join);

      if (row.open) (part.open ??= []).push(k, row.open);

      if (!deck) {
        // From the bare earth: beside a bridge, what the grade was fitted to
        // is the deck's own height, and the road would hang in the air.
        const drop = Math.max(
          levels[0] - Math.min(row.ground[0], row.earth[0]),
          levels[2] - Math.min(row.ground[2], row.earth[2])
        );

        if (drop > 0.25)
          (part.fill ??= []).push(k, Math.ceil((drop + 0.35) * 10));
      }

      part.counts?.push(row.count);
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

await journeys(
  edges,
  height,
  (samples, info) => {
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
  },
  overlap
);

const out = "public/roads/streets";

await mkdir(out, { recursive: true });

const manifest = [];

for (const [key, parts] of tiles) {
  let min = Infinity,
    max = -Infinity;

  for (const { rows, piers = [] } of parts.roads) {
    for (let k = 1; k < piers.length; k += 2) min = Math.min(min, piers[k]);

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

  for (const c of parts.controls) {
    min = Math.min(min, c[2]);
    max = Math.max(max, c[2] + 500);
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

// Independent of tile ownership and subdivisions. Detect lost ways
// and missing ends, including a whole tile disappearing from the index.
const source = createHash("sha256")
  .update(JSON.stringify(ways.map((w) => [w.id, w.lengthDm])))
  .digest("hex");

await writeFile(
  out + "/manifest.json",
  JSON.stringify({
    size,
    source,
    bridges: ways.flatMap((w) => (w.bridge ? [w.id] : [])),
    tiles: manifest,
    merges: rampMerges(roads, tiles.values()),
  })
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

terrain.roadCuts = cuts;

await writeFile("public/terrain/manifest.json", JSON.stringify(terrain));
