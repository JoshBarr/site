import {
  HEAD as HEAD_BEAM,
  TAIL as TAIL_POOL,
  localLightsFor,
  spill,
} from "../air/localLights";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { lightsFor } from "../environment";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { WorldQuery } from "../world/sources";
import { useFrame, useThree } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  Frustum,
  InstancedBufferAttribute,
  Matrix4,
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
  mix,
  select,
  sin,
  smoothstep,
  sqrt,
  vec3,
} from "three/tsl";
import type { TileCache } from "../terrain/TileCache";
import { loadParking, type ParkedCar } from "./parking";
import { parkedCars } from "../waitangi/parking";
import { drawnAssets } from "../sceneInfo";
import { WATERFRONT_ORIGIN } from "../port/wharfPlan";
import { vehicles } from "./vehicles";
import { VERTICAL_SCALE } from "../terrain/scale";
import { TileIndex, nztmToWorld } from "../terrain/manifest";
import { devicePixelAngle, pixelAngle } from "../landmarks/common";
import { hazeTransmittance } from "../haze";
import { casterFrustum } from "../landmarks/nearShadow";
import { NEAR_SHADOW_LAYER } from "../environment";
import { vehicleSkyFor } from "./vehicleSky";
import { castersFor, type Casters } from "../landmarks/liveShadow";
import { vehicleLod } from "./vehicleLod";
import { send } from "../upload";
import { GeometryPool, PoolPiece, viewFrustum } from "../geometryPool";
import { canMultiDraw } from "../multiDraw";
import { useRenderer } from "../renderer";
import { distantDim, lampGlow, rowShare } from "../lamps";
import { ASPHALT, createRoadChunks } from "./geometry";
import { streetBuses } from "./streetQueue";
import { RampMerges } from "./merges";
import {
  StreetTiles,
  StreetOdometers,
  placeCars,
  loadStreetManifest,
  type StreetManifest,
} from "./streets";
import { roadColor } from "./markings";
import { loadRoads, Place, Roads, Carriageway } from "./roads";
import { highways } from "./shared";
import {
  DISTANT_TRAFFIC,
  NEAR_TRAFFIC,
  Drawn,
  Pace,
  placeBumpers,
  Traffic as TrafficSim,
} from "./sim";
import { overrideFromUrl } from "./speeds";
import { useTerrainHorizon } from "../terrain/horizon";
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
 * those in view drawn in batches (../geometryPool.ts; ?off=roadpool, a
 * mesh a chunk). A deck's off the ground: its shadow falls on what's under
 * it, so the decks are drawn into the near shadow map too.
 */
function Surfaces({ roads, merges }: { roads: Roads; merges: RampMerges }) {
  const horizon = useTerrainHorizon();
  const camera = useThree((state) => state.camera);
  const renderer = useRenderer();
  const { nearShadowLight } = lightsFor(renderer);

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

    material.emissiveNode = spill(undefined, true);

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
      chunks: createRoadChunks(roads, merges).map(
        (
          chunk
        ): typeof chunk & {
          built: boolean;
          ground: PoolPiece | null;
          decks: PoolPiece | null;
        } => ({ ...chunk, built: false, ground: null, decks: null })
      ),
    };
  }, [roads, merges, renderer]);

  useEffect(
    () => () => {
      pool.dispose();
      material.dispose();
    },
    [pool, material]
  );

  useFrame(() => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    viewFrustum(camera, roadView);
    casterFrustum(nearShadowLight, roadShadow);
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

          if (
            ground &&
            roadView.intersectsBox(ground.box) &&
            !horizon?.hidesBox(ground.box, eye)
          ) {
            pool.draw(ground, SEEN);
          }

          if (
            decks &&
            roadView.intersectsBox(decks.box) &&
            !horizon?.hidesBox(decks.box, eye)
          ) {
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
  }, VISIBILITY_PRIORITY);

  return <primitive object={pool.object} />;
}

const roadView = new Frustum();
const roadShadow = new Frustum();

// Local streets and highways share mesh batches and lamp draws.
function createFleet(capacity: number, casters: Casters) {
  const lod = vehicleLod(capacity, casters);
  const models = new Uint8Array(capacity);
  const bank = new Float32Array(capacity);
  const travel = new Float32Array(capacity);
  const grade = new InstancedBufferAttribute(new Float32Array(capacity), 1);
  const slope = instancedBufferAttribute<"float">(grade, "float");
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

    // After the body draw, shape.w carries the signed offset of a
    // resolved pair. Stand just clear of the bumper to avoid clipping.
    const side = vec3(cos(heading), 0, sin(heading).negate());

    const position = centre
      .add(forward.mul(size.x.mul(0.5).add(0.1).mul(end).mul(grow)))
      .add(side.mul(size.w))
      .add(vec3(0, float(LIGHT_HEIGHT).mul(grow), 0));

    // Pull the disc a few centimetres along the sight line at close
    // range. Its lower edge can otherwise disappear inside a grille.
    sprite.positionNode = position.add(
      cameraPosition.sub(position).normalize().mul(0.075)
    );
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
    lod,
    models,
    bank,
    travel,
    opacity: new Float32Array(capacity),
    tunnel: new Uint8Array(capacity),
    distant: {
      frame: 0,
      until: -1,
      view: new Matrix4(),
      version: -1,
      angle: 0,
      count: 0,
      lit: 0,
      refreshed: false,
      heads: 0,
    },
    odometers: new StreetOdometers(travel),
    heads,
    tails,
    place,
    shape,
    glow,
    capacity,
    grade,
  };
}

type Fleet = ReturnType<typeof createFleet>;

// Parked cars share traffic's instancing, shadows and mesh LODs. They
// never enter the driving simulation or its queues, lights and odometers.
function parkCar(
  fleet: Fleet,
  i: number,
  { x, y, z, heading, grade, bank = 0, model, tone, opacity = 1 }: ParkedCar
) {
  const { length, width, height } = vehicles[model];
  fleet.place.setXYZW(i, x, y, z, heading);
  fleet.shape.setXYZW(i, length, width, height, tone);
  fleet.models[i] = model;
  fleet.grade.setX(i, grade);
  fleet.opacity[i] = opacity;
  fleet.bank[i] = bank;
  fleet.travel[i] = 0;
  fleet.glow.setXYZ(i, 0, 0, 0);
}

function waterfrontParking(index: TileIndex, cache: TileCache | null) {
  const [east, south] = nztmToWorld(index.manifest, ...WATERFRONT_ORIGIN);
  const bounds = new Sphere(new Vector3(east + 398, 3, south + 600), 155);
  let cars: ReturnType<typeof parkedCars> | undefined;

  return (fleet: Fleet, count: number) => {
    if (
      !cache ||
      bounds.distanceToPoint(eye) * pixelAngle.value > 1.6 ||
      !frustum.intersectsSphere(bounds)
    )
      return count;

    if (!cars) {
      // Wait for the same two fine terrain tiles used by the paving.
      if (
        cache.levelAt(east + 440, south + 640) < index.maxLevel ||
        cache.levelAt(east + 554, south + 640) < index.maxLevel
      )
        return count;

      let ready = true;

      const placed = parkedCars((x, z) => {
        const h = cache.heightAt(east + x, south + z, index.maxLevel);

        if (h === undefined) ready = false;

        return (h ?? 0) * VERTICAL_SCALE;
      });

      if (!ready) return count;

      for (const car of placed) {
        car.x += east;
        car.z += south;
      }

      cars = placed;
    }

    sphere.radius = 3;

    for (const car of cars) {
      if (count >= fleet.capacity) break;
      sphere.center.set(car.x, car.y, car.z);

      if (frustum.intersectsSphere(sphere)) parkCar(fleet, count++, car);
    }

    return count;
  };
}

function uploadFleet(
  fleet: Fleet,
  n: number,
  distant = false,
  firstParked = n
) {
  const saved = fleet.distant;
  const start = distant ? 0 : saved.count;
  const { lod, models, bank, place, shape, grade, glow } = fleet;

  const probe = lod.draw(
    n,
    eye,
    place,
    shape,
    grade,
    models,
    bank,
    fleet.travel,
    fleet.opacity,
    fleet.tunnel,
    frustum,
    distant ? "distant" : "near",
    start,
    firstParked
  );

  if (probe >= 0) probePosition.fromBufferAttribute(place, probe);

  // Body transforms and the reflection probe have consumed these arrays.
  // Pack the remaining sprite data in place. In daylight only braking
  // vehicles need a tail light, and most frames need no headlight draw.
  let lit = distant ? 0 : saved.lit,
    heads = distant ? 0 : saved.heads;

  for (let i = start; i < n; i++) {
    if (glow.getX(i) > 0) heads = lit + 1;
    else if (glow.getY(i) < 0.001) continue;

    if (i !== lit) {
      place.copyAt(lit, place, i);
      shape.copyAt(lit, shape, i);
      grade.copyAt(lit, grade, i);
      glow.copyAt(lit, glow, i);
    }

    shape.setW(lit, 0);
    lit++;
  }

  if (distant) {
    saved.count = n;
    saved.lit = lit;
    saved.heads = heads;
    saved.refreshed = true;

    return false;
  }

  // Split just the nearby sprite records in spare slots. Preserve
  // the cached distant prefix and the single light's energy as the pair
  // merges. A full buffer falls back to a single central light.
  const single = lit;

  for (let i = saved.lit; i < single && lit < fleet.capacity; i++) {
    const d2 =
      (place.getX(i) - eye.x) ** 2 +
      (place.getZ(i) - eye.z) ** 2 +
      (place.getY(i) - eye.y) ** 2;

    if (d2 >= 150 ** 2) continue;
    const resolve = Math.min(1, (150 - Math.sqrt(d2)) / 55);
    const offset = shape.getY(i) * 0.36 * resolve;
    shape.setW(i, offset);
    const intensity = 0.5 + 0.34 * resolve;
    glow.setXY(i, glow.getX(i) * intensity, glow.getY(i) * intensity);
    place.copyAt(lit, place, i);
    shape.copyAt(lit, shape, i);
    shape.setW(lit, -offset);
    grade.copyAt(lit, grade, i);
    glow.copyAt(lit, glow, i);
    lit++;

    if (glow.getX(i) > 0) heads = lit;
  }

  fleet.heads.count = heads;
  fleet.tails.count = lit;
  fleet.heads.visible = heads > 0;
  fleet.tails.visible = lit > 0;

  for (const attribute of [place, shape, grade, glow])
    send(attribute, lit, saved.refreshed ? 0 : saved.lit);
  saved.refreshed = false;

  return probe >= 0;
}

function roadSurface(road: Carriageway, s: number, hint: number) {
  const i = road.locate(s, hint);

  const t = Math.max(
    0,
    Math.min(1, (s - road.s[i]) / (road.s[i + 1] - road.s[i] || 1))
  );

  return road.y[i] + (road.y[i + 1] - road.y[i]) * t;
}

const eye = new Vector3();
const probePosition = new Vector3();
const front: Place = { x: 0, y: 0, z: 0 };
const back: Place = { x: 0, y: 0, z: 0 };
const frustum = new Frustum();
const viewProjection = new Matrix4();
const sphere = new Sphere();

const drawn: Drawn = {
  travel: 0,
  road: null!,
  s: 0,
  lateral: 0,
  rearLateral: 0,
  fade: 0,
  hint: -1,
};

function placeHighways(
  fleet: Fleet,
  traffic: TrafficSim,
  streets: StreetTiles | null,
  lights: number,
  distant: boolean,
  time: number
) {
  const range = VEHICLE_RANGE * VEHICLE_RANGE;
  const saved = fleet.distant;
  let count = distant ? 0 : saved.count;
  const level = distant ? DISTANT_TRAFFIC : NEAR_TRAFFIC;

  for (const flow of traffic.flows) {
    for (const { first, last } of flow.visibleRanges(level)) {
      for (let i = first; i < last; i++) {
        const car = flow.cars[i];

        if (!distant && car.distantFrame === saved.frame) continue;
        flow.drawn(car, drawn);
        const { road, s } = drawn;
        const hint = placeBumpers(drawn, car.length, front, back);
        const x = (front.x + back.x) / 2;
        const y = (front.y + back.y) / 2;
        const z = (front.z + back.z) / 2;
        const dx = x - eye.x;
        const dz = z - eye.z;

        if (dx * dx + dz * dz > range) continue;
        sphere.center.set(x, y, z);
        sphere.radius =
          lights > 0 && dx * dx + dz * dz < 150 ** 2
            ? Math.max(40, car.length * MAX_GROW)
            : car.length * MAX_GROW;

        if (!frustum.intersectsSphere(sphere)) continue;

        if (count >= fleet.capacity) return count;

        if (distant) {
          // A driver crossing into a nearby section must appear only once.
          car.distantFrame = saved.frame;
          const metres = Math.sqrt(dx * dx + dz * dz) * pixelAngle.value;
          saved.until = Math.min(
            saved.until,
            time + (0.3 * metres) / Math.max(1, car.v)
          );
        }

        const n = count++;
        fleet.models[n] = car.model;
        fleet.travel[n] = drawn.travel;
        fleet.bank[n] = 0;
        const forwardX = front.x - back.x;
        const forwardZ = front.z - back.z;
        const run = Math.sqrt(forwardX * forwardX + forwardZ * forwardZ);
        fleet.grade.setX(n, (front.y - back.y) / Math.max(0.1, run));
        const p = fleet.place.array;
        p[n * 4] = x;
        // A chord between bumpers can run beneath a crest.
        p[n * 4 + 1] =
          Math.max(y, roadSurface(road, s - car.length / 2, hint)) + 0.018;
        p[n * 4 + 2] = z;
        p[n * 4 + 3] = Math.atan2(forwardX, forwardZ);
        const fade = Math.min(Math.max(drawn.fade, 0), 1);
        const opacity = fade * (2 - fade);
        fleet.opacity[n] = opacity;
        fleet.tunnel[n] = road.flags[hint] & traffic.roads.flags.tunnel;

        if (
          !distant &&
          streets &&
          opacity > 0 &&
          dx * dx + dz * dz < 2040 ** 2
        ) {
          const d = run || 1;
          streets.queue.traffic.add(
            NaN,
            x,
            y,
            z,
            forwardX / d,
            forwardZ / d,
            car.length,
            car.width
          );
        }

        const sh = fleet.shape.array;
        sh[n * 4] = car.length;
        sh[n * 4 + 1] = car.width;
        sh[n * 4 + 2] = car.height;
        sh[n * 4 + 3] = car.tone;
        const on = lights > car.switchOn;
        const g = fleet.glow.array;
        g[n * 3] = on ? opacity : 0;
        g[n * 3 + 1] =
          (on ? 0.45 + car.brake * 0.9 : car.brake * 0.25) * opacity;
        g[n * 3 + 2] = car.spacing;
      }
    }
  }

  return count;
}

/**
 * Nearby drivers step 20 times a second, distant and hidden ones four.
 * ?off=trafficpace steps nearby drivers every frame. ?off=trafficcull
 * gives every driver the nearby cadence and places the whole fleet.
 */
function pace() {
  const seen = switchedOff("trafficpace") ? 0 : 1 / 20;
  const cull = !switchedOff("trafficcull");
  const every: Pace = { seen, unseen: cull ? 1 / 4 : seen };

  return { pace: every, cull };
}

/** Simulated traffic, at NZTA's speeds, drawn near the camera. */
function Vehicles({
  manifest,
  merges,
  cache,
  roads,
  index,
  lights,
  time,
}: {
  roads: Roads;
  manifest: StreetManifest | null;
  merges: RampMerges;
  index: TileIndex;
  cache: TileCache | null;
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

  const horizon = useTerrainHorizon();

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

  const renderer = useRenderer();
  const vehicleSky = vehicleSkyFor(renderer);

  const fleet = useMemo(
    () => createFleet(limit + 1500, castersFor(renderer)),
    [limit, renderer]
  );

  const park = useMemo(() => waterfrontParking(index, cache), [index, cache]);
  const streets = useStreets(manifest, merges);
  const world = useContext(WorldQuery);

  const parking = useRef<Awaited<ReturnType<typeof loadParking>> | null>(null);

  useEffect(() => {
    if (switchedOff("parking")) return;
    const controller = new AbortController();
    const { signal } = controller;
    loadParking(signal).then(
      (draw) => {
        if (!signal.aborted) parking.current = draw;
      },
      (e) => {
        if (!signal.aborted) console.error(e);
      }
    );

    return () => controller.abort();
  }, []);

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
      fleet.distant.until = -1;
      traffic.refill();
    }

    traffic.setConditions(
      speeds,
      override,
      new Date(quarter * 15 * 60_000),
      holidays
    );
  }, [
    fleet,
    traffic,
    speeds,
    ready,
    seek,
    override,
    quarter,
    holidays,
    knowHolidays,
  ]);

  useEffect(() => {
    return () => {
      fleet.lod.dispose();
      fleet.heads.material.dispose();
      fleet.tails.material.dispose();
    };
  }, [fleet]);

  useFrame(({ camera, clock }, delta) => {
    eye.setFromMatrixPosition(camera.matrixWorld);
    viewProjection.multiplyMatrices(
      camera.projectionMatrix,
      camera.matrixWorldInverse
    );
    frustum.setFromProjectionMatrix(
      viewProjection,
      camera.coordinateSystem,
      camera.reversedDepth
    );

    if (cull) {
      // At this scale a six-metre car is under nine pixels. Keep the
      // near cadence around all intersections with local traffic.
      const fullRate = Math.max(2100, 6 / (9 * pixelAngle.value));
      markSeen(traffic, bounds, frustum, eye, VEHICLE_RANGE, horizon, fullRate);
    }

    traffic.step(delta);
    streets?.queue.begin(clock.elapsedTime, streetBuses, eye.x, eye.z);

    const saved = fleet.distant;
    const time = clock.elapsedTime;

    // Only stretches beyond all local interactions qualify. The closest
    // fast vehicle sets the refresh rate, capped at 100 ms in a queue.
    if (
      cull &&
      (time >= saved.until ||
        !saved.view.equals(viewProjection) ||
        saved.version !== (horizon?.version ?? 0) ||
        saved.angle !== pixelAngle.value)
    ) {
      saved.view.copy(viewProjection);
      saved.version = horizon?.version ?? 0;
      saved.angle = pixelAngle.value;
      saved.frame++;
      saved.until = time + 0.1;

      const far = placeHighways(fleet, traffic, streets, lights, true, time);

      uploadFleet(fleet, far, true);
    }

    let count = placeHighways(fleet, traffic, streets, lights, false, time);

    const highwaysCount = count;
    fleet.odometers.begin();
    streets?.update(eye, frustum, clock.elapsedTime, (drivers) => {
      count = placeCars(
        drivers,
        clock.elapsedTime,
        eye,
        frustum,
        fleet.place.array,
        fleet.shape.array,
        fleet.glow.array,
        fleet.grade.array,
        lights,
        count,
        fleet.models,
        fleet.bank,
        streets.surface,
        streets.queue,
        fleet.odometers,
        fleet.opacity
      );
    });
    // Read the bumper poses before uploadFleet compacts the sprite data.
    // Parked and distant vehicles never enter the near light grid.
    const { grid } = localLightsFor(renderer);

    if (grid.enabled && !switchedOff("beams")) {
      const { place, shape, glow, grade } = fleet;

      for (let i = saved.count; i < count; i++) {
        const head = glow.getX(i);
        const tail = glow.getY(i);

        if (head + tail <= 0) continue;

        const x = place.getX(i),
          y = place.getY(i),
          z = place.getZ(i);

        if ((x - eye.x) ** 2 + (z - eye.z) ** 2 + (y - eye.y) ** 2 > 150 ** 2)
          continue;

        const dx = Math.sin(place.getW(i)),
          dz = Math.cos(place.getW(i));

        const slope = grade.getX(i);
        const half = (shape.getX(i) * 0.5) / Math.sqrt(1 + slope * slope);
        grid.add(
          HEAD_BEAM,
          x + dx * half,
          y + LIGHT_HEIGHT + slope * half,
          z + dz * half,
          dx,
          dz,
          slope,
          head
        );
        grid.add(
          TAIL_POOL,
          x - dx * half,
          y + LIGHT_HEIGHT - slope * half,
          z - dz * half,
          -dx,
          -dz,
          -slope,
          tail * 0.72
        );
      }
    }

    const firstParked = count;
    count = park(fleet, count);

    parking.current?.(eye, frustum, devicePixelAngle.value, (car) => {
      if (count < fleet.capacity) parkCar(fleet, count++, car);
    });

    // Only vehicle lights use these blockers. An overview can have
    // thousands of visible cars without a single nearby beam.
    if (grid.moving && grid.occlusion) {
      const { place, shape, grade } = fleet;

      for (let i = saved.count; i < count; i++) {
        const x = place.getX(i),
          y = place.getY(i),
          z = place.getZ(i);

        if ((x - eye.x) ** 2 + (y - eye.y) ** 2 + (z - eye.z) ** 2 > 165 ** 2)
          continue;
        const slope = grade.getX(i);
        grid.cars.vehicle(
          x,
          y,
          z,
          Math.sin(place.getW(i)),
          Math.cos(place.getW(i)),
          (shape.getX(i) * 0.5) / Math.sqrt(1 + slope * slope),
          shape.getY(i),
          shape.getZ(i),
          slope
        );
      }
    }

    if (world)
      world.traffic = {
        streets,
        places: fleet.place.array,
        first: highwaysCount,
        end: count,
      };
    drawnAssets.Cars = count;
    fleet.tunnel.fill(0, highwaysCount, count);
    const hasProbe = uploadFleet(fleet, count, false, firstParked);

    if (cache && hasProbe) {
      vehicleSky.capture(
        probePosition.x,
        probePosition.y + 1.25,
        probePosition.z,
        clock.elapsedTime,
        cache
      );
    }
  }, VISIBILITY_PRIORITY);

  return (
    <group name="traffic">
      {streets && <primitive object={streets.group} name="local streets" />}
      <primitive object={fleet.lod.group} name="cars" />
      <primitive object={fleet.heads} name="headlights" />
      <primitive object={fleet.tails} name="tail lights" />
    </group>
  );
}

function useStreets(manifest: StreetManifest | null, merges: RampMerges) {
  const material = useMemo(() => {
    const m = new MeshStandardNodeMaterial({
      roughness: 0.94,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    });

    const mark = attribute<"vec4">("mark", "vec4");
    // Street structures use the same neutral concrete as the viaducts.
    m.colorNode = select(
      mark.w.lessThan(-1.5),
      vec3(CONCRETE_TONE.r, CONCRETE_TONE.g, CONCRETE_TONE.b),
      roadColor(mark, mark.w.add(1))
    );

    m.emissiveNode = spill(undefined, true);

    return m;
  }, []);

  const streets = useMemo(
    () => (manifest ? new StreetTiles(material, manifest, merges) : null),
    [material, manifest, merges]
  );

  useEffect(() => {
    return () => {
      streets?.dispose();
      material.dispose();
    };
  }, [streets, material]);

  return streets;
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
  cache,
  index,
  lights = 0,
  time,
}: {
  index: TileIndex;
  cache: TileCache | null;
  lights?: number;
  time: Date;
}) {
  const [network, setNetwork] = useState<{
    roads: Roads;
    manifest: StreetManifest | null;
    merges: RampMerges;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const streets = switchedOff("streets")
      ? null
      : loadStreetManifest(signal).catch((e) => {
          if (!signal.aborted) console.error(e);

          return null;
        });

    Promise.all([loadRoads(index), streets]).then(
      ([roads, manifest]) => {
        if (!signal.aborted)
          setNetwork({
            roads,
            manifest,
            merges: new RampMerges(roads, manifest?.merges ?? []),
          });
      },
      (e) => console.error(e)
    );

    return () => controller.abort();
  }, [index]);

  if (!network) return null;
  const { roads, manifest, merges } = network;

  return (
    <>
      <Surfaces roads={roads} merges={merges} />
      <Vehicles
        manifest={manifest}
        merges={merges}
        cache={cache}
        roads={roads}
        index={index}
        lights={lights}
        time={time}
      />
    </>
  );
}
