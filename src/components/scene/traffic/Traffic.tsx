import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  DoubleSide,
  Frustum,
  InstancedBufferAttribute,
  Matrix4,
  Mesh,
  MeshStandardNodeMaterial,
  Sphere,
  Sprite,
  SpriteNodeMaterial,
  Vector3,
} from "three/webgpu";
import {
  attribute,
  cameraPosition,
  clamp,
  cos,
  dot,
  float,
  instancedBufferAttribute,
  max,
  min,
  mix,
  positionGeometry,
  pow,
  select,
  sin,
  smoothstep,
  sqrt,
  vec3,
} from "three/tsl";
import { TileIndex } from "../terrain/manifest";
import { pixelAngle } from "../landmarks/common";
import { hazeTransmittance } from "../haze";
import { nearShadowFrustum } from "../landmarks/nearShadow";
import { LIVE_SHADOWS, NEAR_SHADOW_LAYER } from "../environment";
import { liveRegion, requestLiveShadow } from "../landmarks/liveShadow";
import { liveInstances } from "../models/moving";
import { send } from "../upload";
import { GeometryPool, PoolPiece, viewFrustum } from "../geometryPool";
import { canMultiDraw } from "../multiDraw";
import { useRenderer } from "../renderer";
import { distantDim, lampGlow, rowShare } from "../lamps";
import {
  ASPHALT,
  BODY,
  BOX,
  createCarGeometry,
  createRoadChunks,
  createTruckGeometry,
  GLASS,
} from "./geometry";
import { StreetTiles, placeCars } from "./streets";
import { roadColor } from "./markings";
import { loadRoads, Place, Roads } from "./roads";
import { highways } from "./shared";
import { seenUnderground } from "../tunnels/reveal";
import { Drawn, Pace, Traffic as TrafficSim } from "./sim";
import { overrideFromUrl } from "./speeds";
import { markSeen, stretchBounds } from "./stretches";
import { switchedOff } from "../stats";
import { useHolidays } from "./useHolidays";
import { useTraffic } from "./useTraffic";

/**
 * Road is drawn this near the camera, m, and dropped once twice as far:
 * beyond, a carriageway's under a couple of pixels.
 */
const ROAD_RANGE = 9000;

/** Vehicles are drawn this near, m. */
const VEHICLE_RANGE = 14000;

/** Vehicles simulated at most, on all the roads: desktop and phones. */
const MAX_VEHICLES = 24000;
const MAX_VEHICLES_MOBILE = 9000;

const CONCRETE_TONE = new Color(0x7a7a7a);

/**
 * Far off, vehicles are drawn at least this many pixels long, up to this
 * many times their size: a stream of specks, not nothing.
 */
const MIN_PIXELS = 2.5;
const MAX_GROW = 6;

/** Head and tail lights: above the road, m; at least a pixel size. */
const LIGHT_HEIGHT = 0.7;
const LIGHT_SIZE = 0.5;
const LIGHT_PIXELS = 6;
const HEAD = new Color(1, 0.92, 0.75);
const TAIL = new Color(1, 0.06, 0.03);
const HEAD_BRIGHTNESS = 3;
const TAIL_BRIGHTNESS = 5;

/**
 * Headlights are dipped, aimed down the road: seen from above the beam,
 * this sine of the view's elevation up, they're down to a share of it.
 */
const BEAM_TOP = [0.05, 0.3];
const ABOVE_BEAM = 0.5;

/**
 * Lights down a lane pile up seen along it, so each gives its share (see
 * rowShare), but never under this: a short run of cars, where shares don't
 * add up to one light's worth, still shows.
 */
const LIGHT_LEAST = 0.125;

/** The pool's views: the camera's, and the near shadow map's. */
const SEEN = 0;
const NEAR_SHADOW = 1;

/**
 * The road surfaces, each chunk built when the camera first comes near, and
 * those in view drawn as one object (../geometryPool.ts; ?off=roadpool, a
 * mesh a chunk). A deck's off the ground: its shadow falls on what's under
 * it, so the decks are drawn into the near shadow map too.
 */
function Surfaces({ roads }: { roads: Roads }) {
  const camera = useThree((state) => state.camera);
  const renderer = useRenderer();

  const { pool, material, chunks } = useMemo(() => {
    const material = new MeshStandardNodeMaterial({
      roughness: 0.92,
      side: DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    });

    const part = attribute<"float">("part", "float");
    const mark = attribute<"vec4">("mark", "vec4");

    const isPart = (p: number) =>
      part.greaterThan(p - 0.5).and(part.lessThan(p + 0.5));

    material.colorNode = select(
      isPart(ASPHALT),
      roadColor(mark),
      vec3(CONCRETE_TONE.r, CONCRETE_TONE.g, CONCRETE_TONE.b)
    );

    const pool = new GeometryPool(
      material,
      { position: 3, normal: 3, part: 1, mark: 4 },
      [
        { layer: 0, receiveShadow: true },
        { layer: NEAR_SHADOW_LAYER, castShadow: true, receiveShadow: true },
      ],
      canMultiDraw(renderer) && !switchedOff("roadpool"),
      "roads"
    );

    return {
      pool,
      material,
      chunks: createRoadChunks(roads).map(
        (
          chunk
        ): typeof chunk & {
          built: boolean;
          ground: PoolPiece | null;
          decks: PoolPiece | null;
        } => ({ ...chunk, built: false, ground: null, decks: null })
      ),
    };
  }, [roads, renderer]);

  useEffect(
    () => () => {
      pool.dispose();
      material.dispose();
    },
    [pool, material]
  );

  useFrame(() => {
    camera.getWorldPosition(eye);
    viewFrustum(camera, roadView);
    nearShadowFrustum(roadShadow);
    let next: (typeof chunks)[number] | null = null;
    let nearest = ROAD_RANGE;
    pool.begin();

    for (const chunk of chunks) {
      const distance = chunk.box.distanceToPoint(eye);

      if (chunk.built) {
        if (distance > ROAD_RANGE * 2) {
          if (chunk.ground) pool.remove(chunk.ground);

          if (chunk.decks) pool.remove(chunk.decks);
          chunk.built = false;
          chunk.ground = chunk.decks = null;
        } else if (distance < ROAD_RANGE) {
          const { ground, decks } = chunk;

          if (ground && roadView.intersectsBox(ground.box)) {
            pool.draw(ground, SEEN);
          }

          if (decks && roadView.intersectsBox(decks.box)) {
            pool.draw(decks, SEEN);
          }

          if (decks && roadShadow.intersectsBox(decks.box)) {
            pool.draw(decks, NEAR_SHADOW);
          }
        }
      } else if (distance < nearest) {
        nearest = distance;
        next = chunk;
      }
    }

    // Drawn from the next frame.
    if (next) {
      const { ground, decks } = next.build();
      next.built = true;
      next.ground = ground && pool.add(ground);
      next.decks = decks && pool.add(decks);
    }

    pool.end();
  });

  return <primitive object={pool.object} />;
}

const roadView = new Frustum();
const roadShadow = new Frustum();

/**
 * One kind of vehicle, drawn from per-vehicle attributes: where it is and
 * which way it faces, its size and paint, and how bright its lights are.
 */
function createFleet(
  geometry: BufferGeometry,
  capacity: number,
  hills = false
) {
  const grade = new InstancedBufferAttribute(new Float32Array(capacity), 1);

  const slope = hills
    ? instancedBufferAttribute<"float">(grade, "float")
    : float(0);

  const place = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const shape = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  const glow = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3);

  const at = instancedBufferAttribute<"vec4">(place, "vec4");
  const size = instancedBufferAttribute<"vec4">(shape, "vec4");
  const lit = instancedBufferAttribute<"vec3">(glow, "vec3");
  const centre = at.xyz;
  const heading = at.w;
  const forward = vec3(sin(heading), slope, cos(heading)).normalize();

  const grow = clamp(
    cameraPosition
      .distance(centre)
      .mul(pixelAngle)
      .mul(MIN_PIXELS)
      .div(max(size.x, 0.1)),
    1,
    MAX_GROW
  );

  const material = new MeshStandardNodeMaterial({
    roughness: 0.4,
    metalness: 0.15,
    flatShading: true,
    side: DoubleSide,
  });

  const local = positionGeometry.mul(vec3(size.y, size.z, size.x)).mul(grow);
  const c = cos(heading);
  const s = sin(heading);
  material.positionNode = vec3(
    local.x.mul(c).add(local.z.mul(s)),
    local.y.add(local.z.mul(slope)),
    local.z.mul(c).sub(local.x.mul(s))
  ).add(centre);
  const part = attribute<"float">("part", "float");

  const isPart = (p: number) =>
    part.greaterThan(p - 0.5).and(part.lessThan(p + 0.5));

  const paint = pow(size.w, 2.2);
  material.colorNode = select(
    isPart(BODY),
    vec3(paint),
    select(
      isPart(BOX),
      vec3(min(paint.mul(1.1), 1)),
      select(isPart(GLASS), vec3(0.03), vec3(0.02))
    )
  );
  // With a bus followed through a tunnel, the traffic in it shows too.
  const mesh = seenUnderground(new Mesh(geometry, material));
  mesh.count = 0;
  mesh.frustumCulled = false;

  // Traffic has never cast into the cached map. Only send the small
  // subset in the live square, at real size even in the light's camera.
  const shadow = LIVE_SHADOWS ? liveInstances(geometry, 256) : null;

  if (shadow) {
    mesh.receiveShadow = true;
    mesh.add(shadow);
    geometry.addEventListener("dispose", () => shadow.dispose());
  }

  // Lights, at the front and back: seen from ahead and behind respectively.
  const lights = (
    end: 1 | -1,
    tint: Color,
    brightness: number,
    intensity: typeof lit.x
  ) => {
    const sprite = new SpriteNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });

    sprite.fog = false;

    const position = centre
      .add(forward.mul(size.x.mul(0.5 * end).mul(grow)))
      .add(vec3(0, float(LIGHT_HEIGHT).mul(grow), 0));

    sprite.positionNode = position;
    const toCamera = cameraPosition.sub(position);
    const distance = toCamera.length();

    const scale = max(
      float(LIGHT_SIZE),
      distance.mul(pixelAngle).mul(LIGHT_PIXELS)
    );

    sprite.scaleNode = scale;
    const facing = dot(forward.mul(end), toCamera.div(distance));

    const share = rowShare({
      toCamera,
      distance,
      row: forward,
      spacing: lit.z,
      size: scale,
      least: LIGHT_LEAST,
    });

    const beam =
      end === 1
        ? mix(
            float(1),
            float(ABOVE_BEAM),
            smoothstep(BEAM_TOP[0], BEAM_TOP[1], toCamera.y.div(distance))
          )
        : float(1);

    sprite.colorNode = vec3(tint.r, tint.g, tint.b)
      .mul(lampGlow(0.4).mul(intensity).mul(share).mul(brightness))
      .mul(smoothstep(-0.6, 0.3, facing).mul(beam).mul(distantDim(distance)))
      .mul(sqrt(hazeTransmittance(cameraPosition, position)));
    const object = new Sprite(sprite);
    object.count = 0;
    object.frustumCulled = false;
    object.renderOrder = 10;

    return object;
  };

  const heads = lights(1, HEAD, HEAD_BRIGHTNESS, lit.x);
  const tails = lights(-1, TAIL, TAIL_BRIGHTNESS, lit.y);

  return {
    mesh,
    heads,
    tails,
    place,
    shape,
    glow,
    capacity,
    grade,
    hills,
    shadow,
  };
}

type Fleet = ReturnType<typeof createFleet>;

const carMatrix = new Matrix4();
const carCentre = new Vector3();

function uploadFleet(fleet: Fleet, n: number) {
  const { shadow, place, shape, grade } = fleet;

  if (shadow) {
    let count = 0;

    if (liveRegion.open) {
      for (let i = 0; i < n && count < shadow.instanceMatrix.count; i++) {
        carCentre.fromBufferAttribute(place, i);
        const length = shape.getX(i);

        if (!liveRegion.includes(carCentre, length * 0.6)) continue;
        const width = shape.getY(i);
        const c = Math.cos(place.getW(i));
        const s = Math.sin(place.getW(i));
        carMatrix.set(
          c * width,
          0,
          s * length,
          carCentre.x,
          0,
          shape.getZ(i),
          grade.getX(i) * length,
          carCentre.y,
          -s * width,
          0,
          c * length,
          carCentre.z,
          0,
          0,
          0,
          1
        );
        shadow.setMatrixAt(count++, carMatrix);
      }
    }

    shadow.count = count;
    shadow.visible = count > 0;

    if (count) {
      requestLiveShadow();
      send(shadow.instanceMatrix, count);
    }
  }

  if (fleet.hills) {
    fleet.grade.clearUpdateRanges();
    fleet.grade.addUpdateRange(0, n);
    fleet.grade.needsUpdate = true;
  }

  fleet.mesh.count = n;
  fleet.heads.count = fleet.tails.count = n;
  fleet.heads.visible = fleet.tails.visible = n > 0;

  for (const [attribute, size] of [
    [fleet.place, 4],
    [fleet.shape, 4],
    [fleet.glow, 3],
  ] as const) {
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, n * size);
    attribute.needsUpdate = true;
  }
}

const eye = new Vector3();
const front: Place = { x: 0, y: 0, z: 0 };
const back: Place = { x: 0, y: 0, z: 0 };
const frustum = new Frustum();
const viewProjection = new Matrix4();
const sphere = new Sphere();
const drawn: Drawn = { road: null!, s: 0, lateral: 0, fade: 0, hint: -1 };

/**
 * How often cars are stepped, seen and unseen, s (see sim.ts): 20 and 4
 * times a second. ?off=trafficpace steps those seen every frame, as it
 * was; ?off=trafficcull steps those unseen as often as the rest, and
 * places every car to draw, in view or not.
 */
function pace() {
  const seen = switchedOff("trafficpace") ? 0 : 1 / 20;
  const cull = !switchedOff("trafficcull");
  const every: Pace = { seen, unseen: cull ? 1 / 4 : seen };

  return { pace: every, cull };
}

/** Simulated traffic, at NZTA's speeds, drawn near the camera. */
function Vehicles({
  roads,
  index,
  lights,
  time,
}: {
  roads: Roads;
  index: TileIndex;
  lights: number;
  time: Date;
}) {
  const { speeds, ready, seek } = useTraffic();
  const { holidays, ready: knowHolidays } = useHolidays(time);

  const mobile = useMemo(
    () => window.matchMedia("(pointer: coarse)").matches,
    []
  );

  const limit = mobile ? MAX_VEHICLES_MOBILE : MAX_VEHICLES;
  const { pace: every, cull } = useMemo(pace, []);

  const traffic = useMemo(
    () => new TrafficSim(roads, index, limit, every),
    [roads, index, limit, every]
  );

  const bounds = useMemo(
    () => traffic.flows.map((flow) => stretchBounds(flow.road)),
    [traffic]
  );

  useEffect(() => {
    highways.traffic = traffic;

    return () => {
      if (highways.traffic === traffic) highways.traffic = null;
    };
  }, [traffic]);

  const fleets = useMemo(
    () => [
      createFleet(createCarGeometry(), limit),
      createFleet(createTruckGeometry(), Math.ceil(limit * 0.2)),
    ],
    [limit]
  );

  const override = useMemo(overrideFromUrl, []);
  // The time of day, to the quarter hour: how busy it should be.
  const quarter = Math.floor(time.getTime() / (15 * 60_000));

  // The clock's setting the roads were filled for: jumped, they're filled
  // again once the speeds for then are in, not left to drain or fill slowly.
  const filledFor = useRef(seek);

  useEffect(() => {
    if (!ready || !knowHolidays) return;

    if (seek !== filledFor.current) {
      filledFor.current = seek;
      traffic.refill();
    }

    traffic.setConditions(
      speeds,
      override,
      new Date(quarter * 15 * 60_000),
      holidays
    );
  }, [traffic, speeds, ready, seek, override, quarter, holidays, knowHolidays]);

  useEffect(
    () => () => {
      for (const fleet of fleets) {
        fleet.mesh.geometry.dispose();
        fleet.mesh.material.dispose();
        fleet.heads.material.dispose();
        fleet.tails.material.dispose();
      }
    },
    [fleets]
  );

  useFrame(({ camera }, delta) => {
    camera.getWorldPosition(eye);
    viewProjection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    frustum.setFromProjectionMatrix(viewProjection);

    if (cull) markSeen(traffic, bounds, frustum, eye, VEHICLE_RANGE);
    traffic.step(delta);

    const range = VEHICLE_RANGE * VEHICLE_RANGE;
    const counts = [0, 0];

    for (const flow of traffic.flows) {
      const { seen } = flow;

      for (const car of flow.cars) {
        // Out of view, or too far to draw, for its whole stretch.
        if (cull && !seen[flow.section(car.s)]) continue;
        flow.drawn(car, drawn);
        const { road, s, lateral } = drawn;
        const hint = road.placeAt(s, lateral, front, drawn.hint);
        road.placeAt(s - car.length, lateral, back, hint);
        const x = (front.x + back.x) / 2;
        const y = (front.y + back.y) / 2;
        const z = (front.z + back.z) / 2;
        const dx = x - eye.x;
        const dz = z - eye.z;

        if (dx * dx + dz * dz > range) continue;
        sphere.center.set(x, y, z);
        sphere.radius = car.length * MAX_GROW;

        if (!frustum.intersectsSphere(sphere)) continue;

        const kind = car.truck ? 1 : 0;
        const fleet: Fleet = fleets[kind];
        const n = counts[kind];

        if (n >= fleet.capacity) continue;
        counts[kind]++;
        const p = fleet.place.array;
        p[n * 4] = x;
        p[n * 4 + 1] = y;
        p[n * 4 + 2] = z;
        p[n * 4 + 3] = Math.atan2(front.x - back.x, front.z - back.z);
        const fade = Math.min(Math.max(drawn.fade, 0), 1);
        const scale = fade * (2 - fade);
        const sh = fleet.shape.array;
        sh[n * 4] = car.length * scale;
        sh[n * 4 + 1] = car.width * scale;
        sh[n * 4 + 2] = car.height * scale;
        sh[n * 4 + 3] = car.tone;
        const on = lights > car.switchOn;
        const g = fleet.glow.array;
        g[n * 3] = on ? scale : 0;
        g[n * 3 + 1] = (on ? 0.45 + car.brake * 0.9 : car.brake * 0.25) * scale;
        g[n * 3 + 2] = car.spacing;
      }
    }

    fleets.forEach((fleet, kind) => {
      const n = counts[kind];
      uploadFleet(fleet, n);
    });
  });

  return (
    <>
      {fleets.map((fleet, i) => (
        <group key={i}>
          <primitive object={fleet.mesh} name="cars" />
          <primitive object={fleet.heads} name="headlights" />
          <primitive object={fleet.tails} name="tail lights" />
        </group>
      ))}
    </>
  );
}

// All visible tiles share one fleet and one pair of lamp draws.
function Streets({ lights }: { lights: number }) {
  const fleet = useMemo(() => createFleet(createCarGeometry(), 1500, true), []);

  const material = useMemo(() => {
    const m = new MeshStandardNodeMaterial({
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    });

    const mark = attribute<"vec4">("mark", "vec4");
    m.colorNode = roadColor(mark, mark.w.add(1));

    return m;
  }, []);

  const streets = useMemo(() => new StreetTiles(material), [material]);
  useEffect(() => {
    streets.load();

    return () => {
      streets.dispose();
      material.dispose();
      fleet.mesh.geometry.dispose();
      fleet.mesh.material.dispose();
      fleet.heads.material.dispose();
      fleet.tails.material.dispose();
    };
  }, [streets, material, fleet]);
  useFrame(({ camera, clock }) => {
    camera.getWorldPosition(eye);
    viewFrustum(camera, frustum);
    let n = 0;
    streets.update(eye, frustum, (drivers) => {
      n = placeCars(
        drivers,
        clock.elapsedTime,
        eye,
        frustum,
        fleet.place.array,
        fleet.shape.array,
        fleet.glow.array,
        fleet.grade.array,
        lights,
        n
      );
    });
    uploadFleet(fleet, n);
    fleet.heads.visible = n > 0 && lights > 0;
  });

  return (
    <group name="local streets">
      <primitive object={streets.group} />
      <primitive object={fleet.mesh} />
      <primitive object={fleet.heads} />
      <primitive object={fleet.tails} />
    </group>
  );
}

/**
 * Traffic on State Highways 1 and 2 through the city and up the coast and
 * the Hutt: the roads themselves, and vehicles simulated to go at the
 * speeds NZTA measures, live, queues and all. `lights` (0..1), how far
 * through lighting-up, puts their lights on for night; `time`, the scene's
 * clock, is how busy the roads should be. `?traffic=jam|free|<km/h>`
 * forces the speeds.
 */
export function Traffic({
  index,
  lights = 0,
  time,
}: {
  index: TileIndex;
  lights?: number;
  time: Date;
}) {
  const [roads, setRoads] = useState<Roads | null>(null);

  useEffect(() => {
    loadRoads(index).then(setRoads, (e) => console.error(e));
  }, [index]);

  if (!roads) return null;

  return (
    <>
      <Surfaces roads={roads} />
      {!switchedOff("streets") && <Streets lights={lights} />}
      <Vehicles roads={roads} index={index} lights={lights} time={time} />
    </>
  );
}
