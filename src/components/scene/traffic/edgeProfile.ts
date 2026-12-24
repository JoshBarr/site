import {
  type Node,
  Box3,
  BufferAttribute,
  BufferGeometry,
  InstancedBufferGeometry,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Sphere,
} from "three/webgpu";
import {
  attribute,
  max,
  min,
  mix,
  positionGeometry,
  round,
  select,
  varying,
  vec2,
  vec3,
} from "three/tsl";

// One template per LOD, shared by every segment of a page. The first
// coordinate chooses the end of the segment, the second the profile point,
// the third the joint type. Each point carries its three possible finishes.
function template() {
  const points: number[] = [],
    tones: number[] = [],
    indices: number[] = [];

  type Tone = [plain: number, path: number, apron: number];

  const solid = (value: number): Tone => [value, value, value];

  function band(a: number, b: number, from: Tone, to: Tone, joint = 0) {
    const i = points.length / 3;

    for (const end of [0, 1]) {
      points.push(end, a, joint, end, b, joint);

      tones.push(...from, ...to);
    }

    indices.push(i, i + 1, i + 2, i + 2, i + 1, i + 3);
  }

  const grass: Tone = [0.111, 0.111, 0.147],
    paving: Tone = [0.117, 0.172, 0.172];

  band(0, 1, solid(0.088), solid(0.033));
  band(2, 3, solid(0.062), solid(0.156));
  band(3, 4, solid(0.236), solid(0.183), 1);
  band(4, 5, grass, grass);
  band(5, 6, paving, paving, 2);
  band(6, 7, [0.108, 0.108, 0.145], solid(0.097));
  band(7, 8, solid(0.095), solid(0.058));
  const near = indices.length;
  band(9, 6, solid(0.148), [0.113, 0.149, 0.113], 3);
  band(6, 7, solid(0.107), solid(0.101));
  band(7, 8, solid(0.095), solid(0.058));

  return {
    points: new Float32Array(points),
    tones: new Float32Array(tones),
    indices: new Uint16Array(indices),
    near,
  };
}

const strip = template();

/** Expand the two surveyed cross sections into the selected ribbons in
 * the vertex shader. The profile spans the gutter, kerb, path and wall. */
export function edgeShader() {
  const along = positionGeometry.x,
    id = positionGeometry.y;

  const end = (name: string) =>
    mix(
      attribute<"vec4">(name + "A", "vec4"),
      attribute<"vec4">(name + "B", "vec4"),
      along
    );

  const origin = end("edgeOrigin");
  const direction = end("edgeDirection");
  const heights = end("edgeHeights");
  const info = attribute<"vec4">("edgeInfo", "vec4");
  const reach = mix(info.x, info.y, along);
  const start = direction.z;
  const rise = origin.w;

  const offsets = [
    vec2(-0.27, 0.012),
    vec2(0, 0.012),
    vec2(0, -0.012),
    vec2(0.018, rise),
    vec2(min(0.2, start), rise),
    vec2(start, heights.x),
    vec2(direction.w, heights.y),
    vec2(reach, heights.z),
    vec2(reach, heights.w),
    vec2(0, 0),
  ];

  let offset: Node<"vec2"> = offsets[9];

  for (let i = 8; i >= 0; i--) offset = select(id.equal(i), offsets[i], offset);
  const horizontal = origin.xz.add(direction.xy.mul(offset.x));
  const position = vec3(horizontal.x, origin.y.add(offset.y), horizontal.y);
  const tones = attribute<"vec3">("edgeTones", "vec3");
  const path = info.z.equal(1).or(info.z.equal(3));
  const apron = info.z.greaterThanEqual(2);

  const tone = select(
    apron.and(positionGeometry.z.notEqual(3)),
    tones.z,
    select(path, tones.y, tones.x)
  );

  const joint = select(
    positionGeometry.z.equal(2),
    select(path, 2, 0),
    select(positionGeometry.z.equal(1), 1, 0)
  );

  const spacing = select(joint.equal(2), 1.6, 1);
  const s = along.mul(max(1, round(info.w.div(spacing)))).mul(spacing);

  return { position, finish: varying(vec3(tone, s, joint)) };
}

function bounds(geometry: BufferGeometry, box: Box3) {
  geometry.boundingBox = box.clone();
  geometry.boundingSphere = box.getBoundingSphere(new Sphere());
}

/** Decode the compact profile once. The near/far switch changes only the
 * index range. Shared paint precedes close-only furniture in the source. */
export function edgePage(buffer: ArrayBuffer, x: number, z: number, box: Box3) {
  const [n, count, shared, total] = new Uint32Array(buffer, 0, 4);
  const offset = 16 + n * 28 + count * 4;

  if (shared > total || offset + total * 26 !== buffer.byteLength)
    throw Error("Invalid surveyed edge page");
  const rows = new Int16Array(buffer, 16, n * 14);
  const pairs = new Uint16Array(buffer, 16 + n * 28, count * 2);
  const segments = new Float32Array(count * 28);

  for (let i = 0; i < count; i++) {
    const a = pairs[2 * i] * 14,
      b = pairs[2 * i + 1] * 14;

    if (a >= rows.length || b >= rows.length) throw Error("Invalid kerb index");
    const base = i * 28;

    for (let j = 0; j < 2; j++) {
      const p = j ? b : a,
        at = base + j * 12;

      segments[at] = x * 256 + rows[p] / 100;
      segments[at + 1] = (rows[p + 2] & 65535) / 100;
      segments[at + 2] = z * 256 + rows[p + 1] / 100;
      segments[at + 3] = rows[p + 5] / 1000;
      segments[at + 4] = rows[p + 3] / 10000;
      segments[at + 5] = -rows[p + 4] / 10000;
      segments[at + 6] = rows[p + 6] / 100;
      segments[at + 7] = rows[p + 7] / 100;

      for (let k = 0; k < 4; k++) segments[at + 8 + k] = rows[p + 9 + k] / 100;
      segments[base + 24 + j] = rows[p + 8] / 100;
    }

    segments[base + 26] = (rows[a + 13] | rows[b + 13]) & 3;
    segments[base + 27] =
      Math.hypot(rows[a] - rows[b], rows[a + 1] - rows[b + 1]) / 100;
  }

  const profile = new InstancedBufferGeometry();
  profile.instanceCount = count;
  profile.setAttribute("position", new BufferAttribute(strip.points, 3));
  profile.setAttribute("edgeTones", new BufferAttribute(strip.tones, 3));
  profile.setIndex(new BufferAttribute(strip.indices, 1));
  const instances = new InstancedInterleavedBuffer(segments, 28);
  [
    "edgeOriginA",
    "edgeDirectionA",
    "edgeHeightsA",
    "edgeOriginB",
    "edgeDirectionB",
    "edgeHeightsB",
    "edgeInfo",
  ].forEach((name, i) =>
    profile.setAttribute(
      name,
      new InterleavedBufferAttribute(instances, 4, i * 4)
    )
  );
  bounds(profile, box);

  const paint = total
    ? paintGeometry(new Int16Array(buffer, offset), total, x, z)
    : null;

  if (paint) bounds(paint, box);

  return {
    profile,
    paint,
    detail(close: boolean) {
      profile.setDrawRange(
        close ? 0 : strip.near,
        close ? strip.near : strip.indices.length - strip.near
      );
      paint?.setDrawRange(0, (close ? total : shared) * 6);
    },
  };
}

function paintGeometry(
  detail: Int16Array,
  total: number,
  x: number,
  z: number
) {
  const paint = new BufferGeometry();

  const points = new Float32Array(total * 12),
    finish = new Float32Array(total * 12);

  const indices =
    total * 4 > 65535 ? new Uint32Array(6 * total) : new Uint16Array(6 * total);

  for (let i = 0; i < total; i++) {
    const first = i * 4;
    indices.set(
      [first, first + 1, first + 2, first + 2, first + 1, first + 3],
      6 * i
    );

    for (let j = 0; j < 12; j += 3) {
      const k = i * 13 + j,
        at = i * 12 + j;

      points[at] = x * 256 + detail[k] / 100;
      points[at + 1] = (detail[k + 2] & 65535) / 100;
      points[at + 2] = z * 256 + detail[k + 1] / 100;
      finish[at] = detail[i * 13 + 12] / 1000;
    }
  }

  paint.setAttribute("position", new BufferAttribute(points, 3));
  paint.setAttribute("finish", new BufferAttribute(finish, 3));
  paint.setIndex(new BufferAttribute(indices, 1));

  return paint;
}
