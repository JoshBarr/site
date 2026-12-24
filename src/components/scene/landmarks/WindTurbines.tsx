import type { Models } from "../assets/modelPack";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry,
  type Camera,
  type DirectionalLight,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshStandardNodeMaterial,
  Sphere,
  Vector3,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  float,
  max,
  normalGeometry,
  positionGeometry,
  select,
  transformNormalToView,
  vec3,
} from "three/tsl";
import {
  canMultiDraw,
  InstanceRuns,
  joinGeometries,
  POOLED_ORDER,
} from "../multiDraw";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { viewFrustum } from "../geometryPool";
import { useRenderer } from "../renderer";
import { switchedOff } from "../stats";
import { turbineSite } from "./turbineSite";
import { pixelAngle, rotateX, rotateY, rotateZ } from "./common";
import { LIVE_SHADOW_LAYER, NEAR_SHADOW_LAYER } from "../environment";
import { castersFor } from "./liveShadow";
import { castsNearShadow, casterFrustum } from "./nearShadow";
import {
  BLADE,
  type createTurbineGeometry,
  NACELLE,
  TOWER,
} from "./turbineGeometry";
import {
  FEATHERED,
  operatingPoint,
  shouldRun,
  TurbineModel,
  windAtHub,
  windForOutput,
} from "./turbineModels";

export interface Wind {
  /** m/s at 10 m. */
  speed: number;
  /** Degrees clockwise from north that it blows from. */
  direction: number;
}

/** Thin parts are drawn at least this many pixels wide. */
const MIN_PIXELS = 0.9;

/** Gusts, as a fraction of the mean wind. */
const TURBULENCE = 0.15;

/** How long the controller averages wind over to start or stop, s. */
const START_AVERAGING = 30;

/** Nacelles slew once the averaged misalignment passes this, and stop near zero. */
const YAW_DEADBAND = (8 * Math.PI) / 180;
const YAW_SETTLED = (1 * Math.PI) / 180;

/** Fastest pitch change, radians per second. */
const PITCH_RATE = (6 * Math.PI) / 180;

const hub = new Vector3();
const TAU = 2 * Math.PI;
const wrap = (angle: number) => angle - TAU * Math.round(angle / TAU);

/** Smooth, irregular wobble in -1..1 over tens of seconds. */
function gust(t: number, phase: number) {
  return (
    0.5 * Math.sin(TAU * 0.011 * t + phase) +
    0.32 * Math.sin(TAU * 0.029 * t + 1.3 + phase * 1.7) +
    0.18 * Math.sin(TAU * 0.073 * t + 2.1 + phase * 2.3)
  );
}

interface TurbineState {
  /** Compass bearing the rotor faces, radians. */
  yaw: number;
  yawing: boolean;
  misalignment: number;
  running: boolean;
  averageWind: number;
  rpm: number;
  pitch: number;
  angle: number;
}

type Point = [number, number, number];

/** Turbines of one model: world [x, y, z] of each tower base. */
export interface TurbineFarm {
  model: TurbineModel;
  positions: Point[];
  sites?: ReturnType<typeof turbineSite>[];
}

/**
 * Wind turbines, every model's as one object (see createTurbineObject).
 * Each faces into the wind and turns at the speed its controller would
 * choose for the wind at its hub.
 *
 * `outputs`, a farm's, if given, are how much of its rated power each of
 * its turbines' farms is known to be sending out (0..1), or null where it
 * isn't: those known turn as they would to send that, whatever the wind's
 * taken to be, and face as it says.
 */
export function WindTurbines({
  models,
  farms,
  outputs,
  wind,
  timeScale = 1,
}: {
  models: Models<unknown>;
  farms: TurbineFarm[];
  outputs?: ((number | null)[] | undefined)[];
  wind: Wind;
  /** Speeds up the simulation, e.g. to watch nacelles slew. */
  timeScale?: number;
}) {
  const renderer = useRenderer();
  const { nearShadowLight, castsLive } = castersFor(renderer);
  const windRef = useRef(wind);
  windRef.current = wind;
  const outputsRef = useRef(outputs);
  outputsRef.current = outputs;
  const timeScaleRef = useRef(timeScale);
  timeScaleRef.current = timeScale;

  const turbines = useMemo(
    () =>
      createTurbineObject(
        farms,
        canMultiDraw(renderer) && !switchedOff("turbinedraw"),
        (model, blades, coarse) =>
          models.geometry(
            model.name + (blades ? "-blades" : coarse ? "-far" : "")
          )
      ),
    [farms, renderer, models]
  );

  useEffect(() => () => turbines.dispose(), [turbines]);

  // Only the model preview supplies unprepared sites.
  const variety = useMemo(
    () =>
      farms.map(
        ({ positions, sites }) =>
          sites ?? positions.map((_, i) => turbineSite(i))
      ),
    [farms]
  );

  const state = useRef<TurbineState[][] | null>(null);
  const time = useRef(0);

  useEffect(() => {
    state.current = null;
  }, [turbines]);

  useFrame(({ camera }, delta) => {
    if (nearShadowLight.shadow.needsUpdate)
      turbines.selectCasters?.(nearShadowLight);
    const dt = Math.min(delta, 0.1) * timeScaleRef.current;
    const t = (time.current += dt);
    const { speed, direction } = windRef.current;
    const from = (direction * Math.PI) / 180;

    // Gusts sweep downwind through the farm: each turbine sees the shared
    // gust a little after the ones upwind of it.
    const towardX = -Math.sin(from);
    const towardZ = Math.cos(from);

    state.current ??= farms.map(({ model, positions }, f) => {
      const hubWind = windAtHub(model, speed);

      // Start settled: facing the wind (within the deadband), up to speed.
      return positions.map((_, i) => {
        const steady = steadyWind(model, outputsRef.current?.[f]?.[i], hubWind);
        const wind = steady * variety[f][i].exposure;
        const running = shouldRun(model, wind, false);
        const { rpm, pitch } = operatingPoint(model, wind, running);

        return {
          yaw:
            from +
            variety[f][i].yawOffset +
            variety[f][i].misalignment * YAW_DEADBAND,
          yawing: false,
          misalignment: 0,
          running,
          averageWind: wind,
          rpm,
          pitch,
          angle: variety[f][i].angle,
        };
      });
    });

    state.current.forEach((farm, f) => {
      const { model, positions } = farms[f];
      const { pose, first } = turbines.poses[f];
      const hubWind = windAtHub(model, speed);
      const travel = Math.max(hubWind, 1);
      const blades = turbines.blades?.[f];
      let count = 0;

      farm.forEach((turbine, i) => {
        const { exposure, yawOffset, phase } = variety[f][i];
        const [x, , z] = positions[i];
        const delay = (x * towardX + z * towardZ) / travel;
        const fluctuation = 0.65 * gust(t - delay, 0) + 0.35 * gust(t, phase);
        const steady = steadyWind(model, outputsRef.current?.[f]?.[i], hubWind);

        const wind = Math.max(
          steady * exposure * (1 + TURBULENCE * fluctuation),
          0
        );

        turbine.averageWind +=
          (wind - turbine.averageWind) * (1 - Math.exp(-dt / START_AVERAGING));
        turbine.running = shouldRun(
          model,
          turbine.averageWind,
          turbine.running
        );

        const target = operatingPoint(model, wind, turbine.running);
        // Bigger rotors carry more inertia.
        const spinUp = model.rotorRadius / 8;
        turbine.rpm +=
          (target.rpm - turbine.rpm) * (1 - Math.exp(-dt / spinUp));
        const pitchStep = target.pitch - turbine.pitch;
        turbine.pitch +=
          Math.sign(pitchStep) * Math.min(Math.abs(pitchStep), PITCH_RATE * dt);
        turbine.angle = (turbine.angle + (turbine.rpm / 60) * TAU * dt) % TAU;

        // Yaw: act on the averaged error, then slew at the drive's rate.
        if (speed > 1) {
          const wander = ((5 * Math.PI) / 180) * gust(t * 1.7, phase + 2);
          const error = wrap(from + yawOffset + wander - turbine.yaw);
          turbine.misalignment +=
            (error - turbine.misalignment) * (1 - Math.exp(-dt / 15));

          if (
            !turbine.yawing &&
            Math.abs(turbine.misalignment) > YAW_DEADBAND
          ) {
            turbine.yawing = true;
          }

          if (turbine.yawing) {
            const step = ((model.yawRate * Math.PI) / 180) * dt;
            turbine.yaw = wrap(
              turbine.yaw + Math.sign(error) * Math.min(Math.abs(error), step)
            );

            if (Math.abs(error) < YAW_SETTLED) turbine.yawing = false;
          }
        }

        // The meshes face +z; turn that to face the bearing (x east, z
        // south).
        const yaw = Math.PI - turbine.yaw;
        pose.setXYZ(first + i, yaw, turbine.angle, turbine.pitch);

        if (blades) {
          hub.set(x, positions[i][1] + model.hubHeight, z);

          const live = castsLive(
            blades.ids[i],
            hub,
            model.rotorRadius + model.overhang,
            turbine.rpm > 0.1
          );

          // The fourth component is only read when casting the cached shadow.
          pose.setW(first + i, Number(live));

          if (live) {
            blades.site.setXYZ(count, ...positions[i]);
            blades.pose.setXYZ(count++, yaw, turbine.angle, turbine.pitch);
          }
        }
      });
      pose.needsUpdate = true;

      if (blades) {
        blades.mesh.visible = count > 0;
        blades.mesh.geometry.instanceCount = count;

        if (count) blades.site.needsUpdate = blades.pose.needsUpdate = true;
      }
    });
    turbines.selectView?.(camera);
  }, VISIBILITY_PRIORITY);

  return <primitive object={turbines.object} />;
}

// Camera and near map share geometry and poses. Give each its own
// list so a turbine behind the viewer can still cast a shadow.
function turbineViews(
  object: Group,
  source: Mesh,
  farms: TurbineFarm[],
  view: InstanceRuns
) {
  const groups = source.geometry.groups.slice();
  const geometry = new InstancedBufferGeometry();

  for (const [name, data] of Object.entries(source.geometry.attributes)) {
    geometry.setAttribute(name, data);
  }

  geometry.setIndex(source.geometry.index);

  const shadow = new InstanceRuns(view.capacity);

  shadow.attach(geometry);
  const mesh = new Mesh(geometry, source.material);
  mesh.layers.set(NEAR_SHADOW_LAYER);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.name = "near turbines";
  source.layers.disable(NEAR_SHADOW_LAYER);
  object.add(mesh);

  const frustum = new Frustum();
  const bound = new Sphere();

  function select(list: InstanceRuns, camera?: Camera) {
    list.begin();
    let first = 0;

    for (const [i, { model, positions }] of farms.entries()) {
      const half = model.hubHeight * 0.5;
      const radius = half + model.rotorRadius + model.overhang + 2;

      for (const [x, y, z] of positions) {
        bound.center.set(x, y + half, z);

        // The camera shader widens thin blades at distance. Allow two
        // pixels at the hub even when a blade points out of the view.
        const margin = camera
          ? (camera.position.distanceTo(bound.center) + half) *
            pixelAngle.value *
            2
          : 0;

        bound.radius = radius + margin;

        if (frustum.intersectsSphere(bound)) {
          const distant =
            camera &&
            (camera.position.distanceTo(bound.center) - radius) *
              pixelAngle.value >
              0.45;

          const { start, count } = groups[distant ? i + farms.length : i];
          list.append(start, count, first, 1);
        }

        first++;
      }
    }

    return list.end() > 0;
  }

  return {
    selectCasters(light: DirectionalLight) {
      casterFrustum(light, frustum);
      mesh.visible = select(shadow);
    },
    selectView(camera: Camera) {
      // The object can also be driven directly, outside the canvas schedule.
      camera.updateMatrixWorld();
      viewFrustum(camera, frustum);
      source.visible = select(view, camera);
    },
  };
}

/** The steady wind a turbine runs by at its hub: its farm's output's, if known. */
function steadyWind(
  model: TurbineModel,
  share: number | null | undefined,
  hubWind: number
) {
  return share === null || share === undefined
    ? hubWind
    : windForOutput(model, share, hubWind);
}

/**
 * Every turbine as one object: each model's tower, nacelle and blades in
 * one geometry (createTurbineGeometry), a turbine an instance, its parts
 * placed in the shader by its `pose` (yaw, rotor angle, pitch). With
 * `multiDraw`, every model's geometry is in one buffer and its turbines'
 * instances in one more, drawn as one indirect draw a model (../multiDraw.ts:
 * three spends 7–9 µs of the main thread on each object it draws, in the
 * view and again in each shadow map); otherwise (the WebGL fallback, or
 * ?off=turbinedraw) a mesh a model. `poses` says where each farm's are.
 */
export function createTurbineObject(
  farms: TurbineFarm[],
  multiDraw: boolean,
  geometryFor: typeof createTurbineGeometry
) {
  const material = createTurbineMaterial();
  const object = new Group();
  object.name = "wind turbines";
  const geometries = farms.map(({ model }) => geometryFor(model));
  const distant = farms.map(({ model }) => geometryFor(model, false, true));
  const fallback: ((camera: Camera) => void)[] = [];
  let views: ReturnType<typeof turbineViews> | undefined;
  const poses: { pose: InstancedBufferAttribute; first: number }[] = [];

  const mesh = (geometry: BufferGeometry) => {
    const mesh = new Mesh(geometry, material);
    // Instances are placed in the shader; the geometry's bounds mean nothing.
    mesh.frustumCulled = false;
    castsNearShadow(mesh);
    object.add(mesh);

    return mesh;
  };

  // Indirect view culling needs a separate caster list.
  if (multiDraw) {
    const geometry = joinGeometries([...geometries, ...distant]);
    const all = farms.flatMap(({ positions }) => positions);
    const pose = instance(geometry, all);
    const list = new InstanceRuns(all.length);
    list.attach(geometry);
    list.begin();
    let first = 0;

    farms.forEach(({ positions }, f) => {
      const { start, count } = geometry.groups[f];
      list.push(start, count, first, positions.length);
      poses.push({ pose, first });
      first += positions.length;
    });

    const drawn = list.end();
    const pooled = mesh(geometry);

    views = turbineViews(object, pooled, farms, list);
    geometry.clearGroups();
    pooled.visible = drawn > 0;
    pooled.renderOrder = POOLED_ORDER;
  } else {
    farms.forEach(({ positions }, f) => {
      // A fallback draw shares one level across the farm. Keep it detailed
      // whenever any of the turbines is close, even at high camera zoom.
      const geometry = joinGeometries([geometries[f], distant[f]]);
      const [near, far] = geometry.groups;
      geometry.clearGroups();
      const hub = new Vector3();
      const model = farms[f].model;
      fallback.push((camera) => {
        const detailed = positions.some(([x, y, z]) => {
          hub.set(x, y + model.hubHeight, z);

          return (
            (camera.position.distanceTo(hub) - model.hubHeight) *
              pixelAngle.value <=
            0.45
          );
        });

        const group = detailed ? near : far;
        geometry.setDrawRange(group.start, group.count);
      });
      geometry.setDrawRange(near.start, near.count);
      geometry.instanceCount = positions.length;
      poses.push({ pose: instance(geometry, positions), first: 0 });
      mesh(geometry).visible = positions.length > 0;
    });
  }

  const blades = farms.map(({ model, positions }, f) => {
    const geometry = joinGeometries([geometryFor(model, true)]);
    geometry.clearGroups();
    const pose = instance(geometry, positions);
    const site = geometry.getAttribute("site");
    const mesh = new Mesh(geometry, material);
    mesh.layers.set(LIVE_SHADOW_LAYER);
    mesh.name = "live turbine blades";
    mesh.frustumCulled = false;
    mesh.castShadow = true;
    mesh.visible = false;
    object.add(mesh);

    return {
      mesh,
      site,
      pose,
      ids: positions.map((_, i) => `rotor:${f}:${i}`),
    };
  });

  return {
    object,
    poses,
    blades,
    ...views,
    selectView:
      views?.selectView ??
      ((camera: Camera) => fallback.forEach((select) => select(camera))),
    dispose() {
      object.traverse((child) => {
        if (child instanceof Mesh) child.geometry.dispose();
      });
      material.dispose();
    },
  };
}

/** Each turbine's instance: its tower base, and its pose; the pose's returned. */
function instance(geometry: BufferGeometry, positions: Point[]) {
  const site = new Float32Array(positions.length * 3);
  const pose = new Float32Array(positions.length * 4);

  positions.forEach((position, i) => {
    site.set(position, i * 3);
    pose.set([0, 0, FEATHERED, 0], i * 4);
  });
  geometry.setAttribute("site", new InstancedBufferAttribute(site, 3));
  const attribute = new InstancedBufferAttribute(pose, 4);
  geometry.setAttribute("pose", attribute);

  return attribute;
}

/**
 * Placing a turbine's parts (see createTurbineGeometry): its tower widened
 * about its axis when far away, its nacelle turned by the yaw, and each
 * blade pitched about its span, coned, spun about the shaft, then the
 * shaft's tilt and the nacelle's yaw. Thin parts are kept a pixel wide; the
 * shadows are rendered from the sun's side, at true size.
 */
function createTurbineMaterial() {
  const site = attribute("site", "vec3");
  const pose = attribute("pose", "vec4");
  const part = attribute("part", "vec2");
  // Cone, tilt, overhang, hub height.
  const rotor = attribute("rotor", "vec4");

  // How many metres one pixel covers at this turbine's hub.
  const pixel = cameraPosition
    .distance(site.add(vec3(0, rotor.w, 0)))
    .mul(pixelAngle);

  const widen = max(float(1), pixel.mul(MIN_PIXELS).div(part.y));
  const tower = part.x.lessThan(TOWER + 0.5);
  const nacelle = part.x.lessThan(NACELLE + 0.5);
  const spin = pose.y.add(part.x.sub(BLADE).mul(TAU / 3));

  const orient = (v, withOffsets: boolean) => {
    let p: any = rotateY(v, pose.z.negate());
    p = rotateX(p, rotor.x);
    p = rotateZ(p, spin.negate());

    if (withOffsets) p = p.add(vec3(0, 0, rotor.z));
    p = rotateX(p, rotor.y.negate());

    if (withOffsets) p = p.add(vec3(0, rotor.w, 0));
    p = rotateY(p, pose.x);

    return withOffsets ? p.add(site) : p;
  };

  const turned = rotateY(positionGeometry, pose.x).add(site);
  const wide = positionGeometry.mul(vec3(widen, 1, widen));

  const material = new MeshStandardNodeMaterial({
    roughness: 0.55,
    metalness: 0,
    vertexColors: true,
  });

  material.positionNode = select(
    tower,
    wide.add(site),
    select(nacelle, turned, orient(wide, true))
  );
  const blade = orient(positionGeometry, true);
  material.castShadowPositionNode = select(
    tower,
    positionGeometry.add(site),
    select(nacelle, turned, select(pose.w.greaterThan(0.5), site, blade))
  );
  material.normalNode = transformNormalToView(
    select(
      tower,
      normalGeometry,
      select(
        nacelle,
        rotateY(normalGeometry, pose.x),
        orient(normalGeometry, false)
      )
    )
  );

  return material;
}
