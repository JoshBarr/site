// Validate the shipped strips independently of the terrain bake. Units on
// disk are dm in plan, cm in elevation, with a repeated row at tile seams.
import { createHash } from "node:crypto";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);
const { pavement } = load("../../src/components/scene/traffic/pavement.ts");

// For each bridge, find the largest depression below a straight
// chord joining any two stations, across tile boundaries. A surveyed
// sag can be genuine, so rank these for visual inspection.
function bridgeDip(id, strips) {
  const r = strips.flatMap(({ rows }, j) => (j ? rows.slice(9) : rows));

  let value = 0,
    index = 0;

  for (let i = 0; i < r.length - 9;) {
    let best = -Infinity,
      end = i + 9;

    for (let j = i + 9; j < r.length; j += 9) {
      const slope = (r[j + 5] - r[i + 5]) / (r[j + 7] - r[i + 7]);

      if (slope > best) {
        best = slope;
        end = j;
      }
    }

    for (let k = i + 9; k < end; k += 9) {
      const depth = (r[i + 5] + best * (r[k + 7] - r[i + 7]) - r[k + 5]) / 100;

      if (depth > value) {
        value = depth;
        index = k;
      }
    }

    i = end;
  }

  return {
    id,
    kind: "bridge dip",
    value,
    x: r[index] / 10,
    z: r[index + 1] / 10,
    y: r[index + 5] / 100,
    at: r[index + 7] / 10,
  };
}

export function audit(parts, source, bridges = [], review = () => {}) {
  const ways = new Map(),
    nodes = new Map(),
    issues = [];

  let sections = 0,
    segments = 0,
    length = 0,
    joins = 0,
    through = 0,
    seams = 0;

  for (const part of parts) {
    const { id, rows, counts, joins: links = [] } = part;

    if (
      !Number.isSafeInteger(id) ||
      rows.length < 18 ||
      rows.length % 9 ||
      !rows.every(Number.isSafeInteger) ||
      (counts && counts.length !== rows.length / 9) ||
      links.length % 2
    )
      throw new Error("Malformed strip for way " + id);

    if (!ways.has(id)) ways.set(id, []);
    ways.get(id).push(part);
  }

  function flag(kind, id, r, i, value = 1) {
    issues.push({
      kind,
      id,
      x: r[i] / 10,
      z: r[i + 1] / 10,
      y: r[i + 5] / 100,
      at: r[i + 7] / 10,
      value,
      warning: false,
    });
  }

  const coverage = [];

  for (const id of bridges) {
    const strips = ways.get(id);

    if (!strips)
      issues.push({ kind: "missing bridge", id, value: 1, warning: false });
    else
      for (const part of strips) {
        if (!part.bridge || !part.deck)
          flag("missing bridge deck", id, part.rows, 0);
      }
  }

  for (const id of [...ways.keys()].sort((a, b) => a - b)) {
    const strips = ways.get(id).sort((a, b) => a.rows[7] - b.rows[7]);
    // A taper may use half a short way, or up to 25 metres on each
    // end of a long one. Bound its rate even across a streaming seam.
    const full = strips[0].lanes;
    const taper = Math.min(250, strips.at(-1).rows.at(-2) / 2);

    const change =
      full -
      Math.min(
        strips[0].counts?.[0] ?? full,
        strips.at(-1).counts?.at(-1) ?? full
      );

    let last, lanes, grade;

    for (const part of strips) {
      const { rows: r, counts, joins: links = [], ramp } = part;

      if (last) {
        seams++;

        if (
          !last.every((v, k) => v === r[k]) ||
          lanes !== (counts?.[0] ?? part.lanes)
        )
          flag("tile seam", id, r, 0);
      } else if (r[7] !== 0) flag("missing start", id, r, 0);

      for (let k = 0; k < links.length; k += 2) {
        const i = 9 * links[k],
          node = links[k + 1];

        if (
          !Number.isSafeInteger(node) ||
          !Number.isInteger(links[k]) ||
          i < 0 ||
          i >= r.length
        )
          throw new Error("Bad junction reference on " + id);

        if (!nodes.has(node)) nodes.set(node, { group: [], arms: [] });
        const { group, arms } = nodes.get(node);

        // Each tile supplies one half of the through movement at
        // a seam. Count the shared vertex once but keep both arms.
        for (const j of [i - 9, i + 9]) {
          if (j < 0 || j >= r.length) continue;

          const x = r[j] - r[i],
            z = r[j + 1] - r[i + 1],
            d = Math.hypot(x, z);

          if (d)
            arms.push({
              id,
              r,
              i,
              x: x / d,
              z: z / d,
              g: (r[j + 5] - r[i + 5]) / (10 * d),
            });
        }

        if (last && i === 0) continue;
        group.push({
          id,
          r,
          i,
          lanes: counts?.[i / 9] ?? part.lanes,
          end: r[i + 7] === 0 || (part === strips.at(-1) && i === r.length - 9),
        });
      }

      for (let i = last ? 9 : 0; i < r.length; i += 9) {
        sections++;

        const x = r[i],
          z = r[i + 1],
          u = r[i + 2],
          v = r[i + 3],
          y = r[i + 5];

        const width = Math.hypot(u, v);
        const tilt = Math.max(Math.abs(r[i + 4] - y), Math.abs(r[i + 6] - y));

        // Up to 1 cm in a height difference and 0.708 dm in a vector. No one
        // drives along the median between two bridges.
        const most = part.lanes ? 0.55 : 2;

        if (!width || tilt > most * (width + 0.708) + 1)
          flag("crossfall", id, r, i, tilt / (10 * width));
        const previousLanes = lanes;
        lanes = counts?.[i / 9] ?? part.lanes;

        if (!(lanes >= 0 && lanes <= part.lanes && part.lanes <= 6))
          flag("lane count", id, r, i, lanes);

        if (!i) continue;
        segments++;

        const dx = x - r[i - 9],
          dz = z - r[i - 8],
          d = Math.hypot(dx, dz),
          ds = r[i + 7] - r[i - 2];

        const dy = y - r[i - 4];

        // Two rounded hundredths of a lane and decimetre stationing.
        if (
          part.lanes !== full ||
          Math.abs(lanes - previousLanes) >
            (change * (ds + 1)) / Math.max(1, taper - 0.25) + 0.010001
        )
          flag("lane taper", id, r, i);

        // A branch at a fork moves over from where it's mapped.
        const moved = part.forks || part.open ? 40 : 0;

        if (ds <= 0 || ds > 51 || !d || Math.abs(ds - d) > 2.42 + moved)
          flag("spacing", id, r, i, d / 10);

        if (Math.abs(dy) > (ramp ? 1.8 : 3) * (ds + 1) + 1)
          flag("grade", id, r, i, Math.abs(dy) / (10 * d));
        const slope = dy / (10 * d);

        if (grade !== undefined && Math.abs(grade - slope) > 0.1)
          flag("grade change", id, r, i - 9, Math.abs(grade - slope));
        grade = slope;

        // Verify the actual renderer indices, including pinched bends.
        const U = r[i - 7],
          V = r[i - 6];

        const xs = [-U, 0, U, dx - u, dx, dx + u],
          zs = [-V, 0, V, dz - v, dz, dz + v];

        const faces = pavement(r, i);

        if (faces.length < 6) flag("missing face", id, r, i);

        for (let j = 0; j < faces.length; j += 3) {
          const a = faces[j],
            b = faces[j + 1],
            c = faces[j + 2];

          const area =
            (xs[b] - xs[a]) * (zs[c] - zs[a]) -
            (zs[b] - zs[a]) * (xs[c] - xs[a]);

          if (!(area < 0)) flag("folded face", id, r, i, area);
        }
      }

      last = r.slice(-9);
    }

    if (strips[0].bridge) review(bridgeDip(id, strips));

    // What seals a fork isn't a way.
    if (id > 0) coverage.push([id, last[7]]);
    length += last[7];
  }

  function outwardGrade({ r, i }) {
    const next = i === 0 ? 9 : i - 9;

    return (
      (r[next + 5] - r[i + 5]) /
      (10 * Math.hypot(r[next] - r[i], r[next + 1] - r[i + 1]))
    );
  }

  for (const { group, arms } of nodes.values()) {
    if (arms.length >= 3) {
      for (const [k, a] of arms.entries())
        for (const b of arms.slice(k + 1)) {
          if (a.id === b.id || a.x * b.x + a.z * b.z >= -0.9) continue;
          through++;
          const change = Math.abs(a.g + b.g);

          if (change > 0.1)
            flag("grade change through junction", a.id, a.r, a.i, change);
        }
    }

    if (!group.length) continue;
    const [{ id, r, i, lanes }, b] = group;

    if (group.length < 2) flag("disconnected node", id, r, i);

    for (const other of group.slice(1)) {
      if ([0, 1, 5].some((k) => r[i + k] !== other.r[other.i + k]))
        flag("junction step", id, r, i);
    }

    if (group.length !== 2 || !group.every((g) => g.end)) continue;
    joins++;
    const change = Math.abs(outwardGrade(group[0]) + outwardGrade(b));

    if (change > 0.1) flag("grade change at join", id, r, i, change);

    const q = b.r,
      j = b.i;

    const sign = r[i + 2] * q[j + 2] + r[i + 3] * q[j + 3] < 0 ? -1 : 1;

    if (
      r[i + 2] !== sign * q[j + 2] ||
      r[i + 3] !== sign * q[j + 3] ||
      r[i + 4] !== q[j + 5 - sign] ||
      r[i + 6] !== q[j + 5 + sign]
    )
      flag("kerb seam", id, r, i);

    if (lanes && b.lanes && lanes !== b.lanes) flag("lane seam", id, r, i);
  }

  // At a fork on a bridge the branches lie side by side, with the road's own
  // edges outside them.
  const forks = new Map();

  for (const part of parts)
    for (let k = 0; k < (part.forks?.length ?? 0); k += 2) {
      const node = part.forks[k + 1];

      if (!forks.has(node)) forks.set(node, []);
      forks.get(node).push({ id: part.id, r: part.rows, i: part.forks[k] * 9 });
    }

  for (const group of forks.values()) {
    const [{ id, r, i }] = group;
    const width = ({ r, i }) => Math.hypot(r[i + 2], r[i + 3]);
    const road = group.reduce((a, b) => (width(a) > width(b) ? a : b));
    const [u, v] = [road.r[road.i + 2], road.r[road.i + 3]];
    const reach = width(road);

    const sides = group.flatMap(({ r, i }) =>
      [-1, 1].map(
        (side) =>
          ((r[i] + side * r[i + 2] - road.r[road.i]) * u +
            (r[i + 1] + side * r[i + 3] - road.r[road.i + 1]) * v) /
          reach
      )
    );

    if (
      group.length !== 3 ||
      group.some((a) => a.r[a.i + 5] !== r[i + 5]) ||
      Math.max(...sides) > reach + 2 ||
      Math.min(...sides) < -reach - 2
    )
      flag("fork", id, r, i);
  }

  const digest = createHash("sha256")
    .update(JSON.stringify(coverage))
    .digest("hex");

  if (digest !== source || !coverage.length)
    issues.push({ kind: "source coverage", value: 1, warning: false });

  return {
    ways: ways.size,
    metres: length / 10,
    segments,
    sections,
    seams,
    joins,
    through,
    bridges: bridges.length,
    nodes: nodes.size,
    issues,
  };
}
