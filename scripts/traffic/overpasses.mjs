// The elevations here describe the meshes in the scene, in world metres.
// Keep the underside above trains (including roof equipment) and trucks.
import { readFile } from "node:fs/promises";
import { createJiti } from "jiti";

const load = createJiti(import.meta.url);

const { RailNetwork, RAIL_TOP, BALLAST_TOE, BALLAST_TOP, STREET_BED } = load(
  "../../src/components/scene/trains/network.ts"
);

const { Roads, HIGHWAY_DECK, HIGHWAY_SKIRT } = load(
  "../../src/components/scene/traffic/roads.ts"
);

const { TileIndex, nztmToWorld } = load(
  "../../src/components/scene/terrain/manifest.ts"
);

const { VERTICAL_SCALE } = load("../../src/components/scene/terrain/scale.ts");

const { STREET_TOP, DECK_DEPTH } = load(
  "../../src/components/scene/traffic/pavement.ts"
);

// Grid broad phase. A crossing requires an actual segment intersection.
function grid(pad = 24) {
  const cells = new Map();
  const key = (x, z) => Math.floor(x / 32) + 65536 * Math.floor(z / 32);

  function add(x, z, y, X, Z, Y, details) {
    const edge = { x, z, y, dx: X - x, dz: Z - z, dy: Y - y, ...details };

    for (
      let i = Math.floor((Math.min(x, X) - pad) / 32);
      i <= Math.floor((Math.max(x, X) + pad) / 32);
      i++
    )
      for (
        let j = Math.floor((Math.min(z, Z) - pad) / 32);
        j <= Math.floor((Math.max(z, Z) + pad) / 32);
        j++
      ) {
        const k = i + 65536 * j;

        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(edge);
      }
  }

  return { add, near: (x, z) => cells.get(key(x, z)) ?? [] };
}

export async function lowerRoutes(terrain, highwayFile) {
  const index = new TileIndex(terrain);

  const rail = new RailNetwork(
    JSON.parse(await readFile("public/rail/network.json", "utf8")),
    index
  );

  const highway = new Roads(highwayFile, index);
  const { add, near } = grid();
  const p = rail.points;

  for (const { points, flags } of rail.ways) {
    if (flags & rail.flags.tunnel) continue;
    const flush = !!(flags & rail.flags.street);

    for (let i = 1; i < points.length; i++) {
      const a = 3 * points[i - 1],
        b = 3 * points[i];

      add(
        p[a],
        p[a + 2],
        p[a + 1] + RAIL_TOP,
        p[b],
        p[b + 2],
        p[b + 1] + RAIL_TOP,
        {
          kind: "rail",
          half: 2,
          clearance: 5,
          above: !!(flags & rail.flags.bridge),
          top: flush
            ? -STREET_BED - RAIL_TOP
            : flags & rail.flags.model
              ? 0
              : BALLAST_TOP - RAIL_TOP,
          flush,
        }
      );
    }
  }

  for (const r of highway.carriageways) {
    const { points } = highwayFile.carriageways[r.name];

    for (let i = 0; i < r.count - 1; i++) {
      if (r.flags[i] & highway.flags.tunnel) continue;
      const bridge = !!(r.flags[i] & highway.flags.bridge);

      // Where the map has it, for the streets that meet it at a point: the
      // highway's drawn a little to one side (traffic/alignment.ts).
      const mapped = nztmToWorld(
        index.manifest,
        points[i * 3],
        points[i * 3 + 1]
      );

      add(r.x[i], r.z[i], r.y[i], r.x[i + 1], r.z[i + 1], r.y[i + 1], {
        kind: "highway",
        mapped,
        half: (r.total[i] * r.laneWidth[i]) / 2 + 1,
        clearance: 4.5,
        bridge,
        above:
          bridge ||
          r.clear[i] > HIGHWAY_SKIRT ||
          r.clear[i + 1] > HIGHWAY_SKIRT,
      });
    }
  }

  return near;
}

// Intersect a road chord with a track or carriageway. Report the lower
// surface interpolated at the crossing and the angle between the routes.
export function crossings(near, x, z, X, Z, mode) {
  const dx = X - x,
    dz = Z - z;

  const hits = [];

  for (const e of near(x, z)) {
    if (
      e.kind === "highway" &&
      !(mode === "under" ? e.above : mode === "ramp" && !e.bridge)
    )
      continue;
    const det = dx * e.dz - dz * e.dx;

    if (Math.abs(det) < 1e-6) continue;

    const u = e.x - x,
      v = e.z - z;

    const t = (u * e.dz - v * e.dx) / det,
      s = (u * dz - v * dx) / det;

    if (t < 0 || t > 1 || s < 0 || s > 1) continue;
    const sine = Math.abs(det) / (Math.hypot(dx, dz) * Math.hypot(e.dx, e.dz));

    // At an abutment or merge the two pieces share a vertex. A
    // transverse road with no such connection must have headroom.
    if (e.kind !== "rail") {
      if (sine < 0.34) continue;

      if (
        e.kind === "highway" &&
        Math.min(t, 1 - t) * Math.hypot(dx, dz) < 0.16 &&
        Math.min(s, 1 - s) * Math.hypot(e.dx, e.dz) < 0.16
      )
        continue;
    }

    hits.push({ t, sine, level: e.y + s * e.dy, edge: e, s });
  }

  return hits;
}

export function liftCrossings(ways, near) {
  for (const { bridge, profile, ramp, width } of ways) {
    if (!bridge) continue;
    const distances = [0];

    for (let i = 1; i < profile.length; i++) {
      const [x, z] = profile[i - 1].p,
        [X, Z] = profile[i].p;

      distances.push(distances[i - 1] + Math.hypot(X - x, Z - z));
    }

    for (let i = 1; i < profile.length; i++) {
      const [x, z] = profile[i - 1].p,
        [X, Z] = profile[i].p;

      for (const { t, sine, level, edge } of crossings(
        near,
        x,
        z,
        X,
        Z,
        ramp ? "ramp" : "bridge"
      )) {
        for (const a of profile) a.overpass = true;
        const at = distances[i - 1] + t * (distances[i] - distances[i - 1]);

        // Protect the full crossing, including both kerbs on a skew
        // span. Allow one extra sample for interpolation at each end.
        const reach =
          (edge.half + (Math.sqrt(Math.max(0, 1 - sine * sine)) * width) / 2) /
            sine +
          5;

        const floor =
          (level + edge.clearance + DECK_DEPTH - STREET_TOP + 0.4) /
          VERTICAL_SCALE;

        for (const [j, a] of profile.entries()) {
          if (Math.abs(distances[j] - at) > reach) continue;
          a.floor = Math.max(a.floor, floor);
          a.crossing = true;
        }
      }
    }
  }
}

// Keep supports clear of the full track and carriageway corridors,
// including on skews. Allow for the pier's outside corners.
export function obstructed(near, x, z, half) {
  return near(x, z).some((e) => {
    const u = x - e.x,
      v = z - e.z;

    const t = Math.max(
      0,
      Math.min(1, (u * e.dx + v * e.dz) / (e.dx ** 2 + e.dz ** 2))
    );

    return Math.hypot(u - e.dx * t, v - e.dz * t) < e.half + half + 1;
  });
}

// Index only lower roads close to a bridge. A pier can block a
// parallel road even if the two centrelines never intersect.
function pierCorridors(ways, packed) {
  const bridges = streetBridges(ways, packed);
  const { near, add } = grid();

  for (const { bridge, rows, sections } of ways) {
    if (bridge) continue;
    const count = packed ? rows.length / 9 : sections.length;

    for (let i = 1; i < count; i++) {
      const j = (i - 1) * 9;

      const x = packed ? rows[j] / 10 : sections[i - 1].x,
        z = packed ? rows[j + 1] / 10 : sections[i - 1].z;

      if (!bridges(x, z).length) continue;

      const X = packed ? rows[j + 9] / 10 : sections[i].x,
        Z = packed ? rows[j + 10] / 10 : sections[i].z;

      const half = packed
        ? Math.max(
            Math.hypot(rows[j + 2], rows[j + 3]),
            Math.hypot(rows[j + 11], rows[j + 12])
          ) / 10
        : Math.max(
            Math.hypot(sections[i - 1].dx, sections[i - 1].dz),
            Math.hypot(sections[i].dx, sections[i].dz)
          );

      add(x, z, 0, X, Z, 0, { half });
    }
  }

  return near;
}

// Intermediate supports for long spans without a council structure.
// Position them on surveyed stations and sink them below bare earth.
export function placePiers(ways, near) {
  const streets = pierCorridors(ways, false);

  for (const way of ways) {
    if (!way.bridge || way.profile.some((a) => a.council)) continue;
    supports(way, near, streets);
  }
}

function supports(way, near, streets) {
  const eligible = [];

  for (const sample of way.profile) {
    // At an elevated fork the next spans leave in different
    // directions. Support their shared end beyond the tracks.
    const fork = way.ramp && sample.links.length > 2;

    const [x, z] = sample.p;
    const row = way.sections.find((a) => a.x === x && a.z === z);

    if (
      row.levels[1] - sample.ground < 3 ||
      obstructed(near, x, z, way.width * 0.35 + 0.2) ||
      obstructed(streets, x, z, way.width * 0.35 + 0.2)
    )
      continue;

    if (fork) row.pier = Math.round((sample.ground - 2) * 100);
    else eligible.push({ row, ground: sample.ground });
  }

  const length = way.lengthDm / 10;
  const spans = Math.ceil(length / 34);

  for (let i = 1; i < spans; i++) {
    const at = (length * i) / spans;

    const best = eligible
      .filter((a) => Math.abs(a.row.s - at) <= 6)
      .sort((a, b) => Math.abs(a.row.s - at) - Math.abs(b.row.s - at))[0];

    if (best) best.row.pier = Math.round((best.ground - 2) * 100);
  }
}

// Check the packed strip after smoothing, rounding and tiling. Test
// both fascia bottoms as well as the middle of the deck.
export function checkOverpasses(parts, near, issues, review = () => {}) {
  const streets = pierCorridors(parts, true);

  let rail = 0,
    highway = 0;

  for (const { bridge, ramp, rows: r, id, deck, piers = [] } of parts) {
    if (!bridge) continue;

    for (let k = 0; k < piers.length; k += 2) {
      const i = piers[k] * 9,
        x = r[i] / 10,
        z = r[i + 1] / 10;

      const half = Math.hypot(r[i + 2], r[i + 3]) * 0.07;

      if (obstructed(near, x, z, half) || obstructed(streets, x, z, half))
        issues.push({
          kind: "pier obstruction",
          id,
          x,
          z,
          y: r[i + 5] / 100,
          at: r[i + 7] / 10,
          value: 1,
          warning: false,
        });
    }

    for (let i = 9; i < r.length; i += 9) {
      for (const side of [-1, 0, 1]) {
        const x = (r[i - 9] + side * r[i - 7]) / 10,
          z = (r[i - 8] + side * r[i - 6]) / 10;

        const X = (r[i] + side * r[i + 2]) / 10,
          Z = (r[i + 1] + side * r[i + 3]) / 10;

        for (const { t, level, edge } of crossings(
          near,
          x,
          z,
          X,
          Z,
          ramp ? "ramp" : "bridge"
        )) {
          const mix = (k) => r[i - 9 + k] * (1 - t) + r[i + k] * t;
          const y = mix(5 + side) / 100;

          const clearance =
            y * VERTICAL_SCALE + STREET_TOP - DECK_DEPTH - level;

          if (!side) {
            if (edge.kind === "rail") rail++;
            else highway++;
            review({
              kind: edge.kind + " bridge clearance",
              id,
              x: x + t * (X - x),
              z: z + t * (Z - z),
              y,
              at: mix(7) / 10,
              value: clearance,
            });
          }

          if (!deck || clearance < edge.clearance)
            issues.push({
              kind: edge.kind + " bridge clearance",
              id,
              x: x + t * (X - x),
              z: z + t * (Z - z),
              y,
              at: mix(7) / 10,
              value: edge.clearance - clearance,
              warning: false,
            });
        }
      }
    }
  }

  return { railCrossings: rail, rampHighwayCrossings: highway };
}

// Match shared highway vertices at the precision of the two files.
// Only the endpoints of a local way can be handovers to this network.
function handover(near, x, z) {
  return near(x, z).find(
    (e) =>
      e.kind === "highway" &&
      !e.bridge &&
      Math.hypot(e.mapped[0] - x, e.mapped[1] - z) < 0.16
  );
}

// Build the upper layer twice, from unrounded survey rows at bake time
// and independently from decoded strips when checking the shipped mesh.
function streetBridges(ways, packed) {
  const { add, near } = grid();

  for (const way of ways) {
    if (!way.bridge) continue;
    const rows = way.rows;
    const nodes = new Map();

    if (packed)
      for (const met of [way.joins, way.forks])
        for (let j = 0; j < met?.length; j += 2) nodes.set(met[j], met[j + 1]);

    const sections = packed
      ? Array.from({ length: rows.length / 9 }, (_, j) => {
          const i = j * 9;

          return {
            node: nodes.get(j),
            x: rows[i] / 10,
            z: rows[i + 1] / 10,
            levels: [0, rows[i + 5] / 100],
            dx: rows[i + 2] / 10,
            dz: rows[i + 3] / 10,
          };
        })
      : way.sections;

    const measured = way.profile?.some((a) => a.council);

    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i];

      add(
        a.x,
        a.z,
        a.levels[1] * VERTICAL_SCALE + STREET_TOP,
        b.x,
        b.z,
        b.levels[1] * VERTICAL_SCALE + STREET_TOP,
        {
          kind: "street",
          half: Math.hypot(a.dx, a.dz),
          above: true,
          way,
          a,
          b,
          measured,
        }
      );
    }
  }

  return near;
}

// A coincident rounded coordinate alone is insufficient evidence
// of a junction. A bridge and its approach share a graph vertex.
function connected(edge, a, b) {
  if (edge.kind !== "street") return false;

  return [a, b].some((n) => n && (n === edge.a.node || n === edge.b.node));
}

const underHeight = 4.5;
const bedUnderside = BALLAST_TOE - RAIL_TOP;

// Classify crossings from the other network as well as from the street.
// A railway bridge needs space underneath. At a level crossing the seal
// needs to meet the visible sleepers or railhead.
function underside(edge) {
  if (edge.kind === "rail") return bedUnderside;

  return edge.kind === "street" ? -DECK_DEPTH : -HIGHWAY_DECK;
}

export function constrainCrossings(ways, near) {
  const streets = streetBridges(ways, false);

  for (const { sections, bridge, width } of ways) {
    for (const row of [sections[0], sections.at(-1)]) {
      const high = handover(near, row.x, row.z);

      if (high) row.anchor = (high.y - STREET_TOP) / VERTICAL_SCALE;
    }

    if (bridge) continue;

    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i];

      for (const index of [near, streets])
        for (const { t, level, edge, sine, s } of crossings(
          index,
          a.x,
          a.z,
          b.x,
          b.z,
          "under"
        )) {
          if (connected(edge, a.node, b.node)) continue;

          if (edge.above) {
            const at = a.s + t * (b.s - a.s);
            const reach = (edge.half + width / 2) / sine + 4;

            const cap =
              (level + underside(edge) - underHeight - 0.5 - STREET_TOP) /
              VERTICAL_SCALE;

            // An unsurveyed bridge often follows bare earth between
            // its abutments. Lift it above the lower road. Keep surveyed
            // structures fixed and cut the street below them instead.
            // A height spike beneath a deck is often that deck appearing
            // in bare-earth data. Use the road on either side as evidence.
            const ground = a.levels[1] * (1 - t) + b.levels[1] * t;

            const hump =
              edge.kind === "street" &&
              [-1, 1].every((sign) =>
                sections.some((row) => {
                  const distance = sign * (row.s - at);

                  return (
                    distance > reach &&
                    distance < reach + 15 &&
                    row.levels[1] < ground - 2
                  );
                })
              );

            if (edge.kind === "street" && !edge.measured && !hump) {
              if (ground <= cap) continue;
              const centre = edge.a.s + s * (edge.b.s - edge.a.s);

              const floor =
                ground + (underHeight + DECK_DEPTH + 0.5) / VERTICAL_SCALE;

              for (const row of edge.way.sections) {
                if (Math.abs(row.s - centre) <= reach)
                  row.floor = Math.max(row.floor ?? -Infinity, floor);
              }

              continue;
            }

            for (const row of sections) {
              if (Math.abs(row.s - at) <= reach)
                row.cap = Math.min(row.cap ?? Infinity, cap);
            }
          } else {
            // Laid flush with the street as it was drawn (../trains/settle.ts):
            // the street would sink a little further with every build.
            if (edge.flush) continue;

            // Don't silently turn an ambiguous crossing into a level one.
            if (
              Math.abs(
                (a.levels[1] * (1 - t) + b.levels[1] * t) * VERTICAL_SCALE +
                  STREET_TOP -
                  level
              ) > 1
            )
              continue;
            const h = (level + edge.top - 0.02 - STREET_TOP) / VERTICAL_SCALE;

            for (const r of [a, b])
              r.anchor = Math.max(r.anchor ?? -Infinity, h);
          }
        }
    }
  }
}

export function checkConnections(parts, near, issues, review = () => {}) {
  const streets = streetBridges(parts, true);

  let streetUnderpasses = 0,
    highwayUnderpasses = 0;

  let underpasses = 0,
    levelCrossings = 0,
    highwayJoins = 0;

  const ends = new Map();

  for (const { id, rows: r } of parts)
    ends.set(id, Math.max(ends.get(id) ?? 0, r.at(-2)));

  for (const { id, rows: r, bridge, joins = [], forks = [] } of parts) {
    for (const i of [0, r.length - 9]) {
      if (r[i + 7] !== 0 && r[i + 7] !== ends.get(id)) continue;

      const x = r[i] / 10,
        z = r[i + 1] / 10,
        y = r[i + 5] / 100;

      const edge = handover(near, x, z);

      if (!edge) continue;
      highwayJoins++;
      const gap = Math.abs(y * VERTICAL_SCALE + STREET_TOP - edge.y);

      if (gap > 0.1)
        issues.push({
          id,
          x,
          z,
          y,
          at: r[i + 7] / 10,
          kind: "highway join",
          value: gap,
          warning: false,
        });
    }

    if (bridge) continue;
    const nodes = new Map();

    for (const met of [joins, forks])
      for (let j = 0; j < met.length; j += 2) nodes.set(met[j], met[j + 1]);

    for (let i = 9; i < r.length; i += 9) {
      const x = r[i - 9] / 10,
        z = r[i - 8] / 10,
        X = r[i] / 10,
        Z = r[i + 1] / 10;

      for (const index of [near, streets])
        for (const { t, level, edge } of crossings(
          index,
          x,
          z,
          X,
          Z,
          "under"
        )) {
          if (connected(edge, nodes.get(i / 9 - 1), nodes.get(i / 9))) continue;
          const mix = (k) => r[i - 9 + k] * (1 - t) + r[i + k] * t;
          const y = mix(5) / 100;
          const seal = y * VERTICAL_SCALE + STREET_TOP;

          const at = {
            id,
            x: x + t * (X - x),
            z: z + t * (Z - z),
            y,
            at: mix(7) / 10,
            warning: false,
          };

          if (edge.above) {
            if (edge.kind === "rail") underpasses++;
            else if (edge.kind === "street") streetUnderpasses++;
            else highwayUnderpasses++;

            // Include the uphill kerb at this station on banked roads.
            const roadTop =
              (Math.max(mix(4), mix(5), mix(6)) / 100) * VERTICAL_SCALE +
              STREET_TOP;

            const gap = level + underside(edge) - roadTop;

            const hit = {
              ...at,
              kind: edge.kind + " underpass clearance",
              upper: edge.way?.id,
            };

            review({ ...hit, value: gap });

            if (gap < underHeight)
              issues.push({ ...hit, value: underHeight - gap });
          } else {
            levelCrossings++;
            const gap = Math.abs(seal - level - edge.top);

            // Rails in a street are laid on it as it's drawn, which can be the
            // council's survey of it and not this. ../trains/settle.ts --check
            // looks at those.
            if (gap > 0.12 && !edge.flush)
              issues.push({ ...at, kind: "level crossing step", value: gap });
          }
        }
    }
  }

  return {
    underpasses,
    streetUnderpasses,
    highwayUnderpasses,
    levelCrossings,
    highwayJoins,
  };
}
