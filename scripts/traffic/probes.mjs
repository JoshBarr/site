// Check the terrain as it would be after all nearby streets have arrived.
// Group probes by terrain layer so the full network needs only one decoded
// height tile in memory at a time.
import { readFile } from "node:fs/promises";
import { createJiti } from "jiti";
import sharp from "sharp";
import { rampMerges } from "./merges.mjs";

const load = createJiti(import.meta.url);

const { TileIndex, clearUnderpasses } = load(
  "../../src/components/scene/terrain/manifest.ts"
);

const { decodeTerrain } = load("../../src/components/scene/terrain/planes.ts");

const { sampleHeight } = load(
  "../../src/components/scene/terrain/sampleHeight.ts"
);

const { cutRoadbed, overlaps } = load(
  "../../src/components/scene/terrain/roadbed.ts"
);

const { Roads } = load("../../src/components/scene/traffic/roads.ts");

const { RampMerges, taperWidth } = load(
  "../../src/components/scene/traffic/merges.ts"
);

const { medians } = load("../../src/components/scene/traffic/medians.ts");
const { STREET_TOP } = load("../../src/components/scene/traffic/pavement.ts");
const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

/** A highway's bed in lengths of this many points, for the tiles to pick from. */
const LENGTH = 40;

/** The ground's cut this far below the seal, m: coarse tiles come up between. */
const UNDER = 0.2;

/** And this far out past the seal's edge, m: a bank stands back from it. */
const VERGE = 1;

/** The hill's left as it is this near a tunnel's mouth, m. */
const MOUTH = 10;

/**
 * The ground a highway's laid on is smoothed along it and level across it, so
 * a bank beside it can stand higher than its shoulder. Clears the seal's whole
 * width, as streets are.
 */
function* highwayBeds(roads) {
  const inside = medians(roads);
  const { tunnel } = roads.flags;

  for (const road of roads.carriageways) {
    const { x, y, z, s, count, flags, rightX, rightZ } = road;
    const { width } = inside.get(road);
    const mouths = [];

    for (let i = 1; i < count - 1; i++)
      if ((flags[i] ^ flags[i - 1]) & tunnel) mouths.push(s[i]);

    const open = (i) =>
      !(flags[Math.min(i, count - 2)] & tunnel) &&
      mouths.every((at) => Math.abs(s[i] - at) > MOUTH);

    let rows = [];
    const xs = [];
    const zs = [];

    const bed = () => ({
      highway: true,
      roads: [{ id: road.name, highway: true, rows }],
      box: {
        min: { x: Math.min(...xs) - 20, z: Math.min(...zs) - 20 },
        max: { x: Math.max(...xs) + 20, z: Math.max(...zs) + 20 },
      },
    });

    for (let i = 0; i < count; i++) {
      const clear = open(i);

      if (clear) {
        const left = road.leftEdge(i);

        const right =
          road.kerbAt(i) + road.pavedLanes[i] * road.laneWidth[i] + width[i];

        const middle = (left + right) / 2;
        const half = (right - left) / 2 + VERGE;
        const east = x[i] + rightX[i] * middle;
        const south = z[i] + rightZ[i] * middle;
        const h = ((y[i] - STREET_TOP - UNDER) * 100) / VERTICAL_SCALE;

        rows.push(
          east * 10,
          south * 10,
          -10 * rightX[i] * half,
          -10 * rightZ[i] * half,
          h,
          h,
          h,
          s[i] * 10,
          1
        );
        xs.push(east);
        zs.push(south);
      }

      if (xs.length > 1 && (!clear || xs.length > LENGTH || i === count - 1)) {
        yield bed();
        // The next length starts where this one stops.
        rows = clear ? rows.slice(-9) : [];
        xs.splice(0, xs.length - Number(clear));
        zs.splice(0, zs.length - Number(clear));
      } else if (!clear) {
        rows = [];
        xs.length = zs.length = 0;
      }
    }
  }
}

export async function readBeds(root) {
  const read = async (file) => JSON.parse(await readFile(file, "utf8"));

  const { tiles, size, source, bridges, merges } = await read(
    root + "/manifest.json"
  );

  const beds = [];

  for (const [x, z] of tiles) {
    const { roads } = await read(root + "/" + x + "_" + z + ".json");
    beds.push({
      roads,
      box: {
        min: { x: x * size - 16, z: z * size - 16 },
        max: { x: (x + 1) * size + 16, z: (z + 1) * size + 16 },
      },
    });
  }

  // Audit the complete source strips. Cut and probe the adjusted ramps
  // as well, including the taper now drawn by the highway.
  const parts = beds.flatMap(({ roads }) => roads);

  const highway = new Roads(
    await read("public/roads/roads.json"),
    new TileIndex(await read("public/terrain/manifest.json"))
  );

  if (merges?.length) {
    if (JSON.stringify(rampMerges(highway, beds)) !== JSON.stringify(merges))
      throw new Error(
        "Ramp junctions have changed. Run node scripts/traffic/build_merges.mjs"
      );

    const ramps = new RampMerges(highway, merges);
    const ids = new Set(merges.map((m) => m.id));

    for (const bed of beds)
      bed.roads.push(
        ...ramps.trim(bed.roads.filter((part) => ids.has(part.id)))
      );

    for (const merge of merges) {
      const { road, start, fork, id } = merge;
      const c = highway.carriageways.find((c) => c.name === road);
      const rows = [];

      const xs = [],
        zs = [];

      const step = Math.sign(fork - start);

      for (let i = start; i !== fork + step; i += step) {
        // Include a narrow strip of the existing shoulder at the tip.
        const w = taperWidth(c, merge, i);

        const middle = c.leftEdge(i) + (0.5 - w) / 2;

        const x = c.x[i] + c.rightX[i] * middle,
          z = c.z[i] + c.rightZ[i] * middle;

        const h = ((c.y[i] - STREET_TOP) * 100) / VERTICAL_SCALE;
        rows.push(
          x * 10,
          z * 10,
          -5 * c.rightX[i] * (w + 0.5),
          -5 * c.rightZ[i] * (w + 0.5),
          h,
          h,
          h,
          Math.abs(c.s[i] - c.s[start]) * 10,
          1
        );
        xs.push(x);
        zs.push(z);
      }

      beds.push({
        roads: [{ id, rows }],
        box: {
          min: { x: Math.min(...xs) - 16, z: Math.min(...zs) - 16 },
          max: { x: Math.max(...xs) + 16, z: Math.max(...zs) + 16 },
        },
      });
    }
  }

  beds.push(...highwayBeds(highway));

  return { beds, parts, source, bridges };
}

export async function probeTerrain(
  manifest,
  beds,
  issues,
  root = "public/terrain"
) {
  const index = new TileIndex(manifest);
  const { tileCells, apron, encoding, rootSize } = manifest;
  const groups = new Map();

  let probes = 0,
    covered = 0;

  function add(part, i, x, z, y, s) {
    for (let level = index.maxLevel; level >= 0; level--) {
      const size = index.tileSize(level);

      const tile = index.get(
        level,
        Math.floor((x + rootSize / 2) / size),
        Math.floor((z + rootSize / 2) / size)
      );

      if (!tile) continue;

      if (!groups.has(tile)) groups.set(tile, []);
      groups.get(tile).push(part.id, x, z, y, s);

      return;
    }

    // The highways run on past the edge of the ground.
    if (part.highway) return;

    throw new Error("No terrain for way " + part.id + " at row " + i / 9);
  }

  for (const { roads, highway } of beds)
    for (const part of roads) {
      const r = part.rows;
      const seal = highway ? UNDER / VERTICAL_SCALE : 0;

      for (let i = 0; i < r.length; i += 9) {
        if (!i && r[7]) continue;

        // A street's kerbs can be cut into a bank. A highway's shoulder can't.
        const width = Math.hypot(r[i + 2], r[i + 3]) / 10;
        const edge = highway ? (0.9 * (width - VERGE)) / width : 0.5;

        for (const t of [-edge, 0, edge]) {
          const x = (r[i] + t * r[i + 2]) / 10,
            z = (r[i + 1] + t * r[i + 3]) / 10;

          const y =
            (r[i + 5] + Math.abs(t) * (r[i + (t < 0 ? 4 : 6)] - r[i + 5])) /
              100 +
            seal;

          add(part, i, x, z, y, r[i + 7] / 10);
        }

        if (i)
          add(
            part,
            i,
            (r[i] + r[i - 9]) / 20,
            (r[i + 1] + r[i - 8]) / 20,
            (r[i + 5] + r[i - 4]) / 200 + seal,
            (r[i + 7] + r[i - 2]) / 20
          );
      }
    }

  for (const [tile, group] of groups) {
    const { level, x: tx, y: tz } = tile;
    const step = index.tileSize(level) / tileCells;
    const [west, north] = index.tileOrigin(level, tx, tz);

    const image = sharp(root + "/" + level + "/" + tx + "/" + tz + ".webp");
    let heights;

    if (manifest.versions) {
      const pixels = await image.greyscale().raw().toBuffer();
      heights = decodeTerrain(pixels, index.samples, 1).heights;
    } else {
      const { data, info } = await image
        .raw()
        .toBuffer({ resolveWithObject: true });

      heights = new Uint8Array(index.samples ** 2 * 2);

      for (let k = 0, j = 0; k < heights.length; k += 2, j += info.channels) {
        heights[k] = data[j];
        heights[k + 1] = data[j + 1];
      }
    }

    if (!manifest.roadbedsBaked) {
      clearUnderpasses(index, tile, heights);

      for (const bed of beds)
        if (overlaps(index, tile, bed)) cutRoadbed(index, tile, heights, bed);
    }

    for (let k = 0; k < group.length; k += 5) {
      const id = group[k],
        x = group[k + 1],
        z = group[k + 2],
        y = group[k + 3],
        at = group[k + 4];

      const u = (x - west) / step + apron,
        v = (z - north) / step + apron;

      probes++;

      const ground =
        sampleHeight(heights, index.samples, u, v) / encoding.scale -
        encoding.offset;

      const depth = (ground - y) * VERTICAL_SCALE - STREET_TOP;

      if (depth > 0) {
        covered++;
        issues.push({
          kind: "terrain overlap",
          id,
          x,
          z,
          y,
          at,
          value: depth,
          warning: false,
        });
      }
    }
  }

  return { probes, covered };
}
