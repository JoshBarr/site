import { spill } from "../air/localLights";
import {
  BufferAttribute,
  type BufferGeometry,
  type Frustum,
  Group,
  Sphere,
  InstancedBufferAttribute,
  InstancedMesh,
  InstancedInterleavedBuffer,
  InterleavedBufferAttribute,
  Matrix3,
  Matrix4,
  MeshStandardNodeMaterial,
  type Node,
  Vector3,
} from "three/webgpu";
import {
  attribute,
  cubeTexture,
  positionGeometry,
  positionLocal,
  positionViewDirection,
  normalView,
  reflectVector,
  screenCoordinate,
  smoothstep,
  float,
  vec3,
  varying,
  vec4,
} from "three/tsl";
import { noise } from "../dither";
import { parkedLOD, vehicleDetails } from "./vehicleDetail";
import { farVehicleGeometry, tinyVehicleGeometry } from "./farVehicle";
import { pixelAngle } from "../landmarks/common";

import type { Casters } from "../landmarks/liveShadow";
import { liveInstances } from "../models/moving";
import { send } from "../upload";
import { seenUnderground } from "../tunnels/reveal";
import { vehicleGeometry } from "./vehicleGeometry";
import { vehicles } from "./vehicles";
import { rendererNode } from "../rendererResources";
import { SKY_RANGE, vehicleSkyFor } from "./vehicleSky";

const matrix = new Matrix4();
const bounds = new Sphere();

const centre = new Vector3(),
  right = new Vector3(),
  forward = new Vector3(),
  up = new Vector3();

// Three applies the instance transform before positionNode. Express the
// two columns of (rotation - identity) in the pitched, banked chassis frame.
// At positive travel the contact patch moves towards -Z relative to the hub.
export function wheelRotation(
  distance: number,
  radius: number,
  transform: Matrix4,
  dy: Vector3,
  dz: Vector3
) {
  const a = distance / radius,
    c = Math.cos(a) - 1,
    s = Math.sin(a);

  dy.set(0, c, s).applyMatrix3(tempBasis.setFromMatrix4(transform));
  dz.set(0, -s, c).applyMatrix3(tempBasis);
}

const tempBasis = new Matrix3();

export function vehicleMaterial(
  paint?: Node<"float">,
  spin?: [Node<"vec3">, Node<"vec3">],
  sky?: ReturnType<typeof vehicleSkyFor>["texture"]
) {
  const material = new MeshStandardNodeMaterial();

  // Keep instance batches opaque and depth-tested. A single screen-space
  // threshold cuts the same pixels out of every layer of a fading car.
  const instance = attribute<"vec3">("paint", "vec3");

  if (!paint)
    material.maskNode = instance.y.greaterThan(noise(screenCoordinate.xy));

  // Resolve the paint mask once at each vertex. The fragment shader
  // gets the three surface properties and final grey in one varying.
  const panel = attribute<"vec4">("finish", "vec4");

  // Close up, the paint mask's packed with the wheels' (see packWheels).
  const wheel = spin && attribute<"vec3">("radial", "vec3");
  const mask = wheel ? wheel.z : attribute<"float">("glow", "float");
  const grey = panel.w.add(mask.mul(paint ?? instance.x));

  const finish = varying(vec4(panel.xyz, grey));
  const base = finish.w;
  material.roughnessNode = finish.x;
  material.metalnessNode = finish.y;

  const grazing = float(1)
    .sub(normalView.dot(positionViewDirection).saturate())
    .pow(4);

  // Keep reflected radiance separate from the panel's diffuse light.
  // Glass in shade can still see bright sky. Tunnel roofs block that sky.
  const reflected = rendererNode(
    (renderer) =>
      cubeTexture(
        sky ?? vehicleSkyFor(renderer).texture,
        reflectVector,
        finish.x.mul(4)
      ).r
  ).mul(SKY_RANGE);

  const strength = finish.z
    .mul(grazing.mul(0.46).add(0.54))
    .mul(paint ? 1 : instance.z);

  const ambient = float(1)
    .sub(smoothstep(0.16, 0.88, positionGeometry.y))
    .mul(0.225);

  const body = base.mul(float(1).sub(ambient));
  material.colorNode = vec3(body.mul(float(1).sub(strength)));
  const skyLight = vec3(reflected.mul(strength).mul(paint ? 0.34 : 0.55));
  material.emissiveNode = paint ? skyLight : skyLight.add(spill());

  if (spin && wheel) {
    material.positionNode = positionLocal
      .add(spin[0].mul(wheel.x))
      .add(spin[1].mul(wheel.y));
  }

  return material;
}

/**
 * A detailed car's paint mask put in with its wheels' radii. three shares a
 * shader between instanced meshes of up to seven attributes; one more, and
 * each of the nine models built its own as it first came close, 5 ms of a
 * frame.
 */
export function packWheels(geometry: BufferGeometry) {
  const { radial, glow } = geometry.attributes;
  const packed = new Float32Array(radial.count * 3);

  for (let i = 0; i < radial.count; i++) {
    packed[i * 3] = radial.getX(i);
    packed[i * 3 + 1] = radial.getY(i);
    packed[i * 3 + 2] = glow.getX(i);
  }

  geometry.setAttribute("radial", new BufferAttribute(packed, 3));
  geometry.deleteAttribute("glow");

  return geometry;
}

export function vehicleLod(
  capacity: number,
  casters?: Pick<Casters, "liveRegion" | "requestLiveShadow">
) {
  const group = new Group();

  const material = vehicleMaterial();

  const close = vehicleMaterial(undefined, [
    attribute<"vec3">("wheelY", "vec3"),
    attribute<"vec3">("wheelZ", "vec3"),
  ]);

  const dimensions = new Vector3();

  const dy = new Vector3(),
    dz = new Vector3();

  function batch(
    geometry: BufferGeometry,
    level: "close" | "medium" | "low" | "far",
    maximum = 2048
  ) {
    const detail = level === "close";
    const limit = Math.min(capacity, maximum);

    const tones = new InstancedBufferAttribute(new Float32Array(limit * 3), 3);
    geometry.setAttribute("paint", tones);

    const spin = detail
      ? new InstancedInterleavedBuffer(new Float32Array(limit * 6), 6)
      : null;

    if (spin) {
      geometry.setAttribute(
        "wheelY",
        new InterleavedBufferAttribute(spin, 3, 0)
      );
      geometry.setAttribute(
        "wheelZ",
        new InterleavedBufferAttribute(spin, 3, 3)
      );
    }

    const mesh = seenUnderground(
      new InstancedMesh(geometry, detail ? close : material, limit)
    );

    mesh.frustumCulled = false;
    mesh.count = 0;
    mesh.receiveShadow = true;
    group.add(mesh);

    const shadow =
      level === "medium" || level === "low"
        ? liveInstances(geometry, 256)
        : null;

    if (shadow) group.add(shadow);

    return { tones, mesh, shadow, spin, retained: 0, retainedShadows: 0 };
  }

  // The last level for each model used to reserve room for the entire
  // fleet, nine times over. Grow only the batches that actually fill.
  // Replace the mesh so Three binds the new instance buffers on first use.
  function growFar(target: ReturnType<typeof batch>) {
    const { mesh, tones } = target;
    const next = batch(mesh.geometry, "far", tones.count * 2);
    next.mesh.instanceMatrix.array.set(mesh.instanceMatrix.array);
    next.tones.array.set(tones.array);
    next.mesh.count = mesh.count;
    group.remove(mesh);
    mesh.dispose();
    tones.dispose();
    // Keep the distant prefix and its count for subsequent near passes.
    target.mesh = next.mesh;
    target.tones = next.tones;
  }

  const batches = vehicles.map((_, i) => [
    batch(packWheels(vehicleGeometry(i, true)), "close", 192),
    batch(vehicleGeometry(i, false), "medium"),
    batch(
      farVehicleGeometry(i),
      vehicleDetails[i].tinyRoof === null ? "far" : "low"
    ),
  ]);

  const tiny = [
    batch(tinyVehicleGeometry(false), "far"),
    batch(tinyVehicleGeometry(true), "far"),
  ];

  const distant = vehicleDetails.map(({ tinyRoof }) =>
    tinyRoof === null ? null : tiny[+tinyRoof]
  );

  const all = [...batches, tiny];
  let refreshed = false;

  function draw(
    n: number,
    eye: Vector3,
    place: InstancedBufferAttribute,
    shape: InstancedBufferAttribute,
    grade: InstancedBufferAttribute,
    models: Uint8Array,
    bank: Float32Array,
    travel: Float32Array,
    opacity?: Float32Array,
    tunnel?: Uint8Array,
    view?: Frustum,
    pass: "all" | "distant" | "near" = "all",
    start = 0,
    firstParked = n
  ) {
    // Distant instances occupy the front of each batch. Rebuild only the
    // suffix while that snapshot is current, with no extra draw calls.
    for (const levels of all)
      for (const { mesh, shadow, retained, retainedShadows } of levels) {
        mesh.count = pass === "near" ? retained : 0;

        if (shadow) shadow.count = pass === "near" ? retainedShadows : 0;
      }

    let nearest = 300 ** 2;
    let probe = -1;
    // Read straight from the arrays: getX and the rest return a number on
    // the heap each, seven for every car every frame.
    const places = place.array;
    const shapes = shape.array;
    const grades = grade.array;

    for (let i = start; i < n; i++) {
      const model = models[i],
        size = vehicles[model];

      const length = shapes[i * 4];

      const alpha = opacity?.[i] ?? 1;

      if (alpha <= 0 || length < 0.01) continue;
      const levels = batches[model];

      const near = levels[0],
        medium = levels[1],
        far = levels[2];

      centre.set(places[i * 4], places[i * 4 + 1], places[i * 4 + 2]);
      const distance = centre.distanceToSquared(eye);

      if (distance < nearest && alpha > 0.5) {
        nearest = distance;
        probe = i;
      }

      const metres = Math.sqrt(distance) * pixelAngle.value;

      const heading = places[i * 4 + 3],
        s = Math.sin(heading),
        c = Math.cos(heading);

      const scale =
        (length / size.length) *
        Math.max(1, Math.min(6, (2.5 * metres) / length));

      const tone = Math.pow(shapes[i * 4 + 3], 2.2);
      const slope = grades[i];

      if (bank[i] === 0) {
        // On the motorway the lateral axis is already horizontal and
        // perpendicular to travel. Only pitch needs normalising.
        const run = scale / Math.sqrt(1 + slope * slope);
        const rise = slope * run;
        matrix.set(
          c * scale,
          -s * rise,
          s * run,
          centre.x,
          0,
          run,
          rise,
          centre.y,
          -s * scale,
          -c * rise,
          c * run,
          centre.z,
          0,
          0,
          0,
          1
        );
      } else {
        forward.set(s, slope, c).normalize();
        right.set(c, bank[i], -s);
        up.crossVectors(forward, right).normalize();
        right.crossVectors(up, forward);
        matrix
          .makeBasis(right, up, forward)
          .multiplyScalar(scale)
          .setPosition(centre);
        matrix.elements[15] = 1;
      }

      const parked = i >= firstParked;
      const lod = parked ? parkedLOD : vehicleDetails[model].lod;
      const requested = lod.selectExtent(length, metres);
      const detailed = requested === "Close" || requested === "Medium";
      // Keep the medium shadow mesh for close cars and moving traffic.
      const { shadow } = parked && !detailed ? far : medium;

      if (
        alpha >= 0.5 &&
        shadow &&
        casters?.liveRegion.open &&
        shadow.count < shadow.instanceMatrix.count &&
        casters.liveRegion.includes(centre, length * 0.6)
      )
        shadow.setMatrixAt(shadow.count++, matrix);

      // Highway admission allows for the maximum distant magnification
      // and offscreen shadow casters. Only pay for a detailed body if its
      // actual bounds can reach the frame. Its shadow was submitted above.
      if (view && detailed) {
        bounds.set(centre, length * 0.75);

        if (!view.intersectsSphere(bounds)) continue;
      }

      const smallest = distant[model];

      const batch =
        requested === "Close" && near.mesh.count < near.tones.count
          ? near
          : detailed && medium.mesh.count < medium.tones.count
            ? medium
            : smallest &&
                (requested === "Far" || far.mesh.count >= far.tones.count)
              ? smallest
              : far;

      // Close and medium overflow still use the original LOD rules.
      // The only possible full batch here is a truck or a tiny car.
      if (batch.mesh.count === batch.tones.count) growFar(batch);
      const { mesh, tones, spin } = batch;

      if (batch === smallest)
        matrix.scale(dimensions.set(size.width, size.height, size.length));

      if (spin) {
        wheelRotation(travel[i], size.radius, matrix, dy, dz);
        dy.toArray(spin.array, mesh.count * 6);
        dz.toArray(spin.array, mesh.count * 6 + 3);
      }

      const t = mesh.count * 3;
      tones.array[t] = tone;
      tones.array[t + 1] = alpha;
      tones.array[t + 2] = tunnel?.[i] ? 0 : 1;
      mesh.setMatrixAt(mesh.count++, matrix);
    }

    if (pass === "distant") {
      for (const levels of all)
        for (const batch of levels) {
          batch.retained = batch.mesh.count;
          batch.retainedShadows = batch.shadow?.count ?? 0;
        }

      refreshed = true;

      return -1;
    }

    for (const levels of all)
      for (const { mesh, tones, shadow, spin, retained } of levels) {
        const skip = pass === "near" && !refreshed ? retained : 0;

        if (spin) send(spin, mesh.count);
        mesh.visible = mesh.count > 0;
        send(tones, mesh.count, skip);
        send(mesh.instanceMatrix, mesh.count, skip);

        if (shadow) {
          shadow.visible = shadow.count > 0;

          if (shadow.count) {
            casters?.requestLiveShadow();
            send(shadow.instanceMatrix, shadow.count);
          }
        }
      }

    refreshed = false;

    return probe;
  }

  function dispose() {
    for (const levels of all)
      for (const { mesh, shadow } of levels) {
        shadow?.dispose();
        mesh.geometry.dispose();
        mesh.dispose();
      }

    material.dispose();
    close.dispose();
  }

  return { group, draw, dispose };
}
