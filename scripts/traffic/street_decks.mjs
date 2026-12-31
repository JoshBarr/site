// The terrain is bare earth. Intersect mapped bridges with the actual
// council structures the scene draws, in the same exaggerated world frame.
import { openSync, readSync, closeSync, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { MEDIAN } from "./forks.mjs";
import { liftCrossings, crossings } from "./overpasses.mjs";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);
const { decodeSurvey: decodeTile } = load("../buildings/prepare.ts");
const { STREET_TOP } = load("../../src/components/scene/traffic/pavement.ts");
const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

/** Bridges side by side at levels further apart than this, m, are two. */
const TWINS = 2.5;

// At a diverge the mapped link begins on the motorway centreline.
// The mainline owns the overlapping strip until the ramp is clear.
export async function highwayOverlap(file, terrain, height, cuts) {
  const { Roads } = load("../../src/components/scene/traffic/roads.ts");
  const { TileIndex } = load("../../src/components/scene/terrain/manifest.ts");
  const roads = new Roads(file, new TileIndex(terrain));

  // The lateral shift from a shared bore to divided carriageways
  // moves the outside edge into the cutting. Clear the shoulder where
  // the survey would hide the line or intersect a wheel.
  for (const r of roads.carriageways) {
    for (let i = 1; i < r.count - 1; i++) {
      if (!((r.flags[i] ^ r.flags[i - 1]) & roads.flags.tunnel)) continue;
      const step = r.flags[i] & roads.flags.tunnel ? -1 : 1;

      for (let k = i + step; k >= 0 && k < r.count; k += step) {
        const d = Math.abs(r.s[k] - r.s[i]);

        if (d > 85 || r.flags[k] & roads.flags.tunnel) break;

        if (d < 10) continue;
        const x = r.x[k] + r.kerbAt(k) * r.rightX[k];
        const z = r.z[k] + r.kerbAt(k) * r.rightZ[k];
        const y = r.y[k] / VERTICAL_SCALE;
        const above = (await height(x, z)) - y;

        if (above > -0.2 && above < 1.5)
          cuts.push([x, z, y, 1].map((v) => Math.round(v * 100) / 100));
      }
    }
  }

  const match = {};

  const overlap = (x, z, y, dx, dz) => {
    const length = Math.hypot(dx, dz);

    return (
      length > 0 &&
      roads.find(
        x,
        y * VERTICAL_SCALE + STREET_TOP,
        z,
        dx / length,
        dz / length,
        match
      )
    );
  };

  return { roads, overlap };
}

/** An underpass's approaches are no steeper than this, and no longer, m. */
const PORTAL_GRADE = 0.07;
const PORTAL_REACH = 45;

const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export async function surveyDecks(samples) {
  const { levels, encoding } = JSON.parse(
    await readFile("public/buildings/manifest.json", "utf8")
  );

  const { level, tiles } = levels.at(-1);

  for (const [x, y, minX, minZ, maxX, maxZ] of tiles) {
    const nearby = samples.filter(
      ({ p: [e, s] }) => e >= minX && e <= maxX && s >= minZ && s <= maxZ
    );

    if (!nearby.length) continue;
    const bytes = await readFile(`public/buildings/${level}/${x}/${y}.bin`);

    const { data } = await decodeTile(new Uint8Array(bytes).buffer, {
      minX,
      minZ,
      maxX,
      maxZ,
      encoding,
    });

    if (!data) continue;
    const { position: p, index } = data;

    for (let i = 0; i < index.length; i += 3) {
      const a = index[i] * 3,
        b = index[i + 1] * 3,
        c = index[i + 2] * 3;

      const bx = p[b] - p[a],
        bz = p[b + 2] - p[a + 2],
        cx = p[c] - p[a],
        cz = p[c + 2] - p[a + 2];

      const det = bx * cz - bz * cx;

      if (Math.abs(det) < 0.01) continue;

      const west = Math.min(p[a], p[b], p[c]),
        east = Math.max(p[a], p[b], p[c]);

      for (const sample of nearby) {
        const [e, s] = sample.p;

        if (e < west || e > east) continue;

        const dx = e - p[a],
          dz = s - p[a + 2];

        const u = (dx * cz - dz * cx) / det,
          v = (dz * bx - dx * bz) / det;

        if (u < 0 || v < 0 || u + v > 1) continue;

        const h =
          ((1 - u - v) * p[a + 1] + u * p[b + 1] + v * p[c + 1]) /
          VERTICAL_SCALE;

        // WCC bridge blocks have a soffit about 1.5 world metres
        // below the top. Reject buildings and free-standing walls.
        sample.hits.push(h);
      }
    }
  }

  for (const sample of samples) {
    const { hits, ground } = sample;

    for (const h of hits) {
      if (
        h > ground + (sample.bridge ? 35 : 2.5) ||
        !hits.some((y) => Math.abs((h - y) * VERTICAL_SCALE - 1.5) < 0.09)
      )
        continue;
      sample.council = true;
      sample.floor = Math.max(sample.floor, h);
    }
  }
}

export function subdivide(path) {
  const points = [path[0]];

  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i];

    const steps = Math.ceil(distance(a, b) / 5);

    for (let j = 1; j <= steps; j++)
      points.push(
        j === steps ? b : a.map((v, k) => v + ((b[k] - v) * j) / steps)
      );
  }

  return points;
}

// Outside the tree mosaic, the roof bake caches 1 m LINZ surface
// heights relative to bare earth. Water and missing returns are zero.
// Take a median across the lanes and suppress isolated vehicles along
// the deck. Never interpret a missing return as a support at sea level.
async function surveyOuterRamps(ways, { rootSize, levels, tileCells }) {
  const {
    range: [x0, x1, z0, z1],
    resolution,
  } = levels[7];

  const size = rootSize / 2 ** 6;
  const tiles = new Map();

  async function sample(a, before, after, width) {
    const x = a.p[0] + rootSize / 2,
      z = a.p[1] + rootSize / 2;

    const tx = Math.floor(x / size),
      tz = Math.floor(z / size);

    const key = tx + "_" + tz;

    if (!tiles.has(key)) {
      const path = ".cache/buildings/chm1m/" + key + ".npy";
      let data;

      if (existsSync(path)) {
        const buf = await readFile(path);
        const offset = 10 + buf.readUInt16LE(8);

        if (
          buf.length - offset !== size * size * 2 ||
          !buf.toString("ascii", 10, offset).includes("'<u2'")
        )
          throw new Error("Bad roof lidar tile " + key);
        data = new Uint16Array(
          buf.buffer,
          buf.byteOffset + offset,
          size * size
        );
      }

      tiles.set(key, data);
    }

    const tile = tiles.get(key);

    if (!tile) return;
    const k = (width * 0.15) / distance(before, after);
    const heights = [];

    for (let t = -2; t <= 2; t++) {
      const col = Math.floor(x - tx * size + t * k * (after[1] - before[1]));
      const row = Math.floor(z - tz * size - t * k * (after[0] - before[0]));

      if (col < 0 || row < 0 || col >= size || row >= size) continue;
      const h = tile[row * size + col] / 100;

      if (h > 0 && h < 25) heights.push(a.ground + h);
    }

    if (heights.length >= 3)
      return heights.sort((u, v) => u - v)[Math.floor(heights.length / 2)];
  }

  for (const { ramp, width, profile, bridge } of ways) {
    if (!ramp || !profile.some((a) => a.overpass)) continue;
    const values = [];

    for (const [i, a] of profile.entries()) {
      const x = (a.p[0] + rootSize / 2) / (tileCells * resolution),
        z = (a.p[1] + rootSize / 2) / (tileCells * resolution);

      if (x >= x0 && x < x1 && z >= z0 && z < z1) continue;

      if (
        !bridge &&
        Math.min(distance(a.p, profile[0].p), distance(a.p, profile.at(-1).p)) >
          55
      )
        continue;

      if (a.below) continue;
      values[i] = await sample(
        a,
        profile[Math.max(0, i - 1)].p,
        profile[Math.min(i + 1, profile.length - 1)].p,
        width
      );
    }

    for (const [i, a] of profile.entries()) {
      if (!Number.isFinite(values[i])) continue;

      const window = values
        .slice(Math.max(0, i - 3), i + 4)
        .filter(Number.isFinite)
        .sort((u, v) => u - v);

      const mid = window[Math.floor((window.length - 1) / 2)];

      if (
        window.filter((h) => Math.abs(h - mid) < 1.2).length < 3 ||
        mid < a.ground + 1
      )
        continue;
      a.floor = Math.max(a.floor, mid);
      a.crossing = true;
    }
  }
}

// LINZ surface mosaic cached by the trees build. Read only the requested
// 2 m pixels of the float32 NumPy raster, which can exceed 600 MB.
async function liftRamps(ways) {
  const path = ".cache/trees/dsm_7.npy";

  const terrain = JSON.parse(
    await readFile("public/terrain/manifest.json", "utf8")
  );

  await surveyOuterRamps(ways, terrain);

  if (!existsSync(path)) {
    console.warn("No level 7 DSM. Interpolating unsurveyed bridge decks.");

    return;
  }

  const { rootSize, levels, tileCells, apron } = terrain;

  const {
    range: [x0, x1, z0, z1],
    resolution,
  } = levels[7];

  const width = (x1 - x0) * tileCells + 1 + 2 * apron;
  const rows = (z1 - z0) * tileCells + 1 + 2 * apron;
  const fd = openSync(path, "r");
  const buf = Buffer.alloc(256);

  try {
    readSync(fd, buf, 0, buf.length, 0);
    const offset = 10 + buf.readUInt16LE(8);
    const header = buf.toString("ascii", 10, offset);

    if (!header.includes("'<f4'") || !header.includes(`(${rows}, ${width})`))
      throw new Error("Rebuild the tree DSM for this terrain");

    function sample([x, z]) {
      const pixel = (v, start) =>
        Math.round((v + rootSize / 2) / resolution) - start * tileCells + apron;

      const i = pixel(x, x0),
        j = pixel(z, z0);

      if (i < 0 || i >= width || j < 0 || j >= rows) return NaN;
      readSync(fd, buf, 0, 4, offset + 4 * (j * width + i));

      return buf.readFloatLE(0);
    }

    for (const { profile, ramp, bridge } of ways) {
      // A bridge's own model can be missing or its ends low: the surface has it.
      if (!ramp && !bridge) continue;
      const raw = profile.map((a) => (a.below ? NaN : sample(a.p)));

      for (const [i, a] of profile.entries()) {
        if (
          !bridge &&
          distance(a.p, profile[0].p) > 55 &&
          distance(a.p, profile.at(-1).p) > 55
        )
          continue;
        // Demand a sustained, shallow grade on either side of the
        // station. Vehicles, gantries and crossing decks break this run.
        const window = raw.slice(Math.max(0, i - 3), i + 4);
        const sorted = [...window].sort((a, b) => a - b);
        const mid = sorted[Math.floor(sorted.length / 2)];

        if (window.length < 4 || !(mid > a.ground && mid < a.ground + 25))
          continue;

        if (
          window.filter((h) => Math.abs(h - mid) < 1.1).length <
          Math.ceil(window.length * 0.8)
        )
          continue;

        if (!Number.isFinite(raw[i]) || Math.abs(raw[i] - mid) > 1) continue;

        const local = raw
          .slice(Math.max(i - 1, 0), i + 2)
          .sort((a, b) => a - b);

        if (Number.isFinite(local[1])) a.floor = Math.max(a.floor, local[1]);
      }
    }
  } finally {
    closeSync(fd);
  }
}

// A single graph includes split ways, forks and abutments. Only shared
// OSM vertices connect levels. A plan-view crossing isn't a connection.
export async function profileDecks(ways, nodes, height, near) {
  const required = new Set();

  for (const w of ways)
    if (w.bridge || w.under) {
      required.add(w);

      for (const p of w.path) {
        const n = nodes.get(String(p));

        for (const e of [...n.incoming, ...n.outgoing]) required.add(e.way);
      }
    }

  const approachesToSurvey = [...required];

  for (const w of ways) if (w.ramp) required.add(w);

  // The bare earth can still have the bridge in it on the street below too.
  for (const w of belowBridges(ways)) required.add(w);

  const shared = new Map(),
    samples = [];

  for (const w of required) {
    const profile = [];

    for (const p of subdivide(w.path)) {
      const key = String(p);
      let a = shared.get(key);

      if (!a) {
        const ground = await height(...p);
        a = { p, ground, floor: ground, hits: [], links: [] };

        if (nodes.has(key)) shared.set(key, a);
        samples.push(a);
      }

      if (w.bridge) {
        a.bridge = true;
        a.half = w.width / 2;
      } else a.approach = true;
      const prev = profile.at(-1);

      if (prev) {
        const d = distance(p, prev.p);
        prev.links.push({ to: a, d });
        a.links.push({ to: prev, d });
      }

      profile.push(a);
    }

    w.profile = profile;
  }

  const bridges = samples.filter((s) => s.bridge);
  // The roof can extend past the mapped bridge onto the first few
  // metres of its approaches. Never pick up an overhead crossing there.
  const approaches = new Set(bridges);

  for (const a of bridges)
    for (const { to } of a.links) {
      approaches.add(to);

      for (const link of to.links) approaches.add(link.to);
    }

  await surveyDecks([...approaches]);
  console.log(
    bridges.filter((a) => a.floor > a.ground).length,
    "of",
    bridges.length,
    "bridge stations lifted to council decks"
  );
  liftCrossings(approachesToSurvey, near);

  // A surface survey sees the topmost road. Mask the motorway
  // footprint on a ramp passing underneath, before filtering the DSM.
  for (const { profile, ramp, bridge } of approachesToSurvey) {
    if (!ramp || bridge) continue;

    for (let i = 1; i < profile.length; i++) {
      const a = profile[i - 1].p,
        b = profile[i].p;

      for (const { t, edge, sine } of crossings(near, ...a, ...b, "under")) {
        if (edge.kind !== "highway") continue;
        const centre = a.map((v, k) => v + (b[k] - v) * t);

        for (const row of profile) {
          if (distance(row.p, centre) < edge.half / sine + 4) row.below = true;
        }
      }
    }
  }

  await liftRamps(approachesToSurvey);

  // Carry the measured and minimum crossing levels along connected
  // approaches before filling gaps in the survey over water.
  const raised = samples.filter((a) => a.crossing);

  for (let i = 0; i < raised.length; i++) {
    const a = raised[i];

    for (const { to, d } of a.links) {
      const h = a.floor - d * 0.085;

      if (to.floor < h) {
        to.floor = h;
        raised.push(to);
      }
    }
  }

  // In gaps between measured decks and abutments, interpolate by
  // distance along the bridge, including across short OSM way splits.
  for (const a of bridges) {
    if (a.approach || a.floor > a.ground || a.links.length !== 2) continue;
    const ends = [];

    for (const link of a.links) {
      let prev = a,
        { to, d } = link;

      while (
        to !== a &&
        !to.approach &&
        to.floor === to.ground &&
        to.links.length === 2
      ) {
        const next = to.links.find((l) => l.to !== prev);

        if (!next) break;
        prev = to;
        to = next.to;
        d += next.d;
      }

      ends.push({ d, h: to.floor });
    }

    const [l, r] = ends;
    a.span = (l.d * r.h + r.d * l.h) / (l.d + r.d);
  }

  for (const a of samples) a.floor = Math.max(a.floor, a.span ?? a.ground);
  levelTwins(ways);

  // Carry raised abutments down the approaches. A hard step at the
  // first non-bridge node would throw traffic back onto the gully floor.
  const queue = [];

  for (const a of samples) {
    if (a.bridge || a.floor > a.ground) queue.push(a);
  }

  for (let i = 0; i < queue.length; i++) {
    const a = queue[i];

    for (const { to, d } of a.links) {
      const floor = a.floor - d * 0.17;

      if (to.floor < floor) {
        to.floor = floor;
        queue.push(to);
      }
    }
  }

  // Some bare-earth samples still contain the upper road. Look for
  // a steep hump on a separate ramp passing under a mapped bridge.
  // Require clear stations on both sides and space below the deck.
  const cuts = [];

  for (const { bridge, profile, width } of required) {
    if (bridge) continue;

    for (let i = 1; i < profile.length - 1; i++) {
      const a = profile[i];

      if (a.bridge || a.cut) continue;
      const prev = profile[i - 1];

      if (Math.abs(a.floor - prev.floor) < 0.22 * distance(a.p, prev.p))
        continue;

      const upper = bridges
        .filter((b) => distance(a.p, b.p) < b.half + 10)
        .sort((b, c) => distance(a.p, b.p) - distance(a.p, c.p))[0];

      if (!upper) continue;

      let l = i,
        r = i;

      while (l > 0 && distance(profile[l].p, upper.p) < upper.half + 26) l--;

      while (
        r < profile.length - 1 &&
        distance(profile[r].p, upper.p) < upper.half + 26
      )
        r++;
      const span = profile.slice(l, r + 1);

      if (span.some((b) => b.bridge || b.links.length !== 2 || b.cut)) continue;

      const left = profile[l],
        right = profile[r];

      const length = distance(left.p, right.p);

      if (length < 15 || Math.abs(left.floor - right.floor) > length * 0.13)
        continue;
      const grade = (right.floor - left.floor) / length;
      const level = (b) => left.floor + distance(b.p, left.p) * grade;

      if (
        upper.floor - level(upper) < 4 ||
        !span.some((b) => b.floor - level(b) > 1.5)
      )
        continue;

      for (const b of span) {
        b.floor = level(b);
        b.cut = true;
        cuts.push(
          [...b.p, b.floor, width / 2].map((v) => Math.round(v * 100) / 100)
        );
      }

      console.log(
        "Underpass",
        profile[i].p.map(Math.round),
        span.length,
        "stations"
      );
    }
  }

  // One the map says goes under: straight through from the ground outside,
  // whatever the bare earth has of the road on top.
  for (const { under, profile, width } of required) {
    if (!under) continue;
    const own = new Set(profile);
    const [first, last] = [profile[0], profile.at(-1)];
    const [from, to] = [approach(first, own), approach(last, own)];
    const length = distance(first.p, last.p) || 1;

    for (const b of profile) {
      const t = Math.min(1, distance(b.p, first.p) / length);
      b.floor = from + (to - from) * t;
      b.cut = true;
      cuts.push(
        [...b.p, b.floor, width / 2].map((v) => Math.round(v * 100) / 100)
      );
    }
  }

  /**
   * How low the road is at an underpass's end: as the ground a little way off
   * has it, where the bank's not still in the way. Grades the approach to it.
   */
  function approach(end, own) {
    const away = new Map([[end, 0]]);

    for (const [a, along] of away)
      for (const { to, d } of a.links)
        if (!own.has(to) && !away.has(to) && along + d < PORTAL_REACH)
          away.set(to, along + d);

    const level = Math.min(
      ...[...away].map(([a, d]) => a.ground + d * PORTAL_GRADE)
    );

    for (const [a, d] of away) {
      const most = level + d * PORTAL_GRADE;

      if (a.floor <= most) continue;
      a.floor = most;
      a.cut = true;
    }

    return level;
  }

  return { shared, cuts };
}

/** Streets on the ground that a bridge crosses with no junction between them. */
export function belowBridges(ways) {
  const spans = ways.filter((way) => way.bridge).map(boxed);

  return ways.filter((way) => {
    if (way.bridge || way.under) return false;
    const { box, path } = boxed(way);

    return spans.some(
      (span) =>
        box[0] <= span.box[2] &&
        box[2] >= span.box[0] &&
        box[1] <= span.box[3] &&
        box[3] >= span.box[1] &&
        path.some(
          (b, i) =>
            i &&
            span.path.some(
              (d, j) => j && cross(path[i - 1], b, span.path[j - 1], d)
            )
        )
    );
  });
}

function boxed({ path }) {
  const [xs, zs] = [0, 1].map((k) => path.map((p) => p[k]));

  return {
    path,
    box: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)],
  };
}

/** Whether a line from a to b passes through one from c to d, not at an end. */
function cross(a, b, c, d) {
  const side = (p, q, r) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);

  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
}

/**
 * Two directions mapped apart on one bridge were measured, or filled in, apart.
 * Each deck comes up to the other where there's only a median between them.
 */
function levelTwins(ways) {
  const decks = ways.filter((way) => way.bridge && way.one && !way.ring);
  const levels = new Map();

  for (const way of decks)
    for (const other of decks) {
      if (way === other) continue;
      const reach = (way.width + other.width) / 2 + MEDIAN;

      for (const [i, a] of way.profile.entries()) {
        const [from, to] = [i - 1, i + 1].map((k) => way.profile[k] ?? a);

        for (let j = 1; j < other.profile.length; j++) {
          const [b, c] = [other.profile[j - 1], other.profile[j]];

          if (distance(a.p, b.p) > reach + distance(b.p, c.p)) continue;
          const [u, v] = [c.p[0] - b.p[0], c.p[1] - b.p[1]];
          const [x, z] = [a.p[0] - b.p[0], a.p[1] - b.p[1]];
          const length = Math.hypot(u, v);
          const t = (x * u + z * v) / length ** 2;

          if (t < 0 || t > 1 || Math.abs(x * v - z * u) / length > reach)
            continue;

          const along =
            ((to.p[0] - from.p[0]) * u + (to.p[1] - from.p[1]) * v) /
            (distance(from.p, to.p) * length);

          const level = b.floor + t * (c.floor - b.floor);

          // One can cross over the other, or be a ramp climbing beside it.
          if (Math.abs(along) > 0.9 && Math.abs(level - a.floor) < TWINS)
            levels.set(a, Math.max(levels.get(a) ?? a.floor, level));
        }
      }
    }

  for (const [a, level] of levels) a.floor = level;
}

// Project the lane sample onto its own way, never onto an overpass
// belonging to another way at the same east/south coordinates.
export function deckLevel(way, x, z) {
  const profile = way?.profile;

  if (!profile) return;

  let best = Infinity,
    level;

  for (let i = 1; i < profile.length; i++) {
    const a = profile[i - 1],
      b = profile[i];

    const dx = b.p[0] - a.p[0],
      dz = b.p[1] - a.p[1];

    const u = x - a.p[0],
      v = z - a.p[1];

    const t = Math.max(0, Math.min(1, (u * dx + v * dz) / (dx * dx + dz * dz)));
    const d = (u - dx * t) ** 2 + (v - dz * t) ** 2;

    if (d >= best) continue;
    best = d;
    level =
      way.bridge || a.cut || b.cut || a.floor > a.ground || b.floor > b.ground
        ? a.floor + (b.floor - a.floor) * t
        : undefined;
  }

  return level;
}
