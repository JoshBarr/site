import { VISIBILITY_PRIORITY } from "../frameOrder";
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  AdditiveBlending,
  Color,
  Euler,
  Frustum,
  Group,
  InstancedBufferAttribute,
  InstancedInterleavedBuffer,
  InstancedMesh,
  InterleavedBufferAttribute,
  type Material,
  Matrix4,
  type Mesh,
  MeshStandardNodeMaterial,
  NormalBlending,
  Quaternion,
  Sphere,
  Sprite,
  SpriteNodeMaterial,
  TextureLoader,
  type Texture,
  Vector3,
} from "three/webgpu";
import {
  abs,
  attribute,
  cameraPosition,
  exp,
  float,
  instancedBufferAttribute,
  max,
  mix,
  positionGeometry,
  select,
  smoothstep,
  sqrt,
  uniform,
  uv,
  varying,
  vec3,
} from "three/tsl";
import { LineSegments2 } from "three/examples/jsm/lines/webgpu/LineSegments2.js";
import { LineSegmentsGeometry } from "three/examples/jsm/lines/LineSegmentsGeometry.js";
import { nztmToWorld, TileIndex } from "../terrain/manifest";
import { pixelAngle } from "../landmarks/common";
import { hazeTransmittance } from "../haze";
import { TrailMaterial } from "../trailMaterial";
import {
  OceanConditions,
  peakPeriod,
  significantHeight,
} from "../ocean/spectrum";
import {
  createBlockGeometry,
  createHullGeometry,
  createWakeGeometry,
} from "./geometry";
import { TRAIL, TRAIL_GAP, UNDER_WAY } from "../../../lib/vessels";
import { useVessels } from "./useVessels";
import { sceneNow, useSeek } from "../clock";
import { useShore } from "./shore";
import { hullFor } from "./hulls";
import { withResidentVessels } from "../../../city/maritime";
import {
  createShipModel,
  Point,
  shipLevel,
  shipThresholds,
  modelKey,
  type ShipSpec,
} from "./models";
import { FERRY_PAINT } from "./ferryPaint";
import { shipMaterial } from "./shipMaterial";
import { createModelMaterial, HIDDEN } from "../models/lod";
import { createShipCards } from "./shipCards";
import { blank, precompileHidden, standIn } from "../pipelines";
import { send } from "../upload";
import { viewFrustum } from "../geometryPool";
import { switchedOff } from "../stats";
import { PreparedModels } from "../assets/PreparedModels";
import { Moored, type Boat } from "./Moored";
import { LIVE_SHADOW_LAYER, NEAR_SHADOW_LAYER, seaLevel } from "../environment";
import { useRenderer } from "../renderer";
import { castersFor } from "../landmarks/liveShadow";
import { castsNearShadow } from "../landmarks/nearShadow";
import {
  Candidate,
  followed,
  publish,
  useFollowCandidates,
  useFollowSpots,
} from "../follow/store";

const MAX_VESSELS = 256;

/**
 * Faster than this, m/s (about 2 kn), a ship's under way for following: at
 * anchor, they swing about it at up to a knot or so.
 */
const FOLLOW_UNDER_WAY = 1;

/** m/s in a knot. */
const KNOT = 1852 / 3600;

/** Superstructure and deck cargo. */
const MAX_PARTS_PER_VESSEL = 2;

/**
 * Carry on along the last course for at most this long, seconds. The feed
 * relays only a report every few minutes per ship around Wellington.
 */
const MAX_DEAD_RECKONING = 300;

/** Seconds to ease onto a new report rather than jump. */
const SETTLE = 5;

/** Further off than this (m), a new report is a jump, not a correction. */
const SNAP = 1500;

/**
 * Metres between a hull and the shore, past half its beam: fenders, and the
 * shore's own few metres of doubt.
 */
const BERTH_GAP = 2;

/** Wake length per m/s of speed. */
const WAKE_SECONDS = 25;

/** How much of the waves' heave and slope a small boat takes on: slightly. */
const BOB = 0.35;
const G = 9.81;

/** Masthead, sidelights and stern light under way; an anchor light moored. */
const LIGHTS_PER_VESSEL = 4;
const MAX_LIGHTS = MAX_VESSELS * LIGHTS_PER_VESSEL;

/** Smallest light, metres; most are bigger on screen, see MIN_PIXELS. */
const LIGHT_SIZE = 1;

/** Small: a couple of bright pixels at range. */
const LIGHT_PIXELS = 8;

/**
 * A moored boat's all-round light is a dim one, and marinas are full of
 * them: at full strength they piled up into blooms bigger than any house.
 */
const ANCHOR_LIGHT = 0.15;

/** Sidelights show from dead ahead to 22.5° abaft the beam; the stern the rest. */
const SIDELIGHT_ARC = (112.5 * Math.PI) / 180;

/** Arcs blend over this, so a light doesn't pop as the camera crosses. */
const ARC_BLEND = (4 * Math.PI) / 180;

const NAV_RED = new Color(1, 0.07, 0.03);
const NAV_GREEN = new Color(0.1, 1, 0.35);
const NAV_WHITE = new Color(1, 0.95, 0.85);

/** Light blue, against the scene's greys: it's data, not part of the view. */
const TRAIL_COLOR = new Color(0.35, 0.7, 1);

/** As strong as an aircraft's. */
const TRAIL_OPACITY = 0.35;

/** Pixels. */
const TRAIL_WIDTH = 2;
const MAX_TRAIL_SEGMENTS = 4096;

/** Above the sea, metres, clear of its waves. */
const TRAIL_HEIGHT = 1;

/**
 * Behind a ship, its trail is whole for this many seconds, then fades out,
 * the oldest first, until it's gone at TRAIL: like an aircraft's, but slower,
 * as ships are.
 */
const TAIL_HOLD = 2 * 60;
const TAIL_FADE = TRAIL / 1000 - TAIL_HOLD;

/** Time of a trail's end at the ship, seconds: always now. */
const FUTURE = 1e9;

/**
 * Detailed models built in a frame, at most, so a harbour full of boats
 * coming into view isn't built all at once.
 */
const BUILDS_PER_FRAME = 1;

/** Where a ship is drawn: eased from report to report. */
interface Track {
  time: number;
  x: number;
  z: number;
  heading: number;
  /** Heading it was last given, for reports without one. */
  reported: number;
  /**
   * Whether it's ever been given a heading. Until then which way the hull
   * lies from the antenna is a guess, so it's centred on the antenna.
   */
  headed: boolean;
  /** Drawn minus reported, decaying to nothing. */
  error: [number, number, number];
}

const wrap = (angle: number) =>
  angle - 2 * Math.PI * Math.round(angle / (2 * Math.PI));

const radians = (degrees: number) => (degrees * Math.PI) / 180;

function colorAttribute(count: number) {
  const attribute = new InstancedBufferAttribute(
    new Float32Array(count * 3),
    3
  );

  return attribute;
}

function createMeshes() {
  const hullColors = colorAttribute(MAX_VESSELS);
  const deckColors = colorAttribute(MAX_VESSELS);
  const hullMaterial = new MeshStandardNodeMaterial({ roughness: 0.7 });
  hullMaterial.colorNode = mix(
    instancedBufferAttribute<"vec3">(hullColors, "vec3"),
    instancedBufferAttribute<"vec3">(deckColors, "vec3"),
    attribute<"float">("deck", "float")
  );

  const hulls = new InstancedMesh(
    createHullGeometry(),
    hullMaterial,
    MAX_VESSELS
  );

  const partColors = colorAttribute(MAX_VESSELS * MAX_PARTS_PER_VESSEL);
  const partMaterial = new MeshStandardNodeMaterial({ roughness: 0.6 });
  partMaterial.colorNode = instancedBufferAttribute<"vec3">(partColors, "vec3");

  const parts = new InstancedMesh(
    createBlockGeometry(),
    partMaterial,
    MAX_VESSELS * MAX_PARTS_PER_VESSEL
  );

  // Foam fading out behind and to the sides.
  const wakeMaterial = new MeshStandardNodeMaterial({
    roughness: 0.9,
    transparent: true,
    depthWrite: false,
  });

  const along = uv().y;
  const across = abs(uv().x.mul(2).sub(1));
  wakeMaterial.colorNode = vec3(0.94);
  wakeMaterial.opacityNode = float(1)
    .sub(along)
    .pow(2)
    .mul(float(1).sub(across.mul(across)))
    .mul(0.55);

  const wakes = new InstancedMesh(
    createWakeGeometry(),
    wakeMaterial,
    MAX_VESSELS
  );

  // Over the sea, which draws after the terrain.
  wakes.renderOrder = 2;

  for (const mesh of [hulls, parts, wakes]) {
    // Instances move every frame; their bounds would always be stale.
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.count = 0;
  }

  return { hulls, parts, wakes, hullColors, deckColors, partColors };
}

interface Detailed {
  /** What it was built for: rebuilt if the ship's size or name changes. */
  key: string;
  mesh: InstancedMesh;
  low?: ReturnType<typeof createShipModel>;
  full?: ReturnType<typeof createShipModel>;
}

/**
 * Ships drawn in detail, built as they first come close and kept while
 * they're in the harbour: each its own mesh, as each is its own shape.
 */
function createDetailed() {
  const group = new Group();
  const { material, lit } = createModelMaterial({ roughness: 0.6 });
  const closeMaterial = shipMaterial(lit);
  let paintOf: Texture | undefined;
  let painted: Record<"near" | "far", MeshStandardNodeMaterial> | undefined;

  // Each with its shader built before the first ship's near enough for it.
  // All but the low models have a finish; only the ferries are painted.
  const standIns: Mesh[] = [];

  const readyFor = (of: Material, finish: boolean, uv = false) => {
    const mesh = standIn(
      of,
      {
        position: blank(3),
        normal: blank(3),
        color: blank(3),
        glow: blank(3),
        ...(finish && { finish: blank(3) }),
        ...(uv && { uv: blank(2) }),
      },
      true
    );

    standIns.push(mesh);
    group.add(mesh);
  };

  readyFor(material, false);
  readyFor(material, true);
  readyFor(closeMaterial, true);

  function ferryMaterial(close: boolean) {
    if (!painted) {
      const paint = new TextureLoader().load(FERRY_PAINT);
      painted = {
        near: shipMaterial(lit, paint, true),
        far: shipMaterial(lit, paint, false),
      };
      paintOf = paint;
      readyFor(painted.far, false, true);
      readyFor(painted.far, true, true);
      readyFor(painted.near, true, true);
    }

    return close ? painted.near : painted.far;
  }

  const models = new Map<number, Detailed>();

  /** A ship's model, if it's built or there's time this frame to build it. */
  const get = (
    spec: ShipSpec,
    budget: { builds: number } | null,
    level: ReturnType<typeof shipLevel>
  ) => {
    const key = modelKey(spec);
    let model = models.get(spec.mmsi);

    if (model && model.key !== key) {
      remove(spec.mmsi);
      model = undefined;
    }

    const tier = level === "Close" || level === "Medium" ? "full" : "low";
    let shape = model?.[tier];

    // Keep a loaded mesh on screen while the next tier is queued.
    if (!shape && budget && budget.builds > 0) {
      budget.builds--;
      shape = createShipModel(spec, tier === "low");

      if (!model) {
        const mesh = new InstancedMesh(shape.geometry, material, 1);
        mesh.name = spec.name ?? String(spec.mmsi);
        mesh.frustumCulled = false;
        mesh.visible = false;
        castsNearShadow(mesh);
        group.add(mesh);
        model = { key, mesh };
        models.set(spec.mmsi, model);
      }

      model[tier] = shape;
    }

    shape ??= model?.low ?? model?.full;

    if (!model || !shape) return null;
    const close = level === "Close" && shape === model.full;
    model.mesh.geometry = shape.geometry;
    model.mesh.material = shape.geometry.attributes.uv
      ? ferryMaterial(close)
      : close
        ? closeMaterial
        : material;
    shape.geometry.setDrawRange(0, close ? Infinity : shape.mediumCount);

    return { mesh: model.mesh, lights: shape.lights };
  };

  const remove = (mmsi: number) => {
    const model = models.get(mmsi);

    if (!model) return;
    group.remove(model.mesh);
    model.low?.geometry.dispose();
    model.full?.geometry.dispose();
    model.mesh.dispose();
    models.delete(mmsi);
  };

  /** Forgets ships no longer in the harbour. */
  const keep = (present: Set<number>) => {
    for (const mmsi of models.keys()) {
      if (!present.has(mmsi)) remove(mmsi);
    }
  };

  const dispose = () => {
    keep(new Set());

    for (const mesh of standIns) mesh.geometry.dispose();
    painted?.near.dispose();
    painted?.far.dispose();
    painted = undefined;
    paintOf?.dispose();
    paintOf = undefined;
    closeMaterial.dispose();
    material.dispose();
  };

  return { group, models, lit, get, keep, dispose };
}

/** Seconds since the scene clock's epoch (../clock.ts). */
const trailNow = uniform(0);

/** Fat line segments, each end with its time, so it can fade with age. */
function createTrailLines(count: number, material: TrailMaterial) {
  const geometry = new LineSegmentsGeometry();

  const segments = new InstancedInterleavedBuffer(
    new Float32Array(count * 6),
    6,
    1
  );

  geometry.setAttribute(
    "instanceStart",
    new InterleavedBufferAttribute(segments, 3, 0)
  );
  geometry.setAttribute(
    "instanceEnd",
    new InterleavedBufferAttribute(segments, 3, 3)
  );

  const times = new InstancedInterleavedBuffer(
    new Float32Array(count * 2),
    2,
    1
  );

  geometry.setAttribute(
    "instanceTimeStart",
    new InterleavedBufferAttribute(times, 1, 0)
  );
  geometry.setAttribute(
    "instanceTimeEnd",
    new InterleavedBufferAttribute(times, 1, 1)
  );
  geometry.instanceCount = 0;
  const lines = new LineSegments2(geometry, material);
  lines.frustumCulled = false;
  // After the sea (1) and wakes (2).
  lines.renderOrder = 3;

  return { lines, segments, times };
}

/**
 * Where ships under way have been: the reports, which change only when
 * they're polled, and from the latest report to where each ship is drawn,
 * which changes every frame.
 */
function createTrails() {
  const material = new TrailMaterial({
    color: TRAIL_COLOR,
    linewidth: TRAIL_WIDTH,
    worldUnits: false,
    transparent: true,
    depthWrite: false,
  });

  material.blending = NormalBlending;
  material.alphaToCoverage = false;
  // Its fog would be the template quad's, not the line's: hazed below.
  material.fog = false;

  // The template quad's y is below 0.5 at a segment's start, above at its end.
  const end = <T extends "float" | "vec3">(
    type: T,
    start: string,
    end: string
  ) =>
    select(
      positionGeometry.y.lessThan(0.5),
      attribute<T>(start, type),
      attribute<T>(end, type)
    );

  const at = varying(end("float", "instanceTimeStart", "instanceTimeEnd"));

  const seen = varying(
    hazeTransmittance(
      cameraPosition,
      end("vec3", "instanceStart", "instanceEnd")
    )
  );

  material.opacityNode = float(1)
    .sub(smoothstep(TAIL_HOLD, TAIL_HOLD + TAIL_FADE, trailNow.sub(at)))
    .mul(TRAIL_OPACITY)
    .mul(seen);

  return {
    material,
    past: createTrailLines(MAX_TRAIL_SEGMENTS, material),
    heads: createTrailLines(MAX_VESSELS, material),
  };
}

/** Navigation lights, as glowing sprites like the aircraft's. Steady. */
function createLights() {
  const light = new InstancedBufferAttribute(
    new Float32Array(MAX_LIGHTS * 4),
    4
  );

  const tint = new InstancedBufferAttribute(
    new Float32Array(MAX_LIGHTS * 3),
    3
  );

  const at = instancedBufferAttribute<"vec4">(light, "vec4");
  const position = at.xyz;

  const material = new SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });

  material.fog = false;
  material.positionNode = position;
  material.scaleNode = max(
    float(LIGHT_SIZE),
    cameraPosition.distance(position).mul(pixelAngle).mul(LIGHT_PIXELS)
  );
  const r = uv().sub(0.5).length().mul(2);
  // A hot core in a soft halo, as the obstruction lights.
  const glow = exp(r.mul(r).mul(-40)).add(exp(r.mul(-4.5)).mul(0.4));
  const edge = float(1).sub(smoothstep(0.85, 1, r));
  material.colorNode = instancedBufferAttribute<"vec3">(tint, "vec3")
    .mul(glow.mul(edge).mul(at.w).mul(3))
    .mul(sqrt(hazeTransmittance(cameraPosition, position)));

  const sprite = new Sprite(material);
  sprite.count = 0;
  sprite.frustumCulled = false;
  sprite.renderOrder = 10;

  return { sprite, light, tint };
}

/** 0..1: how much of a light's arc, from `from` to `to` radians off the bow, takes in `bearing`. */
function inArc(bearing: number, from: number, to: number) {
  const blend = (x: number) => Math.min(Math.max(x / ARC_BLEND + 0.5, 0), 1);

  return blend(bearing - from) * blend(to - bearing);
}

const matrix = new Matrix4();
const frustum = new Frustum();
const bounds = new Sphere();
const ship = new Matrix4();
const local = new Matrix4();
const rotation = new Quaternion();
const yaw = new Quaternion();
const tilt = new Quaternion();
const euler = new Euler();
const STILL = new Quaternion();
const point = new Vector3();
const scale = new Vector3();
const position = new Vector3();
const UP = new Vector3(0, 1, 0);
const color = new Color();

/**
 * Ships in Wellington Harbour at their live AIS positions, on their way
 * between reports by dead reckoning, with trails behind those under way.
 * Never on land: kept off the shore by half their beam, they don't reckon
 * their way aground, and a report well inland isn't shown. None show until
 * the shore has loaded. They bob a little with the sea's waves. `lights` (0..1), how far through
 * lighting-up, turns on their navigation lights ship by ship, for night.
 */
export function Vessels({
  moorings,
  index,
  sea,
  lights = 0,
}: {
  moorings?: string;
  index: TileIndex;
  sea: OceanConditions;
  lights?: number;
}) {
  const vessels = useVessels();
  const shore = useShore(index);
  const { epoch } = useSeek();
  const meshes = useMemo(createMeshes, []);
  const trails = useMemo(createTrails, []);
  const sprites = useMemo(createLights, []);
  const spots = useFollowSpots("ship");
  const detailed = useMemo(createDetailed, []);
  const tracks = useRef(new Map<number, Track>());

  const waves = useMemo(() => {
    const period = peakPeriod(sea);

    return {
      omega: (2 * Math.PI) / period,
      length: (G * period * period) / (2 * Math.PI),
      height: significantHeight(sea),
      // Downwind, as the ocean's waves travel.
      bearing: radians(sea.windDirection + 180),
    };
  }, [sea]);

  const ships = useMemo(() => {
    if (!shore) return [];

    return withResidentVessels(vessels)
      .flatMap((vessel) => {
        const at = nztmToWorld(index.manifest, ...vessel.position);

        if (!shore.toWater(...at)) return [];

        // Points off the sea are left out, and the trail broken there.
        const trail = vessel.trail.map(
          ([e, n, time]): [number, number, number] | null => {
            const water = shore.toWater(...nztmToWorld(index.manifest, e, n));

            return water ? [...water, (time - epoch) / 1000] : null;
          }
        );

        // The trail reaches the ship if it's under way from the last point.
        const last = vessel.trail[vessel.trail.length - 1];
        const underWay = vessel.speed > UNDER_WAY && vessel.course !== null;
        const hull = hullFor(vessel);
        const course = radians(vessel.course ?? 0);

        return [
          {
            vessel,
            hull,
            underWay,
            pose: { matrix: new Matrix4(), afloat: false, sin: 0, cos: 1 },
            spec: {
              mmsi: vessel.mmsi,
              name: vessel.name,
              kind: hull.kind,
              length: hull.length,
              beam: hull.beam,
              freeboard: hull.freeboard,
              antenna: hull.antenna,
            },
            at,
            // How far it can reckon its way on before running aground.
            reach: underWay
              ? shore.reach(
                  ...at,
                  Math.sin(course),
                  -Math.cos(course),
                  vessel.speed * MAX_DEAD_RECKONING,
                  hull.beam / 2 + BERTH_GAP
                )
              : 0,
            trail,
            head:
              underWay && last?.[2] === vessel.time
                ? trail[trail.length - 1]
                : null,
          },
        ];
      })
      .slice(0, MAX_VESSELS);
  }, [vessels, index, epoch, shore]);

  // Keep the texture array proportional to the fleet rather than MAX_VESSELS.
  const capacity = 2 ** Math.ceil(Math.log2(Math.max(8, ships.length)));
  const cards = useMemo(() => createShipCards(capacity), [capacity]);
  useEffect(() => () => cards.dispose(), [cards]);

  // Moored ships the AIS has: the generic boats leave their berths to them.
  const taken = useMemo(
    () =>
      ships
        .filter(({ vessel }) => vessel.speed <= UNDER_WAY)
        .map(({ at }): [number, number] => at),
    [ships]
  );

  useFollowCandidates(
    "ship",
    useMemo(
      () =>
        ships.map(({ vessel }): Candidate => ({
          id: String(vessel.mmsi),
          label: vessel.name ?? `MMSI ${vessel.mmsi}`,
          moving: vessel.speed > FOLLOW_UNDER_WAY,
          detail:
            vessel.speed > FOLLOW_UNDER_WAY
              ? `${Math.round(vessel.speed / KNOT)} kn`
              : undefined,
        })),
      [ships]
    )
  );

  useEffect(() => {
    const { past, heads } = trails;
    const positions = past.segments.array;
    const stamps = past.times.array;
    let n = 0;

    for (const { trail } of ships) {
      for (let i = 0; i < trail.length - 1 && n < MAX_TRAIL_SEGMENTS; i++) {
        const a = trail[i];
        const b = trail[i + 1];

        if (!a || !b) continue;
        const [ax, az, at] = a;
        const [bx, bz, bt] = b;

        if (bt - at > TRAIL_GAP / 1000) continue;
        positions.set([ax, TRAIL_HEIGHT, az, bx, TRAIL_HEIGHT, bz], n * 6);
        stamps.set([at, bt], n * 2);
        n++;
      }
    }

    past.segments.needsUpdate = past.times.needsUpdate = true;
    past.lines.geometry.instanceCount = n;

    // Heads start at the latest report; where they end is set each frame.
    // Without one, long faded.
    const headStamps = heads.times.array;
    ships.forEach(({ head }, i) => {
      headStamps.set(head ? [head[2], FUTURE] : [-FUTURE, -FUTURE], i * 2);
    });
    heads.times.needsUpdate = true;
  }, [ships, trails]);

  useEffect(() => {
    const { hullColors, deckColors, partColors } = meshes;
    let part = 0;
    ships.forEach(({ hull }, i) => {
      color.setHex(hull.hull).toArray(hullColors.array, i * 3);
      color.setHex(hull.deck).toArray(deckColors.array, i * 3);

      for (const { color: hex } of hull.parts) {
        color.setHex(hex).toArray(partColors.array, part++ * 3);
      }
    });
    hullColors.needsUpdate = deckColors.needsUpdate = true;
    partColors.needsUpdate = true;

    const present = new Set(ships.map(({ vessel }) => vessel.mmsi));

    for (const mmsi of tracks.current.keys()) {
      if (!present.has(mmsi)) tracks.current.delete(mmsi);
    }

    detailed.keep(present);
    cards.keep(present);
  }, [ships, meshes, detailed, cards]);

  useEffect(() => {
    detailed.lit.value = lights;
  }, [detailed, lights]);

  useEffect(
    () => () => {
      for (const mesh of [meshes.hulls, meshes.parts, meshes.wakes]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
        mesh.dispose();
      }

      for (const { lines } of [trails.past, trails.heads]) {
        lines.geometry.dispose();
      }

      trails.material.dispose();
      sprites.sprite.material.dispose();
      detailed.dispose();
    },
    [meshes, trails, sprites, detailed]
  );

  const renderer = useRenderer();
  const { castsLive } = castersFor(renderer);

  useFrame(({ clock }, delta) => {
    if (!shore) return;
    const { wakes } = meshes;
    const now = sceneNow();
    // Everything afloat rides the tide.
    const sea = seaLevel.value;
    const decay = Math.exp(-delta / SETTLE);
    let wakeCount = 0;
    trailNow.value = (now - epoch) / 1000;
    const heads = trails.heads.segments.array;
    const watched = followed("ship");
    spots.begin();
    ships.forEach(({ vessel, hull, pose, at, reach, head }, i) => {
      const { course: reported } = vessel;
      const underWay = vessel.speed > UNDER_WAY && reported !== null;
      let track = tracks.current.get(vessel.mmsi);

      // Where the report puts it now, carrying on at its course and speed.
      let [x, z] = at;

      if (underWay) {
        const age = Math.min(
          Math.max((now - vessel.time) / 1000, 0),
          MAX_DEAD_RECKONING
        );

        const course = radians(reported);
        const run = Math.min(vessel.speed * age, reach);
        x += Math.sin(course) * run;
        z -= Math.cos(course) * run;
      }

      // Moored ships' courses are noise; keep the last heading we had.
      const given = vessel.heading ?? (underWay ? vessel.course : null);
      const heading = given !== null ? radians(given) : (track?.reported ?? 0);

      if (!track) {
        track = {
          time: vessel.time,
          x,
          z,
          heading,
          reported: heading,
          headed: given !== null,
          error: [0, 0, 0],
        };
        tracks.current.set(vessel.mmsi, track);
      } else if (track.time !== vessel.time) {
        // New report: ease from where it's drawn onto where it should be.
        track.error = [track.x - x, track.z - z, wrap(track.heading - heading)];

        if (Math.hypot(track.error[0], track.error[1]) > SNAP) {
          track.error = [0, 0, 0];
        }

        track.time = vessel.time;
      } else {
        const [ex, ez, eh] = track.error;
        track.error = [ex * decay, ez * decay, eh * decay];
      }

      track.reported = heading;
      track.headed ||= given !== null;
      track.x = x + track.error[0];
      track.z = z + track.error[1];
      track.heading = heading + track.error[2];

      const { length, beam, freeboard } = hull;
      const offset = track.headed ? hull.offset : [0, 0];
      // Bow along (sin, -cos) in world x/z; starboard along (cos, sin).
      let h = track.heading;
      let forward = [Math.sin(h), -Math.cos(h)];
      let starboard = [Math.cos(h), Math.sin(h)];

      // All along the keel, as far as the ends' curves, half the beam off.
      const centre = () =>
        shore.toWater(
          track.x + forward[0] * offset[0] + starboard[0] * offset[1],
          track.z + forward[1] * offset[0] + starboard[1] * offset[1],
          beam / 2 + BERTH_GAP,
          forward[0],
          forward[1],
          Math.max(length - beam, 0) / 2
        );

      let water = centre();

      if (!water) {
        // Eased across a headland: go straight to the report instead.
        track.error = [0, 0, 0];
        track.x = x;
        track.z = z;
        track.heading = h = heading;
        forward = [Math.sin(h), -Math.cos(h)];
        starboard = [Math.cos(h), Math.sin(h)];
        water = centre();
      }

      if (!water) {
        pose.afloat = false;
        const [hx, hz] = head ?? [track.x, track.z];
        heads.set([hx, TRAIL_HEIGHT, hz, hx, TRAIL_HEIGHT, hz], i * 6);

        return;
      }

      const [cx, cz] = water;
      // The antenna goes where the hull's been put.
      track.x = cx - forward[0] * offset[0] - starboard[0] * offset[1];
      track.z = cz - forward[1] * offset[0] - starboard[1] * offset[1];

      // Behind a ship under way, from its latest report to where it's drawn.
      const [hx, hz] = head ?? [track.x, track.z];
      heads.set([hx, TRAIL_HEIGHT, hz, track.x, TRAIL_HEIGHT, track.z], i * 6);

      // Long hulls span the waves and ride them out; small boats follow them.
      const phase = clock.elapsedTime * waves.omega + hull.phase;
      const along = 1 / (1 + (length / waves.length) ** 2);
      const across = 1 / (1 + (beam / waves.length) ** 2);
      const slope = (BOB * Math.PI * waves.height) / waves.length;
      // Pitching head to sea, rolling beam on.
      const relative = h - waves.bearing;
      const heave = ((BOB * waves.height) / 2) * along * Math.sin(phase);

      const pitch =
        slope *
        along *
        (0.3 + 0.7 * Math.abs(Math.cos(relative))) *
        Math.cos(phase);

      const roll =
        slope *
        across *
        (0.3 + 0.7 * Math.abs(Math.sin(relative))) *
        Math.cos(phase + 0.6);

      yaw.setFromAxisAngle(UP, -h);
      tilt.setFromEuler(euler.set(pitch, 0, roll));
      rotation.multiplyQuaternions(yaw, tilt);
      pose.afloat = true;
      pose.sin = forward[0];
      pose.cos = starboard[0];
      pose.matrix.compose(
        position.set(cx, sea + heave, cz),
        rotation,
        scale.set(1, 1, 1)
      );

      spots.add(String(vessel.mmsi), cx, sea + heave + freeboard, cz, length);

      if (String(vessel.mmsi) === watched) {
        publish({
          x: cx,
          y: sea + heave + freeboard,
          z: cz,
          heading: h,
          length,
          speed: underWay ? vessel.speed : 0,
        });
      }

      if (underWay) {
        const wake = Math.min(vessel.speed * WAKE_SECONDS, length * 5 + 40);
        matrix.compose(
          position.set(
            cx - forward[0] * (length / 2),
            sea + 0.3,
            cz - forward[1] * (length / 2)
          ),
          yaw,
          scale.set(beam, 1, wake)
        );
        wakes.setMatrixAt(wakeCount++, matrix);
      }
    });

    wakes.count = wakeCount;
    send(wakes.instanceMatrix, wakeCount);
    send(trails.heads.segments, ships.length);
    trails.heads.lines.geometry.instanceCount = ships.length;
    trails.past.lines.position.y = trails.heads.lines.position.y = sea;
  });

  useFrame(({ camera, viewport }) => {
    if (!shore) return;
    const { hulls, parts } = meshes;
    let partCount = 0;
    const { light, tint } = sprites;
    let lit = 0;
    viewFrustum(camera, frustum);
    cards.begin(lights);
    let fallback = false;
    const budget = { builds: BUILDS_PER_FRAME };
    let prepare: ShipSpec | undefined;
    let largest = shipThresholds[0] * 0.7;
    const shown = new Set<number>();

    const show = (at: Point, tone: Color, intensity: number) => {
      if (intensity <= 0 || lit >= MAX_LIGHTS) return;
      point.set(...at).applyMatrix4(ship);
      light.setXYZW(lit, point.x, point.y, point.z, intensity);
      tint.setXYZ(lit, tone.r, tone.g, tone.b);
      lit++;
    };

    ships.forEach(({ vessel, hull, spec, pose, underWay }, i) => {
      if (!pose.afloat) {
        hulls.setMatrixAt(i, HIDDEN);

        for (let p = 0; p < hull.parts.length; p++)
          parts.setMatrixAt(partCount++, HIDDEN);

        return;
      }

      const { length, beam, freeboard } = hull;
      ship.copy(pose.matrix);
      position.setFromMatrixPosition(ship);
      const { x: cx, z: cz } = position;
      const distance = camera.position.distanceTo(position);

      const pixels = length / (distance * pixelAngle.value);
      const level = shipLevel(pixels);

      // Leave room for masts and start fetching a little before the hull
      // enters the frame. Offscreen contacts still update trails and wakes.
      bounds.set(position, Math.max(length * 1.6, beam));

      const inRange =
        level === "Close" ||
        level === "Medium" ||
        frustum.intersectsSphere(bounds);

      const card =
        inRange && level === "Far"
          ? cards.add(spec, ship, camera.position, pixels * viewport.dpr)
          : null;

      // Keep drawing the impostor until the normal handover. With a spare
      // build, ready the largest approaching hull and its shader first.
      if (card && pixels > largest && !detailed.models.has(spec.mmsi)) {
        prepare = spec;
        largest = pixels;
      }

      const model =
        inRange && !card
          ? detailed.get(spec, level === "Far" ? null : budget, level)
          : null;

      const simple = inRange && !card && !model;

      if (simple) fallback = true;

      if (model) {
        const live = castsLive(
          "ship:" + vessel.mmsi,
          position,
          length * 0.6,
          underWay
        );

        model.mesh.layers.disable(live ? NEAR_SHADOW_LAYER : LIVE_SHADOW_LAYER);
        model.mesh.layers.enable(live ? LIVE_SHADOW_LAYER : NEAR_SHADOW_LAYER);

        model.mesh.setMatrixAt(0, ship);
        model.mesh.instanceMatrix.needsUpdate = true;
        model.mesh.visible = true;
        shown.add(vessel.mmsi);
      }

      if (simple)
        matrix.multiplyMatrices(ship, local.makeScale(beam, freeboard, length));
      hulls.setMatrixAt(i, simple ? matrix : HIDDEN);

      for (const { from, to, width, height } of hull.parts) {
        if (!simple) {
          parts.setMatrixAt(partCount++, HIDDEN);
          continue;
        }

        const aft = ((from + to) / 2 - 0.5) * length;
        local.compose(
          position.set(0, freeboard, aft),
          STILL,
          scale.set(width * beam, height, (to - from) * length)
        );
        parts.setMatrixAt(partCount++, matrix.multiplyMatrices(ship, local));
      }

      const on = lights > hull.switchOn ? 1 : 0;

      if (on > 0) {
        // Off the bow, positive to starboard, as seen from the camera.
        const dx = camera.position.x - cx;
        const dz = camera.position.z - cz;

        const bearing = Math.atan2(
          dx * pose.cos + dz * pose.sin,
          dx * pose.sin - dz * pose.cos
        );

        const at = model?.lights ?? card ?? hull.lights;

        if (underWay) {
          show(
            at.masthead,
            NAV_WHITE,
            on * inArc(bearing, -SIDELIGHT_ARC, SIDELIGHT_ARC)
          );
          show(at.port, NAV_RED, on * inArc(bearing, -SIDELIGHT_ARC, 0));
          show(at.starboard, NAV_GREEN, on * inArc(bearing, 0, SIDELIGHT_ARC));
          show(
            at.stern,
            NAV_WHITE,
            on * (1 - inArc(bearing, -SIDELIGHT_ARC, SIDELIGHT_ARC))
          );
        } else {
          show(at.anchor, NAV_WHITE, on * ANCHOR_LIGHT);
        }
      }
    });

    if (prepare && budget.builds) {
      const model = detailed.get(prepare, budget, "Low");

      if (model) precompileHidden(model.mesh);
    }

    for (const [mmsi, { mesh }] of detailed.models) {
      if (!shown.has(mmsi)) mesh.visible = false;
    }

    cards.end();
    hulls.count = fallback ? ships.length : 0;
    parts.count = fallback ? partCount : 0;
    send(hulls.instanceMatrix, hulls.count);
    send(parts.instanceMatrix, parts.count);
    sprites.sprite.count = lit;
    sprites.sprite.visible = lit > 0;
    send(light, lit);
    send(tint, lit);
  }, VISIBILITY_PRIORITY);

  return (
    <>
      <primitive object={cards.group} name="ship impostors" />
      <primitive object={meshes.hulls} name="ships" />
      <primitive object={meshes.parts} />
      <primitive object={meshes.wakes} />
      <primitive object={trails.past.lines} name="ship trails" />
      <primitive object={trails.heads.lines} />
      <primitive object={sprites.sprite} name="ship lights" />
      <primitive object={detailed.group} name="detailed ships" />
      {moorings && shore && !switchedOff("moored") && (
        <PreparedModels<Boat[]> url={moorings}>
          {({ metadata }) => (
            <Moored
              boats={metadata}
              shore={shore}
              taken={taken}
              windDirection={sea.windDirection}
            />
          )}
        </PreparedModels>
      )}
    </>
  );
}
