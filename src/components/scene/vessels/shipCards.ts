import {
  DataArrayTexture,
  Group,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  type Node,
  Quaternion,
  InstancedMesh,
  LinearFilter,
  Matrix4,
  MeshStandardNodeMaterial,
  PlaneGeometry,
  Vector3,
} from "three/webgpu";
import {
  cameraFar,
  cameraNear,
  cross,
  attribute,
  dot,
  float,
  instancedBufferAttribute,
  positionGeometry,
  vec4,
  max,
  modelScale,
  normalViewGeometry,
  normalize,
  positionView,
  texture,
  transformNormalToView,
  uniform,
  varying,
  vec2,
  vec3,
  viewZToPerspectiveDepth,
} from "three/tsl";
import { shipAtlas } from "../assets/atlas";
import { precompileHidden } from "../pipelines";
import { send } from "../upload";
import type { Lights, Point, ShipSpec } from "./models";
import { designForCard } from "./shipDesigns";
import {
  FRAME_SIZES,
  type FrameSize,
  frameSize,
  layerBytes,
  loadPack,
  views,
  ViewBlend,
} from "./shipBake";

// A rotation from the current card into one baked camera's frame.
// Negating the vector part gives the inverse for its normals.
function rotate(v: Node<"vec3">, axis: Node<"vec3">, w: Node<"float">) {
  return v.add(cross(axis, cross(axis, v).add(v.mul(w))).mul(2));
}

function cardMaterial(
  map: DataArrayTexture,
  size: FrameSize,
  rotations: InterleavedBufferAttribute[]
) {
  const material = new MeshStandardNodeMaterial({
    roughness: 0.6,
    alphaTest: 0.34,
  });

  const atlas = texture(map);
  const lit = uniform(0);
  const info = attribute<"vec4">("frameInfo", "vec4");
  const weights = attribute<"vec4">("frameWeights", "vec4");
  const data = varying(info.xy);

  // Project the card onto a plane through the hull's long axis before
  // reading each view. This keeps bow and stern aligned on oblique views.
  const point = vec3(positionGeometry.xy, dot(positionGeometry.xy, info.zw));
  const inset = 0.5 / size;

  let normal: Node<"vec3"> = vec3(0),
    details: Node<"vec4"> = vec4(0),
    grey: Node<"float"> = float(0);

  for (const [i, key] of (["x", "y", "z", "w"] as const).entries()) {
    const rotation = instancedBufferAttribute<"vec4">(rotations[i], "vec4");
    const q = varying(rotation);
    const projected = rotate(point, rotation.xyz, rotation.w);
    const frame = varying(vec4(projected, weights[key]));
    const coords = frame.xy.add(0.5).clamp(inset, 1 - inset);
    const at = vec2(coords.x, coords.y.add(2 * i).mul(0.125));
    const surface = atlas.sample(at).depth(data.x).mul(frame.w);

    const detail = atlas
      .sample(at.add(vec2(0, 0.125)))
      .depth(data.x)
      .mul(frame.w);

    // Baked data are premultiplied by coverage, including the normal
    // bias. Unpremultiply once, after mixing, to avoid dark fringes.
    const n = surface.gba.mul(2).sub(detail.b);
    normal = normal.add(rotate(n, q.xyz.negate(), q.w));
    grey = grey.add(surface.r);

    // Change the baked depth into today's camera frame for sea clipping.
    const depth = rotate(
      vec3(frame.xy.mul(detail.b), detail.r.sub(detail.b.mul(0.5))),
      q.xyz.negate(),
      q.w
    ).z;

    details = details.add(vec4(depth, detail.gba));
  }

  const coverage = max(details.b, 0.001);

  const right = varying(
    normalize(transformNormalToView(attribute<"vec3">("cardRight", "vec3")))
  );

  const toward = normalViewGeometry;
  const up = cross(toward, right);
  material.normalNode = normalize(
    right.mul(normal.x).add(up.mul(normal.y)).add(toward.mul(normal.z))
  );
  material.colorNode = vec3(grey.div(coverage));
  material.opacityNode = details.b;
  material.emissiveNode = vec3(details.g.div(coverage).mul(lit));
  // Test the hull's surface against the sea, not the centre of the card.
  const scale = modelScale.x;

  const offset = details.r.div(coverage).mul(data.y).mul(scale).mul(toward.z);

  material.depthNode = viewZToPerspectiveDepth(
    positionView.z.add(offset),
    cameraNear,
    cameraFar
  );

  return { material, lit, atlas };
}

// Stack four views per contact so even a full fleet fits within the
// 256-layer limit. Allocate layers only as each resolution is needed.
function createBatch(size: FrameSize, capacity: number) {
  const frameBytes = layerBytes(size);
  const stride = frameBytes * 4;

  function allocate(bytes: Uint8Array) {
    const map = bytes.length
      ? new DataArrayTexture(bytes, size, 8 * size, bytes.length / stride)
      : new DataArrayTexture(new Uint8Array(4), 1, 1, 1);

    map.minFilter = map.magFilter = LinearFilter;

    return map;
  }

  // Warm the shader with a one-texel frame. The first contact allocates
  // the real atlas, up to 2 MiB even with a single layer.
  let bytes = new Uint8Array(0);
  let map = allocate(bytes);
  // Pack all the per-contact inputs into one vertex buffer.
  const geometry = new PlaneGeometry();

  const inputs = new InstancedInterleavedBuffer(
    new Float32Array(capacity * 28),
    28
  );

  const field = (name: string, offset: number, width = 4) => {
    const attr = new InterleavedBufferAttribute(inputs, width, offset);
    geometry.setAttribute(name, attr);

    return attr;
  };

  const axis = field("cardRight", 0, 3);
  const info = field("frameInfo", 4);
  const weights = field("frameWeights", 8);

  // Bind the rotations directly. Three counts named attributes as separate
  // buffers even when interleaved. Over its eight-buffer limit it builds
  // an object-specific shader and can't reuse the precompiled one.
  const rotations = Array.from(
    { length: 4 },
    (_, i) => new InterleavedBufferAttribute(inputs, 4, 12 + i * 4)
  );

  const { material, lit, atlas } = cardMaterial(map, size, rotations);
  const mesh = new InstancedMesh(geometry, material, capacity);
  mesh.frustumCulled = false;
  mesh.count = 0;
  mesh.visible = false;
  const free: number[] = [];
  let next = 0;

  function store(images: (Uint8Array | null)[], layer = free.pop() ?? next++) {
    const layers = bytes.length / stride;

    if (layer >= layers) {
      const previous = map;

      const grown = new Uint8Array(
        stride * Math.min(capacity, Math.max(1, layers * 2))
      );

      grown.set(bytes);
      bytes = grown;
      map = allocate(bytes);
      atlas.value = map;
      previous.dispose();

      // The replacement needs all retained layers, even if another frame
      // upload arrives before the next render.
      for (let i = 0; i < layer; i++) map.addLayerUpdate(i);
    }

    images.forEach((image, i) => {
      if (image) bytes.set(image, layer * stride + i * frameBytes);
    });
    map.addLayerUpdate(layer);
    map.needsUpdate = true;

    return layer;
  }

  function dispose() {
    mesh.geometry.dispose();
    mesh.dispose();
    material.dispose();
    map.dispose();
  }

  return {
    mesh,
    lit,
    axis,
    info,
    weights,
    rotations,
    inputs,
    store,
    dispose,
    release: (layer: number) => free.push(layer),
  };
}

interface Slot {
  spec: ShipSpec;
  design: ReturnType<typeof designForCard>;
  scale: Vector3;
  pending: boolean;
  failed?: boolean;
  view?: {
    size: FrameSize;
    indices: number[];
    centre: Point;
    span: number;
    lights: Lights;
    batch: ReturnType<typeof createBatch>;
    layer: number;
  };
}

// Keep a single GPU layer per contact. Contacts of the same design share
// the downloaded, compressed views until the fleet is disposed.
export function createShipCards(
  capacity: number,
  invalidate?: () => void,
  chooseFrame = frameSize
) {
  const group = new Group();
  const batches = new Map<FrameSize, ReturnType<typeof createBatch>>();
  const packs = new Map<string, ReturnType<typeof loadPack>>();
  const slots = new Map<number, Slot>();

  for (const size of FRAME_SIZES) {
    const batch = createBatch(size, capacity);
    batches.set(size, batch);
    group.add(batch.mesh);
    precompileHidden(batch.mesh);
  }

  function release({ view }: Slot) {
    if (view) view.batch.release(view.layer);
  }

  function keep(present: Set<number>) {
    for (const [id, slot] of slots) {
      if (present.has(id)) continue;
      release(slot);
      slots.delete(id);
    }
  }

  async function request(slot: Slot, size: FrameSize, wanted: number[]) {
    slot.pending = true;
    const { design, spec, scale } = slot;
    const url = shipAtlas(design.id, size);

    try {
      let pack = packs.get(url);

      if (!pack) {
        pack = loadPack(url, size);
        packs.set(url, pack);
      }

      const { frame, image } = await pack;

      if (slots.get(spec.mmsi) !== slot) return;
      // Preserve overlapping views in their current positions on the GPU.
      // Crossing an azimuth boundary usually changes just two images.
      const previous = slot.view?.size === size ? slot.view.indices : [];
      const indices = [...new Set(wanted)];

      const ordered = previous.map((index) =>
        indices.includes(index) ? index : -1
      );

      while (ordered.length < 4) ordered.push(-1);

      for (const index of indices) {
        if (!ordered.includes(index)) ordered[ordered.indexOf(-1)] = index;
      }

      const images = await Promise.all(
        ordered.map((index, i) =>
          index < 0 || previous[i] === index ? null : image(index)
        )
      );

      if (slots.get(spec.mmsi) !== slot) return;
      const batch = batches.get(size)!;
      const same = slot.view?.batch === batch;

      if (!same) release(slot);
      const layer = batch.store(images, same ? slot.view?.layer : undefined);
      const lights = { ...frame.lights };

      for (const key of [
        "anchor",
        "port",
        "starboard",
        "masthead",
        "stern",
      ] as const) {
        lights[key] = new Vector3(...lights[key]).multiply(scale).toArray();
      }

      slot.view = {
        size,
        indices: ordered,
        layer,
        batch,
        lights,
        centre: frame.centre,
        span: frame.span,
      };
    } catch (error) {
      // The harbour can still show the simple hull without this asset.
      slot.failed = true;
      console.warn("[ships] Could not load " + url, error);
    } finally {
      slot.pending = false;

      if (slots.get(spec.mmsi) === slot) invalidate?.();
    }
  }

  const toward = new Vector3(),
    centre = new Vector3();

  const blend = new ViewBlend(),
    shares = [0, 0, 0, 0];

  const facing = new Matrix4(),
    rotation = new Quaternion(),
    relative = new Quaternion();

  const up = new Vector3(0, 1, 0),
    origin = new Vector3();

  const inverse = new Matrix4(),
    matrix = new Matrix4();

  function add(spec: ShipSpec, ship: Matrix4, eye: Vector3, pixels: number) {
    let slot = slots.get(spec.mmsi);

    if (slot?.spec !== spec) {
      const design = designForCard(spec);

      const scale = new Vector3(
        spec.beam / design.beam,
        spec.freeboard / design.freeboard,
        spec.length / design.length
      );

      if (slot && slot.design === design && slot.scale.equals(scale))
        slot.spec = spec;
      else {
        if (slot) release(slot);
        slot = { spec, design, scale, pending: false };
        slots.set(spec.mmsi, slot);
      }
    }

    const { view, scale } = slot;
    matrix.copy(ship).scale(scale);
    toward.copy(eye).applyMatrix4(inverse.copy(matrix).invert()).normalize();
    const size = chooseFrame(pixels, slot.design.frames);
    views[size].blend(toward, blend);

    if (
      !slot.pending &&
      !slot.failed &&
      (view?.size !== size ||
        blend.indices.some((index) => !view.indices.includes(index)))
    ) {
      void request(slot, size, blend.indices.slice());
    }

    if (!view) return null;

    // While neighbouring views arrive, normalise the available weights.
    // Adjacent cells share views, even when the weights change.
    const layout = views[view.size];

    if (view.size !== size) layout.blend(toward, blend);
    shares.fill(0);
    let total = 0;

    for (let k = 0; k < 4; k++) {
      const j = view.indices.indexOf(blend.indices[k]);

      if (j < 0) continue;
      shares[j] += blend.weights[k];
      total += blend.weights[k];
    }

    if (total < 1e-6) {
      let best = 0.85,
        nearest = -1;

      for (let k = 0; k < 4; k++) {
        const index = view.indices[k];

        if (index < 0) continue;

        const alignment = toward.dot(
          centre.fromArray(layout.directions[index])
        );

        if (alignment > best) {
          best = alignment;
          nearest = k;
        }
      }

      if (nearest < 0) return null;
      shares[nearest] = total = 1;
    }

    const { mesh, axis, info, weights, rotations } = view.batch;
    facing.lookAt(toward, origin, up);
    rotation.setFromRotationMatrix(facing);
    centre.fromArray(view.centre).applyMatrix4(matrix);
    matrix.multiply(facing).setPosition(centre);
    const i = mesh.count++;
    const e = matrix.elements;
    axis.setXYZ(i, e[0], e[1], e[2]);
    // Midpoint of each camera ray through an ellipsoid with the ship's
    // length and beam. The beam limits the slope when looking down the bow.
    const slim = 1 - Math.min(1, (slot.design.beam / slot.design.length) ** 2);
    const slope = (slim * toward.z) / (1 - slim * toward.z * toward.z);
    info.setXYZW(
      i,
      view.layer,
      view.span * Math.hypot(e[8], e[9], e[10]),
      slope * facing.elements[2],
      slope * facing.elements[6]
    );
    weights.setXYZW(
      i,
      shares[0] / total,
      shares[1] / total,
      shares[2] / total,
      shares[3] / total
    );

    for (let k = 0; k < 4; k++) {
      relative.multiplyQuaternions(
        layout.rotations[Math.max(0, view.indices[k])],
        rotation
      );
      rotations[k].setXYZW(i, relative.x, relative.y, relative.z, relative.w);
    }

    mesh.setMatrixAt(i, matrix.scale(centre.setScalar(view.span)));

    return view.lights;
  }

  function begin(lights = 0, wire = false) {
    for (const { mesh, lit } of batches.values()) {
      mesh.count = 0;
      lit.value = lights;

      if (mesh.material.wireframe !== wire) {
        mesh.material.wireframe = wire;
        mesh.material.alphaTest = wire ? 0 : 0.34;
        mesh.material.needsUpdate = true;
      }
    }
  }

  function end() {
    for (const { mesh, inputs } of batches.values()) {
      mesh.visible = mesh.count > 0;

      send(mesh.instanceMatrix, mesh.count);
      send(inputs, mesh.count);
    }
  }

  function dispose() {
    packs.clear();
    keep(new Set());

    for (const batch of batches.values()) batch.dispose();
    batches.clear();
    group.clear();
  }

  // The preview reports the frame that is actually on screen. An older
  // frame can remain drawable during a resolution change or failed load.
  function residency(mmsi: number) {
    const slot = slots.get(mmsi);

    return {
      state: slot?.failed ? "error" : slot?.pending ? "loading" : "ready",
      frame: slot?.view?.size,
    } as const;
  }

  return { group, begin, add, end, dispose, keep, residency };
}
