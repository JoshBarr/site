import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createJiti } from "jiti";
import { auditRoof } from "./roof_projection.mjs";
import { recoveryFor } from "./roof_recovery.mjs";
import { VERTICAL_SCALE } from "../../src/components/scene/terrain/scale.ts";

const { decodeTile } = createJiti(import.meta.url)(
  "../../src/components/scene/buildings/decode.ts"
);

function meshes(data) {
  const groups = new Map();
  const { extra, index } = data;

  for (let i = 0; i < index.length; i += 3) {
    const seed = extra[4 * index[i] + 1] & 1023;

    if (!groups.has(seed)) groups.set(seed, []);
    groups.get(seed).push(index[i], index[i + 1], index[i + 2]);
  }

  return groups;
}

function localMeshes(b, origin, position, triangles) {
  const [east, north] = b.centre;
  const base = b.ground - b.shift;
  const ground = b.ground * VERTICAL_SCALE;
  const p = b.positions;
  const raw = new Float64Array(p.length);

  let left = Infinity,
    right = -Infinity,
    low = Infinity,
    high = -Infinity;

  for (let i = 0; i < p.length; i += 3) {
    raw[i] = p[i] - east;
    raw[i + 1] = p[i + 1] - north;
    raw[i + 2] = p[i + 2] - base;
    left = Math.min(left, raw[i]);
    right = Math.max(right, raw[i]);
    low = Math.min(low, raw[i + 1]);
    high = Math.max(high, raw[i + 1]);
  }

  const ids = new Map(),
    points = [],
    index = [];

  // A shading seed may recur in a tile. Limit it to this model's bounds.
  for (let i = 0; i < triangles.length; i += 3) {
    const a = triangles[i] * 3;

    const x = position[a] + origin[0] - east,
      y = origin[1] - position[a + 2] - north;

    if (x < left - 1 || x > right + 1 || y < low - 1 || y > high + 1) continue;

    for (let j = i; j < i + 3; j++) {
      const v = triangles[j];

      if (!ids.has(v)) {
        ids.set(v, points.length / 3);
        points.push(
          position[3 * v] + origin[0] - east,
          origin[1] - position[3 * v + 2] - north,
          position[3 * v + 1] - ground
        );
      }

      index.push(ids.get(v));
    }
  }

  if (!index.length) return;

  return [
    { positions: raw, index: b.source },
    { positions: points, index },
  ];
}

export async function auditRoofs(
  buildings,
  seedOf,
  root,
  out,
  only = undefined
) {
  const { levels, rootSize, encoding, origin } = JSON.parse(
    await readFile(root + "/manifest.json", "utf8")
  );

  const size = rootSize / 128;
  const groups = new Map();

  for (const b of buildings) {
    if (!b.source || b.deckAt) continue;
    const x = Math.floor((b.centre[0] - origin[0] + rootSize / 2) / size);
    const y = Math.floor((origin[1] - b.centre[1] + rootSize / 2) / size);
    const key = x + "/" + y;

    if (only && key !== only) continue;

    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(b);
  }

  const findings = [];
  const regressions = [];
  let recovered = 0;

  let checked = 0,
    missing = 0;

  for (const [x, y, minX, minZ, maxX, maxZ] of levels.find((l) => l.level === 7)
    .tiles) {
    const key = x + "/" + y;

    if (!groups.has(key)) continue;
    const file = await readFile(root + "/7/" + key + ".bin");

    const { data } = await decodeTile(new Uint8Array(file).buffer, {
      minX,
      minZ,
      maxX,
      maxZ,
      encoding,
    });

    if (!data) {
      missing += groups.get(key).length;
      continue;
    }

    const bySeed = meshes(data);

    for (const b of groups.get(key)) {
      const pair = localMeshes(
        b,
        origin,
        data.position,
        bySeed.get(seedOf(b) & 1023) ?? []
      );

      if (!pair) {
        missing++;
        continue;
      }

      checked++;
      const hits = auditRoof(...pair);

      const reviewed = recoveryFor(b);

      if (reviewed) recovered++;

      if (!hits.length) continue;
      const views = new Set(hits.map((h) => h.eye)).size;

      if (reviewed && +hits[0].area.toFixed(2) >= 2 && views >= 3)
        regressions.push({ tile: key, id: b.id });

      for (const { eye, target, area, kind } of hits) {
        const aim = [
          b.centre[0] + target[0],
          b.centre[1] + target[1],
          b.ground * VERTICAL_SCALE + target[2],
        ];

        const cam = [
          ...aim.map(
            (v, i) => v + eye[i] * 14 + (i === 1 && kind === "void" ? 1 : 0)
          ),
          ...aim,
        ]
          .map((v) => v.toFixed(2))
          .join(",");

        findings.push({
          id: b.id,
          tile: key,
          kind,
          area: +area.toFixed(2),
          views,
          cam,
        });
      }
    }
  }

  findings.sort((a, b) => b.area - a.area);

  if (!checked) throw Error("No WCC models matched the selected L7 tiles");
  const flagged = new Set(findings.map((f) => f.tile + "/" + f.id)).size;

  const report = {
    checked,
    missing,
    flagged,
    recovered,
    regressions,
    findings,
  };

  await mkdir(out, { recursive: true });
  await writeFile(out + "/report.json", JSON.stringify(report, null, 2));
  console.log({ checked, missing, flagged, patches: findings.length });
  console.log({ recovered, regressions });
  const { writeReview } = await import("./roof_review.mjs");
  await writeReview(out, report);
}
