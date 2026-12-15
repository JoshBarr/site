// Work on the encoded strips, before the tiles stream independently. Walk
// away from a mapped motorway junction to where the ramp's inside kerb
// clears the shoulder. The highway draws the taper up to that cross section.
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);
const { STREET_TOP } = load("../../src/components/scene/traffic/pavement.ts");
const { MERGE_BLEND } = load("../../src/components/scene/traffic/merges.ts");
const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

export function rampMerges(roads, tiles) {
  const ways = new Map();

  for (const tile of tiles) {
    for (const { id, ramp, rows, joins = [], counts, lanes } of tile.roads) {
      if (!ramp) continue;

      if (!ways.has(id)) ways.set(id, new Map());
      const samples = ways.get(id);

      for (let i = 0; i < rows.length; i += 9) {
        const [x, z, u, v, , h, , s] = rows.slice(i, i + 9);
        samples.set(s, {
          id,
          lanes: counts?.[i / 9] ?? lanes,
          x: x / 10,
          z: z / 10,
          u,
          v,
          y: (h / 100) * VERTICAL_SCALE + STREET_TOP,
          s,
        });
      }

      for (let i = 0; i < joins.length; i += 2)
        samples.get(rows[joins[i] * 9 + 7]).join = joins[i + 1];
    }
  }

  const paths = Array.from(ways.values(), (samples) =>
    Array.from(samples.values()).sort((a, b) => a.s - b.s)
  );

  const ends = new Map();

  for (const path of paths) {
    for (const { join } of [path[0], path.at(-1)]) {
      if (!join) continue;

      if (!ends.has(join)) ends.set(join, []);
      ends.get(join).push(path);
    }
  }

  const merges = [];

  for (const path of paths) {
    for (const step of [1, -1]) {
      const p = step === 1 ? path[0] : path.at(-1);
      const w = Math.hypot(p.u, p.v);
      const at = {};

      if (!roads.find(p.x, p.y, p.z, -p.v / w, p.u / w, at)) continue;
      const road = roads.carriageways[at.carriageway];
      const kind = step === 1 ? roads.junction.leaves : roads.junction.joins;

      // Parallel roads and ramps crossing at other levels are not joins.
      if (
        !road.junctions.some(
          (j) => j.kind & kind && Math.abs(j.s - at.s) < 2
        ) ||
        Math.abs(at.lateral) > 2 ||
        Math.abs(road.y[at.i] - p.y) > 2
      )
        continue;

      const samples = step === 1 ? [...path] : path.slice().reverse();
      const chain = [p.id];

      // A ramp can change way ID before it even clears the highway.
      while (samples.at(-1).join) {
        const next = ends.get(samples.at(-1).join);

        if (next?.length !== 2) break;
        const other = next.find((a) => a[0].id !== samples.at(-1).id);

        if (!other || chain.includes(other[0].id)) break;
        const continuation = step === 1 ? other : other.slice().reverse();

        if (continuation[0].join !== samples.at(-1).join) break;
        chain.push(other[0].id);
        samples.push(...continuation);
      }

      const merge = taper(roads, road, at, step, samples);

      if (merge) {
        const hidden = chain.slice(0, chain.indexOf(merge.id));

        if (hidden.length) merge.hidden = hidden;
        merges.push(merge);
      }
    }
  }

  return merges.sort((a, b) => a.id - b.id);
}

function taper(roads, road, at, step, samples) {
  let k = 0;
  let start = at.i + Number(at.s - road.s[at.i] > road.s[at.i + 1] - at.s);
  const skip = roads.flags.twoWay | roads.flags.tunnel;

  for (
    let i = start;
    i >= 0 && i < road.count && Math.abs(road.s[i] - at.s) < 300;
    i += step
  ) {
    if (road.flags[i] & skip) break;

    const along = (p) =>
      step *
      ((p.x - road.x[i]) * road.rightZ[i] - (p.z - road.z[i]) * road.rightX[i]);

    while (k < samples.length && along(samples[k]) < 0) k++;

    if (k === samples.length) break;

    const a = samples[Math.max(0, k - 1)],
      b = samples[k];

    const row = Math.abs(along(a)) < Math.abs(along(b)) ? k - 1 : k;
    const p = samples[row];
    const half = Math.hypot(p.u, p.v) / 10;
    const left = road.leftEdge(i);

    const offset =
      left -
      ((p.x - road.x[i]) * road.rightX[i] + (p.z - road.z[i]) * road.rightZ[i]);

    if (offset < -half) start = i;

    if (offset < half - 0.65) continue;

    if (!clearsShoulder(road, i, samples, row, step)) continue;
    // Avoid tight turning links. Require a full taper, room to blend
    // back to the surveyed section and a similar heading at the fork.
    const end = samples.findLast((q) => q.id === p.id);

    if (
      Math.abs(road.s[i] - road.s[start]) < 14 ||
      Math.abs(offset - half) > 1.6 ||
      Math.abs(road.y[i] - p.y) > 1.6 ||
      (p.u * road.rightX[i] + p.v * road.rightZ[i]) / (10 * half) > -0.85 ||
      Math.abs(end.s - p.s) < MERGE_BLEND * 10
    )
      break;

    return {
      road: road.name,
      start,
      fork: i,
      width: Math.round(half * 20) / 10,
      ...(p.lanes > 1 && { lanes: p.lanes }),
      id: p.id,
      cut: p.s,
    };
  }
}

// On shallow joins the two edges can touch and then cross again. Check
// the remaining ramp kerb against the actual shoulder segments.
function clearsShoulder(road, fork, samples, row, step) {
  for (let k = row + 1; k < samples.length; k++) {
    const p = samples[k];

    const x = p.x - p.u / 10,
      z = p.z - p.v / 10;

    if (Math.hypot(x - road.x[fork], z - road.z[fork]) > MERGE_BLEND + 5) break;

    for (
      let i = fork;
      i >= 0 &&
      i < road.count - 1 &&
      Math.abs(road.s[i] - road.s[fork]) < MERGE_BLEND + 15;
      i += step
    ) {
      const j = i + 1;

      const a = road.leftEdge(i),
        b = road.leftEdge(j);

      const ax = road.x[i] + road.rightX[i] * a,
        az = road.z[i] + road.rightZ[i] * a;

      const dx = road.x[j] + road.rightX[j] * b - ax,
        dz = road.z[j] + road.rightZ[j] * b - az;

      const t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz);

      if (t >= 0 && t <= 1 && (z - az) * dx >= (x - ax) * dz) return false;
    }
  }

  return true;
}
