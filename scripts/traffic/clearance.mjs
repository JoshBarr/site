// Keep the original LiDAR tiles intact. The tree manifest lists the indices
// whose trunks or crowns intersect a bridge, ramp, track or highway, and of
// the trees the LiDAR saw in a building there's a model of, or in the planes
// and masts on the airport's paving.
import { readFile, writeFile } from "node:fs/promises";
import { createJiti } from "jiti";
import { isDeepStrictEqual } from "node:util";
import sharp from "sharp";

const load = createJiti(import.meta.url);
const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

const { RailNetwork, RAIL_TOP } = load(
  "../../src/components/scene/trains/network.ts"
);

const { Roads } = load("../../src/components/scene/traffic/roads.ts");
const { TileIndex } = load("../../src/components/scene/terrain/manifest.ts");

const { TreeIndex, bandEnd, groundOf } = load(
  "../../src/components/scene/trees/manifest.ts"
);

const { WATERFRONT_ORIGIN, WAITANGI_CROSSINGS } = load(
  "../../src/components/scene/port/wharfPlan.ts"
);

const { CIVIC } = load("../cities/wellington/civic/index.ts");
const { MONUMENTS } = load("../cities/wellington/monuments/index.ts");
const { AIRFIELD_TEXTURES } = load("../../src/city/wellington/airport.ts");

const root = "public/roads/streets";
const file = "public/trees/manifest.json";
const read = async (path) => JSON.parse(await readFile(path, "utf8"));
const manifest = await read(file);
const index = new TreeIndex(manifest);
const { encoding, bands } = manifest;
const bins = new Map();
const cell = (x) => Math.floor(x / 32);
const key = (x, z) => x + 65536 * z;

for (const [tx, tz] of (await read(root + "/manifest.json")).tiles) {
  const { roads } = await read(`${root}/${tx}_${tz}.json`);

  for (const { rows: r, bridge, ramp, deck } of roads) {
    if (!bridge && !ramp) continue;

    for (let j = 9; j < r.length; j += 9) {
      const i = j - 9;

      const x = r[i] / 10,
        z = r[i + 1] / 10,
        y = (r[i + 5] / 100) * VERTICAL_SCALE;

      const dx = r[j] / 10 - x,
        dz = r[j + 1] / 10 - z,
        dy = (r[j + 5] / 100) * VERTICAL_SCALE - y;

      const half = Math.hypot(r[i + 2], r[i + 3]) / 10;
      // A lidar return on a raised deck can be classified as a
      // shorter tree growing directly underneath it.
      insert({ x, y, z, dx, dy, dz, half, deck });
    }
  }
}

function insert(span) {
  const { x, z, dx, dz, half } = span;
  const pad = half + 3;

  for (
    let a = cell(Math.min(x, x + dx) - pad);
    a <= cell(Math.max(x, x + dx) + pad);
    a++
  )
    for (
      let b = cell(Math.min(z, z + dz) - pad);
      b <= cell(Math.max(z, z + dz) + pad);
      b++
    ) {
      const k = key(a, b);

      if (!bins.has(k)) bins.set(k, []);
      bins.get(k).push(span);
    }
}

// The tree bake already excludes trunks on the highway. A tall canopy
// can still straddle both carriageways from a narrow median.
const terrain = new TileIndex(await read("public/terrain/manifest.json"));
const rail = new RailNetwork(await read("public/rail/network.json"), terrain);

// The LiDAR also has returns on the Taranaki jump platform footbridge,
// the ferry vehicle deck and the canopy over the Queens Wharf promenade.
// Centre lines in NZTM and half widths in metres (waterfrontGeometry.ts).
for (const [e, n, y, dx, dz, half] of [
  ...WAITANGI_CROSSINGS.map(({ from, to, width, height }) => [
    WATERFRONT_ORIGIN[0] + from[0],
    WATERFRONT_ORIGIN[1] + from[1],
    height,
    to[0] - from[0],
    from[1] - to[1],
    width / 2,
  ]),
  // City to Sea's broad deck, flared landings and south ramp. The
  // western approach includes a spurious 45 m crown in Civic Square.
  [1748855, 5427657, 7, 42, 5, 11],
  [1748897, 5427652, 7, 33, -25, 12],
  [1748867, 5427636, 6, 46, 7, 8],
  // The climbing net in the children’s garden also reads as a tree.
  [1749547, 5427327, 3.4, 6, 0, 3.6],
  [1749082, 5427559.5, 3.65, 16, -1.5, 1.7],
  [1749249, 5428632, 2.76, 37.5, 217, 21],
  [1748926, 5428091, 4, 33, -3.4, 10.5],
]) {
  insert({
    x: e - terrain.manifest.origin[0],
    z: terrain.manifest.origin[1] - n,
    y,
    dx,
    dz,
    dy: 0,
    half,
    deck: true,
  });
}

for (const { flags, points } of rail.ways) {
  if (flags & rail.flags.tunnel) continue;

  for (let i = 1; i < points.length; i++) {
    const [x, y, z] = rail.point(points[i - 1]);
    const [X, Y, Z] = rail.point(points[i]);
    insert({ x, y: y + RAIL_TOP, z, dx: X - x, dy: Y - y, dz: Z - z, half: 2 });
  }
}

const highways = new Roads(await read("public/roads/roads.json"), terrain);

for (const r of highways.carriageways) {
  for (let i = 1; i < r.count; i++) {
    if (r.flags[i - 1] & highways.flags.tunnel) continue;

    const x = r.x[i - 1],
      y = r.y[i - 1],
      z = r.z[i - 1];

    const half = (r.total[i - 1] * r.laneWidth[i - 1]) / 2;
    insert({ x, y, z, dx: r.x[i] - x, dy: r.y[i] - y, dz: r.z[i] - z, half });
  }
}

function clips(x, z, ground, top, radius) {
  const spans = bins.get(key(cell(x), cell(z)));

  if (!spans) return false;

  for (const s of spans) {
    const u = x - s.x,
      v = z - s.z;

    const t = Math.max(
      0,
      Math.min(1, (u * s.dx + v * s.dz) / (s.dx ** 2 + s.dz ** 2))
    );

    const y = s.y + s.dy * t;

    // Compare with an unexaggerated deck-to-ground distance since
    // tree heights themselves don't include the terrain scale.
    const underside = s.deck
      ? ground + (y - ground) / VERTICAL_SCALE - 1.5
      : y - 0.5;

    if (top < underside || ground > y + 4.5) continue;
    const reach = s.half + Math.min(radius * 0.6, 2.5);

    if ((u - s.dx * t) ** 2 + (v - s.dz * t) ** 2 < reach ** 2) return true;
  }

  return false;
}

const [originE, originN] = terrain.manifest.origin;
const osmIds = new Set(CIVIC.map(({ osm }) => osm));

/** A monument's clear ground, as an outline with a dozen sides. */
const cleared = MONUMENTS.flatMap(({ site: [e, n], clear }) =>
  clear
    ? [
        Array.from({ length: 12 }, (_, i) => [
          e + clear * Math.cos((i * Math.PI) / 6),
          n + clear * Math.sin((i * Math.PI) / 6),
        ]),
      ]
    : []
);

const rings = (await read("scripts/buildings/fronts/public.json")).flatMap(
  ({ osm, ring }) => (osmIds.has(osm) ? [ring] : [])
);

// The bypass's trench under Vivian Street, and the bank behind its walls,
// which the lidar has trees on (wellington/bridges.py).
const BANK = 4.2;

const struts = (await read("scripts/traffic/wellington/struts.json")).map(
  ([ae, an, be, bn]) => {
    const k = BANK / Math.hypot(ae - be, an - bn);
    const [de, dn] = [k * (ae - be), k * (an - bn)];

    return [
      [1748000 + ae + de, 5428000 + an + dn],
      [1748000 + be - de, 5428000 + bn - dn],
    ];
  }
);

const trench = [
  ...struts.map(([a]) => a),
  ...struts.map(([, b]) => b).toReversed(),
];

/** The outlines of what there are models of, and their boxes. */
const outlines = [...rings, ...cleared, trench].map((ring) => {
  const points = ring.map(([e, n]) => [e - originE, originN - n]);
  const xs = points.map(([x]) => x);
  const zs = points.map(([, z]) => z);

  return {
    points,
    minX: Math.min(...xs),
    minZ: Math.min(...zs),
    maxX: Math.max(...xs),
    maxZ: Math.max(...zs),
  };
});

function inBuilding(x, z) {
  return outlines.some(({ points, minX, minZ, maxX, maxZ }) => {
    if (x < minX || x > maxX || z < minZ || z > maxZ) return false;
    let inside = false;

    for (const [i, [bx, bz]] of points.entries()) {
      const [ax, az] = points.at(i - 1);

      if (az > z !== bz > z && x < ((ax - bx) * (z - bz)) / (az - bz) + bx)
        inside = !inside;
    }

    return inside;
  });
}

// Red is the way to the paving's edge, over a half inside it.
const [west, south, east, north] = AIRFIELD_TEXTURES.bounds;

const paving = await sharp("public/airport/ground.png")
  .raw()
  .toBuffer({ resolveWithObject: true });

function onPaving(x, z) {
  const { width, height, channels } = paving.info;
  const u = Math.floor(((x + originE - west) / (east - west)) * width);
  const v = Math.floor(((north - originN + z) / (north - south)) * height);

  if (u < 0 || v < 0 || u >= width || v >= height) return false;

  return paving.data[(v * width + u) * channels] > 128;
}

const excluded = {};
let total = 0;

for (const tile of index.tiles) {
  const { minX, minZ, size, count } = tile;

  let nearby =
    outlines.some(
      (o) =>
        o.minX < minX + size &&
        o.maxX > minX &&
        o.minZ < minZ + size &&
        o.maxZ > minZ
    ) ||
    (minX + originE < east &&
      minX + size + originE > west &&
      originN - minZ > south &&
      originN - minZ - size < north);

  for (let x = cell(minX); x <= cell(minX + size) && !nearby; x++)
    for (let z = cell(minZ); z <= cell(minZ + size); z++)
      if (bins.has(key(x, z))) {
        nearby = true;
        break;
      }

  if (!nearby) continue;
  let start = 0;

  for (const [i, band] of bands.entries()) {
    const end = bandEnd(count, band);

    if (end === start) continue;
    const bytes = await readFile(`public/trees/${i}/${tile.key}.bin`);

    if (bytes.length !== 8 * (end - start))
      throw new Error("Bad tree count for " + tile.key);

    for (let j = 0; j < bytes.length; j += 8) {
      const x = minX + (bytes.readUInt16LE(j) * size) / 65535;
      const z = minZ + (bytes.readUInt16LE(j + 2) * size) / 65535;
      const y = groundOf(bytes.readUInt16LE(j + 4), encoding) * VERTICAL_SCALE;

      if (
        inBuilding(x, z) ||
        onPaving(x, z) ||
        clips(
          x,
          z,
          y,
          y + bytes[j + 7] * encoding.heightStep,
          bytes[j + 6] * encoding.radiusStep
        )
      ) {
        (excluded[tile.key] ??= []).push(start + j / 8);
        total++;
      }
    }

    start = end;
  }
}

console.log(
  total,
  "tree exclusions across",
  Object.keys(excluded).length,
  "tiles"
);

if (process.argv.includes("--write")) {
  manifest.roadExclusions = excluded;
  await writeFile(file, JSON.stringify(manifest));
} else if (!isDeepStrictEqual(manifest.roadExclusions, excluded)) {
  throw new Error(
    "Tree clearance changed. Run node scripts/traffic/clearance.mjs --write"
  );
}
