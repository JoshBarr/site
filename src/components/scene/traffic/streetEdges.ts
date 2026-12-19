// One copy of the selected detail level. The packed page is kept to
// rebuild it without another fetch when the camera crosses the LOD cut.
export function expandEdges(
  buffer: ArrayBuffer,
  x: number,
  z: number,
  close = true
) {
  const [n, count, shared, total] = new Uint32Array(buffer, 0, 4);
  const offset = 16 + n * 28 + count * 4;

  if (shared > total || offset + total * 26 !== buffer.byteLength)
    throw Error("Invalid Wellington edge page");
  const rows = new Int16Array(buffer, 16, n * 14);
  const pairs = new Uint16Array(buffer, 16 + n * 28, count * 2);
  const detail = new Int16Array(buffer, offset);
  const bands = close ? 7 : 3;
  const extras = close ? total : shared;
  const quads = count * bands + extras;
  const position = new Float32Array(12 * quads);
  const finish = new Float32Array(12 * quads);

  const indices = new (4 * quads > 65535 ? Uint32Array : Uint16Array)(
    6 * quads
  );

  for (let i = 0; i < count; i++) {
    const a = pairs[2 * i] * 14,
      b = pairs[2 * i + 1] * 14;

    if (a >= rows.length || b >= rows.length) throw Error("Invalid kerb index");

    const length = close
      ? Math.hypot(rows[a] - rows[b], rows[a + 1] - rows[b + 1]) / 100
      : 0;

    const flags = rows[a + 13] | rows[b + 13];

    const path = flags & 1,
      apron = flags & 2;

    const grass = apron ? 0.147 : 0.111;
    const paving = path || apron ? 0.172 : 0.117;

    for (let j = 0; j < 2; j++) {
      const p = j ? b : a;

      const u = x * 256 + rows[p] / 100,
        v = z * 256 + rows[p + 1] / 100;

      const y = (rows[p + 2] & 65535) / 100;

      const dx = rows[p + 3] / 10000,
        dz = -rows[p + 4] / 10000;

      const rise = rows[p + 5] / 1000;

      const start = rows[p + 6] / 100,
        end = rows[p + 7] / 100,
        reach = rows[p + 8] / 100;

      const inner = rows[p + 9] / 100,
        foot = rows[p + 10] / 100,
        toe = rows[p + 11] / 100,
        wall = rows[p + 12] / 100;

      let at = (i * bands * 4 + j * 2) * 3;

      function band(
        d0: number,
        y0: number,
        t0: number,
        d1: number,
        y1: number,
        t1: number,
        joint = 0
      ) {
        const spacing = joint === 2 ? 1.6 : 1;
        const s = j * Math.max(1, Math.round(length / spacing)) * spacing;
        position[at] = u + dx * d0;
        position[at + 1] = y + y0;
        position[at + 2] = v + dz * d0;
        position[at + 3] = u + dx * d1;
        position[at + 4] = y + y1;
        position[at + 5] = v + dz * d1;
        finish[at] = t0;
        finish[at + 1] = s;
        finish[at + 2] = joint;
        finish[at + 3] = t1;
        finish[at + 4] = s;
        finish[at + 5] = joint;
        at += 12;
      }

      if (!close) {
        band(0, 0, 0.148, end, foot, path ? 0.149 : 0.113);
        band(end, foot, 0.107, reach, toe, 0.101);
        band(reach, toe, 0.095, reach, wall, 0.058);
        continue;
      }

      const lip = Math.min(0.2, start);
      band(-0.27, 0.012, 0.088, 0, 0.012, 0.033);
      band(0, -0.012, 0.062, 0.018, rise, 0.156);
      band(0.018, rise, 0.236, lip, rise, 0.183, 1);
      band(lip, rise, grass, start, inner, grass);
      band(start, inner, paving, end, foot, paving, path ? 2 : 0);
      band(end, foot, apron ? 0.145 : 0.108, reach, toe, 0.097);
      band(reach, toe, 0.095, reach, wall, 0.058);
    }
  }

  for (let i = 0; i < extras; i++) {
    const tone = detail[i * 13 + 12] / 1000;

    for (let j = 0; j < 12; j += 3) {
      const k = i * 13 + j;
      const at = (count * bands + i) * 12 + j;
      position[at] = x * 256 + detail[k] / 100;
      position[at + 1] = (detail[k + 2] & 65535) / 100;
      position[at + 2] = z * 256 + detail[k + 1] / 100;
      finish[at] = tone;
    }
  }

  const normal = new Float32Array(position.length);

  // Every quad owns four vertices. Only the diagonal shares normals.
  // Match computeVertexNormals' area weights and float32 accumulation,
  // without importing the renderer or allocating objects in the worker.
  for (let i = 0; i < quads; i++) {
    const k = i * 4;
    const at = i * 6;
    indices[at] = k;
    indices[at + 1] = indices[at + 4] = k + 1;
    indices[at + 2] = indices[at + 3] = k + 2;
    indices[at + 5] = k + 3;

    const a = k * 3;
    const b = a + 3;
    const c = a + 6;
    const d = a + 9;
    // Triangles ABC and CBD, sharing the edge BC.
    const x = position[c] - position[b];
    const y = position[c + 1] - position[b + 1];
    const z = position[c + 2] - position[b + 2];
    const ax = position[a] - position[b];
    const ay = position[a + 1] - position[b + 1];
    const az = position[a + 2] - position[b + 2];
    const dx = position[d] - position[b];
    const dy = position[d + 1] - position[b + 1];
    const dz = position[d + 2] - position[b + 2];
    normal[a] = y * az - z * ay;
    normal[a + 1] = z * ax - x * az;
    normal[a + 2] = x * ay - y * ax;
    const nx = dy * z - dz * y;
    const ny = dz * x - dx * z;
    const nz = dx * y - dy * x;
    normal[d] = nx;
    normal[d + 1] = ny;
    normal[d + 2] = nz;
    normal[b] = normal[c] = normal[a] + nx;
    normal[b + 1] = normal[c + 1] = normal[a + 1] + ny;
    normal[b + 2] = normal[c + 2] = normal[a + 2] + nz;
  }

  for (let i = 0; i < normal.length; i += 3) {
    const x = normal[i],
      y = normal[i + 1],
      z = normal[i + 2];

    const scale = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    normal[i] *= scale;
    normal[i + 1] *= scale;
    normal[i + 2] *= scale;
  }

  return { position, finish, indices, normal };
}

export type EdgeData = ReturnType<typeof expandEdges>;

export type EdgeRequest = Parameters<typeof expandEdges>;

export type EdgeReply = EdgeData | { error: string };
