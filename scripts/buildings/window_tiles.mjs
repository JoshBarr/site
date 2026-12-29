// Optional street-level pages. Each wall names four vertices in the matching
// BLD3 mesh. Keeping the corners lets us exchange only that pair of triangles
// and reconstruct exact joins even after tile quantisation.
import { MeshoptEncoder } from "meshoptimizer";
import { layoutBuilding } from "./window_layout.mjs";
import { wallPairs, nearestStreet } from "./window_study.mjs";

export function windowRows(mesh, b, seed, first, deltas, streets, size) {
  const walls = wallPairs(mesh);

  if (!walls.length) return [];
  const grade = ([x, y]) => b.ground + deltas.get(x + "," + y) - b.shift;

  for (const w of walls) {
    w.grade = [grade(w.a), grade(w.b)];
    w.shopfront =
      b.awnings?.street &&
      mesh.shopfronts?.has(w.corners.join()) &&
      Math.hypot(w.a[0] - w.b[0], w.a[1] - w.b[1]) > 2;
  }

  const { planes, hidden } = layoutBuilding({
    walls,
    seed: seed & 1023,
    character: b.character ?? 0,
    top: b.top,
    street: nearestStreet(b.centre, streets, size),
    ground: b.ground - b.shift,
  });

  const records = [];

  for (const { boxes, wall, details } of planes) {
    const { a, b: end, bottom, corners } = walls[wall];
    const length = Math.hypot(end[0] - a[0], end[1] - a[1]);

    if (boxes.length > 192 || boxes.some((box) => box[4] - bottom > 81.9))
      continue;
    const panes = [];

    for (const [i, [kind, l, r, s, h]] of boxes.entries()) {
      const { panes: lights, rail } = details[i];
      const style = kind === "door" ? 0 : lights;
      const bar = rail === 0 ? 0 : rail === 0.5 ? 1 : rail === 0.74 ? 2 : 3;
      panes.push(
        Math.round((65535 * l) / length),
        Math.round((65535 * r) / length),
        Math.round(100 * (s - bottom)) | (style << 13),
        Math.round(100 * (h - bottom)) | (bar << 13)
      );
    }

    records.push({ corners: corners.map((v) => v + first), panes });
  }

  // Covering walls replace the lower duplicate as well. Its own extrusion
  // would otherwise fill the recess behind the new pane.
  for (const i of hidden)
    records.push({
      corners: walls[i].corners.map((v) => v + first),
      panes: [],
    });

  return records;
}

function encode(words, stride) {
  const bytes = new Uint8Array(Uint16Array.from(words).buffer);

  return Buffer.from(
    MeshoptEncoder.encodeVertexBuffer(bytes, bytes.length / stride, stride)
  );
}

export function encodeWindows(records, remap, hash) {
  const faces = [],
    boxes = [];

  // Last, whether it's a panel in front of the wall it's on.
  for (const { corners, panes, panel } of records) {
    const ids = corners.map((v) => remap[v]);

    if (ids.some((i) => i > 65535)) continue;
    faces.push(...ids, panes.length / 4, Number(panel ?? false));

    for (const v of panes) boxes.push(v);
  }

  if (!boxes.length) return;

  const walls = encode(faces, 12),
    openings = encode(boxes, 8);

  return Buffer.concat([
    Buffer.from(
      new Uint32Array([
        0x314e4957,
        hash,
        faces.length / 6,
        boxes.length / 4,
        walls.length,
      ]).buffer
    ),
    walls,
    openings,
  ]);
}
