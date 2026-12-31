import { VISIBILITY_PRIORITY } from "../frameOrder";
import { RefObject, useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Color,
  InstancedBufferAttribute,
  Matrix4,
  Quaternion,
  Vector3,
} from "three/webgpu";
import { attribute, uniform } from "three/tsl";
import { pixelAngle } from "../landmarks/common";
import { TileIndex } from "../terrain/manifest";
import type { HeightQuery } from "../terrain/Terrain";
import { distanceAt, orient, pointAt } from "../trains/run";
import { createRunLights, createRunTrails } from "../trains/Trains";
import {
  Candidate,
  followed,
  publish,
  subject,
  useFollowCandidates,
  useFollowSpots,
} from "../follow/store";
import { transitLOD, transitLevels } from "../models/transit";
import { transitMaterial } from "../models/transitMaterial";
import { MovingModels } from "../models/moving";

import { useRenderer } from "../renderer";
import { castersFor } from "../landmarks/liveShadow";

import { send } from "../upload";
import { streetBuses } from "../traffic/streetQueue";
import { highways } from "../traffic/shared";
import { createLampMap } from "../traffic/signs/matrix";
import { seenUnderground } from "../tunnels/reveal";
import type { RoadUser } from "../traffic/sim";
import { BUS, airportBus, busAxles, createBusGeometry } from "./model";
import { BusRoutes, loadBusRoutes } from "./routes";
import { easedDistance } from "./ease";
import { createFollowing } from "./following";
import { follow, keepToKerb, roadAt, Run } from "./run";
import { BAND_WIDE, BusSigns } from "./sign";
import { createSpacing } from "./spacing";
import { Bus, useBuses } from "./useBuses";
import { sceneNow, useSeek } from "../clock";
import { switchedOff } from "../stats";

const MAX_BUSES = 640;

/**
 * Buses are drawn this far behind live, ms, so there's nearly always a fix
 * ahead of them to run to. They report every 5 seconds, but the poller
 * asks every 20, and with /api/buses's cache and the page's own polls a
 * bus's newest fix is up to ~55 s old when it arrives (measured
 * 2026-11-20; at 45 s, buses stood waiting 10 to 20 s at a time).
 */
const DELAY = 60_000;

/**
 * Seconds behind at which a bus that's waited at its last fix for the next
 * is making the time up at its fastest, FASTER than the usual pace; closer
 * than that, it eases back to it.
 */
const CATCH_UP = 10;

/** How much faster a bus making time up goes: more reads as racing. */
const FASTER = 0.5;

/** Drawn in detail at once, at most. */
const MAX_DETAILED = 48;

/**
 * Different signs kept lit at once: more than are ever drawn, so there's
 * always one out of sight to give up for a new one.
 */
const SIGNS = 64;

/** Kept between a bus and the one ahead of it in its lane, m. */
const GAP = 2;

/**
 * A bus held back behind another lets go at this pace, m/s, once the one
 * ahead moves on; it's never held back further than `MAX_HOLD`, m.
 */
const LET_GO = 3;
const MAX_HOLD = 3 * (BUS.length + GAP);

/**
 * Spent following buses along their routes in any one frame, ms, at most
 * (following.ts): a weekday's fleet is then a few frames' work on a
 * desktop and under a second's on a phone, of the ten there are.
 * `?off=buspace` is every bus followed afresh in the frame the feed
 * answers, as it was.
 */
const FOLLOWING = 2;

const NO_RUNS: Run[] = [];

/** Off the road, m: a route's heights are only good to a few centimetres. */
const RIDE = 0.02;

/** Ahead of a bus's middle, m: its front wheels, and between its back ones. */
const FRONT = busAxles[2];
const REAR = (busAxles[0] + busAxles[1]) / 2;

/** Green, against the scene's greys: it's data, like the others. */
const TRAIL_COLOR = new Color(0.45, 1, 0.55);
const TRAIL_OPACITY = 0.35;

/** Pixels. */
const TRAIL_WIDTH = 2;
const MAX_TRAIL_SEGMENTS = 65536;

/** Above the road, m: inside the bus, so it comes out behind it. */
const TRAIL_HEIGHT = 1.6;

/**
 * Behind a bus its trail fades out by age, s: whole at the bus, gone this
 * far back.
 */
const TAIL_FADE = 2 * 60;

/** Further than this along its route in its trail, m, a bus is moving. */
const MOVING = 100;

/** Head and tail lights. */
const MAX_LIGHTS = MAX_BUSES * 2;

/** Above the road, m. */
const LIGHT_HEIGHT = 0.8;
const HEAD = new Color(1, 0.95, 0.85);
const TAIL = new Color(1, 0.07, 0.03);

function createBuses() {
  const lit = uniform(0);
  const signs = new BusSigns(SIGNS);
  const lampMap = createLampMap(signs.lamps, BAND_WIDE);
  const band = attribute<"float">("signBand", "float");
  const plain = transitMaterial("plain", lit);
  const medium = transitMaterial("glass", lit, lampMap, band);
  const close = transitMaterial("painted", lit, lampMap, band);

  const batches = transitLevels((level) => {
    const material =
      level === "Close" ? close : level === "Medium" ? medium : plain;

    const batch = (ax: boolean) => {
      const geometry = createBusGeometry(BUS, ax, level);

      const bands =
        material === plain
          ? null
          : new InstancedBufferAttribute(new Float32Array(MAX_DETAILED), 1);

      if (bands) geometry.setAttribute("signBand", bands);

      const model = new MovingModels(
        geometry,
        material,
        bands ? MAX_DETAILED : MAX_BUSES
      );

      model.mesh.name = (ax ? "AX buses " : "buses ") + level;
      seenUnderground(model.mesh);

      return { model, bands };
    };

    return { city: batch(false), airport: batch(true) };
  });

  const all = Object.values(batches).flatMap((group) => Object.values(group));

  return {
    lit,
    signs,
    lampMap,
    batches,
    all,
    materials: [plain, medium, close],
  };
}

const matrix = new Matrix4();
const rotation = new Quaternion();
const ONE = new Vector3(1, 1, 1);
const front = new Vector3();
const back = new Vector3();
const centre = new Vector3();
const along = new Vector3();

const user: RoadUser = {
  id: "",
  x: 0,
  y: 0,
  z: 0,
  dx: 0,
  dz: 0,
  length: BUS.length,
  width: BUS.width,
  speed: 0,
  held: 0,
};

/**
 * How far along its run a bus is at `time`: eased through its fixes, or
 * under `?off=busease` straight between them.
 */
const distanceOf = (run: Run, time: number) =>
  run.slopes
    ? easedDistance(run.fixes, run.slopes, time)
    : distanceAt(run, time);

/** Puts wheels at `at`, heading `dx`, `dz`, on the road that's drawn there. */
function settle(at: Vector3, dx: number, dz: number) {
  const { traffic, surface } = highways;
  at.y = roadAt(at.x, at.y, at.z, dx, dz, traffic?.roads, surface);
}

/**
 * Puts the bus `run` drives with its middle at `middle` along it, standing on
 * its wheels: on its ends, it'd be sunk in the top of every rise and over the
 * inside of every corner.
 */
function place(run: Run, middle: number) {
  pointAt(run, middle + FRONT, front);
  pointAt(run, middle + REAR, back);

  along.subVectors(front, back);

  // Off its route it only knows the ground, which is cut away under a road.
  if (run.offRoute) {
    const level = Math.hypot(along.x, along.z) || 1;
    settle(front, along.x / level, along.z / level);
    settle(back, along.x / level, along.z / level);
    along.y = front.y - back.y;
  }

  centre.copy(back).addScaledVector(along, REAR / (REAR - FRONT));
  // Its ends, for its lights.
  const half = BUS.length / 2 / (along.length() || 1);
  front.copy(centre).addScaledVector(along, half);
  back.copy(centre).addScaledVector(along, -half);
  centre.y += RIDE;
}

/**
 * Each of `buses` followed along its route, a few of them a frame: the
 * runs of them all once they're done, so a little after `buses` change,
 * and none until the first are.
 */
function useRuns(
  buses: Bus[],
  routes: BusRoutes,
  index: TileIndex,
  epoch: number,
  heightAt: RefObject<HeightQuery | null>
) {
  const eased = useMemo(() => !switchedOff("busease"), []);
  const paced = useMemo(() => !switchedOff("buspace"), []);

  // A run's good only for what it was made from: anything else, and
  // they're all made again.
  const following = useMemo(
    () => createFollowing(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [routes, index, epoch, eased]
  );

  const [made, setMade] = useState({ by: following, runs: NO_RUNS });

  useEffect(
    () => following.take(buses.slice(0, MAX_BUSES)),
    [following, buses]
  );

  useFrame(() => {
    const roads = highways.traffic?.roads;

    const runs = following.work(paced ? FOLLOWING : Infinity, {
      ready: (bus) => routes.prepare(bus.route, bus.direction),
      follow(bus) {
        const run = follow(bus, routes, index, epoch, heightAt.current, eased);

        // In traffic, over in the kerb lane.
        return run && roads ? keepToKerb(run, roads) : run;
      },
      // A run made before the highways loaded isn't in its lane. Unpaced,
      // none's good twice.
      from: paced ? roads : {},
    });

    if (runs) setMade({ by: following, runs });
  });

  return made.by === following ? made.runs : NO_RUNS;
}

/**
 * Metlink's buses at their live positions, run along their routes from fix
 * to fix a little behind live, with trails behind them.
 */
function Fleet({
  index,
  routes,
  heightAt,
  lights,
}: {
  index: TileIndex;
  routes: BusRoutes;
  heightAt: RefObject<HeightQuery | null>;
  lights: number;
}) {
  const buses = useBuses();
  const { epoch } = useSeek();
  const fleet = useMemo(createBuses, []);

  const trails = useMemo(
    () =>
      createRunTrails({
        runs: MAX_BUSES,
        segments: MAX_TRAIL_SEGMENTS,
        color: TRAIL_COLOR,
        opacity: TRAIL_OPACITY,
        width: TRAIL_WIDTH,
        fade: TAIL_FADE,
      }),
    []
  );

  const sprites = useMemo(() => createRunLights(MAX_LIGHTS), []);
  const spots = useFollowSpots("bus");
  const playheads = useRef(new Map<string, number>());
  const holds = useRef(new Map<string, number>());
  const spacing = useMemo(() => createSpacing(MAX_BUSES), []);
  const middles = useMemo(() => new Float32Array(MAX_BUSES), []);
  /** How fast each bus's run takes it now, m/s. */
  const speeds = useMemo(() => new Float32Array(MAX_BUSES), []);
  const runs = useRuns(buses, routes, index, epoch, heightAt);

  useFollowCandidates(
    "bus",
    useMemo(
      () =>
        runs.map(({ bus, fixes }): Candidate => ({
          id: bus.id,
          label: `Route ${routes.nameOf(bus.route)}`,
          // Telling apart those on the same route.
          detail: `#${bus.id}`,
          moving: fixes[fixes.length - 1].s - fixes[0].s > MOVING,
        })),
      [runs, routes]
    )
  );

  useEffect(() => {
    const positions = trails.segments.array;
    const stamps = trails.times.array;
    const owners = trails.owner.array;
    let n = 0;
    runs.forEach(({ points, arrived, left }, bus) => {
      for (let i = 0; i < points.length - 1 && n < MAX_TRAIL_SEGMENTS; i++) {
        const [ax, ay, az] = points[i];
        const [bx, by, bz] = points[i + 1];

        if (Number.isNaN(left[i]) || Number.isNaN(arrived[i + 1])) continue;

        if (ax === bx && az === bz) continue;
        positions[n * 6] = ax;
        positions[n * 6 + 1] = ay + TRAIL_HEIGHT;
        positions[n * 6 + 2] = az;
        positions[n * 6 + 3] = bx;
        positions[n * 6 + 4] = by + TRAIL_HEIGHT;
        positions[n * 6 + 5] = bz;
        stamps[n * 2] = left[i];
        stamps[n * 2 + 1] = arrived[i + 1];
        owners[n] = bus;
        n++;
      }
    });
    trails.segments.needsUpdate = trails.times.needsUpdate = true;
    trails.owner.needsUpdate = true;
    trails.lines.geometry.instanceCount = n;

    const present = new Set(runs.map(({ bus }) => bus.id));

    for (const id of playheads.current.keys()) {
      if (!present.has(id)) playheads.current.delete(id);
    }

    for (const id of holds.current.keys()) {
      if (!present.has(id)) holds.current.delete(id);
    }
  }, [runs, trails]);

  useEffect(() => {
    fleet.lit.value = lights;
  }, [fleet, lights]);

  useEffect(
    () => () => {
      streetBuses.count = 0;

      for (const { model } of fleet.all) model.dispose();

      for (const material of fleet.materials) material.dispose();
      fleet.lampMap.dispose();
      trails.lines.geometry.dispose();
      trails.material.dispose();
      sprites.sprite.material.dispose();
    },
    [fleet, trails, sprites]
  );

  const renderer = useRenderer();
  const { castsLive, nearShadowLight } = castersFor(renderer);

  // Publish the very same poses the camera and both shadow passes will see.
  const centres = useMemo(() => new Float64Array(MAX_BUSES * 3), []);
  const rotations = useMemo(() => new Float64Array(MAX_BUSES * 4), []);
  useFrame((_, delta) => {
    const target = (sceneNow() - DELAY - epoch) / 1000;
    const { light, tint } = sprites;
    let lit = 0;

    const show = (at: Vector3, tone: Color, intensity: number) => {
      if (lit >= MAX_LIGHTS) return;
      light.setXYZW(lit, at.x, at.y + LIGHT_HEIGHT, at.z, intensity);
      tint.setXYZ(lit, tone.r, tone.g, tone.b);
      lit++;
    };

    // Where each bus would be, less how far it's held back behind the one
    // ahead of it.
    runs.forEach((run, i) => {
      const { bus, fixes } = run;
      const latest = fixes[fixes.length - 1].time;
      // Run on toward now less DELAY; wait at the last fix for the next,
      // then make the time up.
      let playhead = playheads.current.get(bus.id);

      if (playhead === undefined) {
        playhead = Math.min(target, latest);
      } else {
        const rate =
          1 + Math.min(Math.max((target - playhead) / CATCH_UP, 0), 1) * FASTER;

        playhead = Math.min(playhead + delta * rate, target, latest);
      }

      playheads.current.set(bus.id, playhead);
      trails.playheads.array![i] = playhead;

      const hold = Math.max(
        (holds.current.get(bus.id) ?? 0) - LET_GO * delta,
        0
      );

      holds.current.set(bus.id, hold);
      // The fix is taken as the middle of the bus.
      const at = distanceOf(run, playhead);
      middles[i] = at - hold;
      speeds[i] = distanceOf(run, playhead + 1) - at;
      place(run, middles[i]);
      const level = Math.hypot(along.x, along.z) || 1;
      spacing.x[i] = centre.x;
      spacing.z[i] = centre.z;
      spacing.dx[i] = along.x / level;
      spacing.dz[i] = along.z / level;
    });

    // Then any bus in the back of another is held back behind it.
    const push = spacing.resolve(runs.length, BUS.length, GAP);

    const watched = followed("bus");
    spots.begin();
    streetBuses.count = 0;
    runs.forEach((run, i) => {
      const { bus } = run;
      const hold = holds.current.get(bus.id) ?? 0;
      let more = Math.max(Math.min(push[i], MAX_HOLD - hold), 0);
      place(run, middles[i] - more);
      const traffic = highways.traffic;

      // On a highway, it's in traffic: held back behind the car ahead (and
      // cars make way for it).
      if (traffic && along.lengthSq() > 1e-6) {
        const level = Math.hypot(along.x, along.z) || 1;
        user.id = bus.id;
        user.x = centre.x;
        user.y = centre.y - RIDE;
        user.z = centre.z;
        user.dx = along.x / level;
        user.dz = along.z / level;
        user.speed = speeds[i];
        user.held = hold + more;
        const wait = Math.min(traffic.share(user, GAP), MAX_HOLD - hold - more);

        if (wait > 0) {
          more += wait;
          place(run, middles[i] - more);
        }
      }

      if (more > 0) holds.current.set(bus.id, hold + more);
      streetBuses.add(
        centre.x,
        centre.y - RIDE,
        centre.z,
        along.x,
        along.z,
        BUS.length,
        BUS.width
      );
      orient(along, rotation);
      spots.add(bus.id, centre.x, centre.y, centre.z, BUS.length);

      centre.toArray(centres, i * 3);
      rotation.toArray(rotations, i * 4);

      if (bus.id === watched) {
        publish({
          x: centre.x,
          y: centre.y,
          z: centre.z,
          heading:
            along.lengthSq() > 1e-6
              ? Math.atan2(along.x, -along.z)
              : subject.heading,
          length: BUS.length,
          speed: speeds[i],
        });
      }

      if (lights > run.switchOn) {
        show(front, HEAD, 1);
        show(back, TAIL, 0.8);
      }
    });

    sprites.sprite.count = lit;
    sprites.sprite.visible = lit > 0;
    send(light, lit);
    send(tint, lit);
  });

  useFrame(({ camera }) => {
    for (const { model } of fleet.all) model.begin();
    let signed = 0;
    fleet.signs.begin();
    runs.forEach((run, i) => {
      const { bus } = run;
      centre.fromArray(centres, i * 3);
      rotation.fromArray(rotations, i * 4);
      const route = routes.nameOf(bus.route);
      const kind = airportBus(route) ? "airport" : "city";

      const level = transitLOD.selectExtent(
        BUS.length,
        camera.position.distanceTo(centre) * pixelAngle.value
      );

      const moving = speeds[i] > 0.1;
      const radius = BUS.length * 0.6;

      const live = castsLive("bus:" + bus.id, centre, radius, moving);

      // Bound the number of signs in use across both routes and
      // signed levels, so one bus can never evict another visible sign.
      let batch = fleet.batches[level][kind];

      if (batch.bands && signed >= MAX_DETAILED)
        batch = fleet.batches.Low[kind];
      const { model, bands } = batch;
      model.add(matrix.compose(centre, rotation, ONE), live);

      if (bands) {
        signed++;
        const slot = model.size - 1;
        const band = fleet.signs.bandFor(route, run.destination);

        if (bands.array[slot] !== band) {
          bands.array[slot] = band;
          bands.needsUpdate = true;
        }
      }
    });

    for (const { model } of fleet.all)
      model.end(nearShadowLight.shadow.needsUpdate);

    if (fleet.signs.changed) {
      fleet.signs.changed = false;
      fleet.lampMap.needsUpdate = true;
    }
  }, VISIBILITY_PRIORITY);

  return (
    <>
      {fleet.all.map(({ model: { mesh } }) => (
        <primitive key={mesh.name} object={mesh} />
      ))}
      <primitive object={trails.lines} name="bus trails" />
      <primitive object={sprites.sprite} name="bus lights" />
    </>
  );
}

/**
 * Metlink's buses, running live along their routes wherever they are on
 * the map, with green trails. A bus off every way its route goes (on a
 * detour, say) runs straight between its fixes on the ground `heightAt`
 * finds. `lights` (0..1), how far through lighting-up, lights them for
 * night.
 */
export function Buses({
  index,
  heightAt,
  lights = 0,
}: {
  index: TileIndex;
  heightAt: RefObject<HeightQuery | null>;
  lights?: number;
}) {
  const [routes, setRoutes] = useState<BusRoutes | null>(null);

  useEffect(() => {
    loadBusRoutes(index).then(setRoutes, (e) => console.error(e));
  }, [index]);

  if (!routes) return null;

  return (
    <Fleet index={index} routes={routes} heightAt={heightAt} lights={lights} />
  );
}
