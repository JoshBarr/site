import type { Models } from "../assets/modelPack";
import { VISIBILITY_PRIORITY } from "../frameOrder";
import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { Color, Matrix4, Quaternion, Vector3 } from "three/webgpu";
import { sceneNow, useSeek } from "../clock";
import {
  Candidate,
  followed,
  publish,
  useFollowCandidates,
  useFollowSpots,
} from "../follow/store";

import { useRenderer } from "../renderer";
import { castersFor } from "../landmarks/liveShadow";
import { MovingModels } from "../models/moving";
import { pixelAngle } from "../landmarks/common";
import { isNear, createModelMaterial } from "../models/lod";
import { switchedOff } from "../stats";
import type { CableData, PackedWay } from "../trains/prepared";
import { RAIL_TOP } from "../trains/network";
import { Tracks } from "../trains/Railway";

import { Bores } from "../tunnels/Tunnels";
import { seenUnderground } from "../tunnels/reveal";
import { orient } from "../trains/run";
import { createRunTrails } from "../trains/Trains";
import { CAR } from "./model";
import { CableCarLine, CarWay, pointAlong } from "./line";
import {
  addDays,
  carsAt,
  carsOn,
  dayAt,
  dayStart,
  Run,
  runsOn,
} from "./timetable";
import { createTerminal } from "./terminal";
import { Schedule, useTimetable } from "./useTimetable";

const rotation = new Quaternion();
const front = new Vector3();
const back = new Vector3();
const centre = new Vector3();
const along = new Vector3();
const ONE = new Vector3(1, 1, 1);

/** Orange, against the scene's greys: it's data, like the trains' and buses'. */
const TRAIL_COLOR = new Color(1, 0.6, 0.2);
const TRAIL_OPACITY = 0.45;

/** Pixels. */
const TRAIL_WIDTH = 2;

/** Seconds between the points of a car's trail. */
const TRAIL_STEP = 1;

/** Two runs of both cars, a few minutes each, at TRAIL_STEP. */
const MAX_TRAIL_SEGMENTS = 4096;

/** Above the railhead, m: inside the car, so it comes out behind it. */
const TRAIL_HEIGHT = 1.6;

type RunningLine = Omit<CableCarLine, "network">;

/** The cars' names in the list to follow, by which is which here. */
const CAR_NAMES = ["Car 1", "Car 2"];

/**
 * Behind a car its trail fades out by age, s: whole at the car, gone this
 * far back. As the trains'.
 */
const TAIL_FADE = 2 * 60;

type Trails = ReturnType<typeof createRunTrails>;

/** Whether the cars are under way, and which is going down. */
interface Motion {
  moving: boolean;
  down: number;
}

/** Puts the car `at` (0 at the top to 1 at the bottom) on `way`. */
function place(way: CarWay, at: number) {
  // Its middle: at either end, the car's still all on the track.
  const middle = CAR.length / 2 + at * (way.length - CAR.length);
  pointAlong(way, middle + CAR.length / 2, front);
  pointAlong(way, middle - CAR.length / 2, back);
  centre.addVectors(front, back).multiplyScalar(0.5);
  centre.y += RAIL_TOP;
}

/**
 * Lays each car's trail down the line on `runs`, each point stamped with
 * when the car's there, s from `epoch`: the trails show only as far as the
 * scene's time has got.
 */
function layTrails(
  trails: Trails,
  line: RunningLine,
  runs: Run[],
  epoch: number
) {
  const positions = trails.segments.array;
  const stamps = trails.times.array;
  const owners = trails.owner.array;
  const last = [new Vector3(), new Vector3()];
  let n = 0;

  for (const run of runs) {
    const from = run.times[0];
    const until = run.times[run.times.length - 1];

    carsOn(run, from).forEach((at, car) => {
      place(line.ways[car], at);
      last[car].copy(centre);
    });

    for (let time = from; time < until; time += TRAIL_STEP * 1000) {
      const next = Math.min(time + TRAIL_STEP * 1000, until);

      carsOn(run, next).forEach((at, car) => {
        place(line.ways[car], at);
        const { x, y, z } = last[car];
        last[car].copy(centre);

        // Standing at a stop.
        if ((x === centre.x && z === centre.z) || n >= MAX_TRAIL_SEGMENTS) {
          return;
        }

        positions.set(
          [x, y + TRAIL_HEIGHT, z, centre.x, centre.y + TRAIL_HEIGHT, centre.z],
          n * 6
        );
        stamps.set([(time - epoch) / 1000, (next - epoch) / 1000], n * 2);
        owners[n] = car;
        n++;
      });
    }
  }

  trails.segments.needsUpdate = trails.times.needsUpdate = true;
  trails.owner.needsUpdate = true;
  trails.lines.geometry.instanceCount = n;
}

/** The runs of the day in Wellington at `time`, and when that day is. */
function dayOf(timetable: Schedule, line: RunningLine, time: number) {
  const day = dayAt(time);

  return {
    from: dayStart(day),
    until: dayStart(addDays(day, 1)),
    runs: runsOn(timetable, line.stops, day),
  };
}

/**
 * The two cars, run to the timetable at the scene's time, with trails
 * behind them.
 */
function Cars({
  pack,
  line,
  timetable,
  lights,
}: {
  line: RunningLine;
  pack: Models<unknown>;
  timetable: Schedule;
  lights: number;
}) {
  const { epoch } = useSeek();
  const spots = useFollowSpots("cablecar");
  const [motion, setMotion] = useState<Motion>({ moving: false, down: 0 });
  /** What the list was last told, as the frames see it. */
  const told = useRef(motion);
  const poses = useMemo(() => [new Matrix4(), new Matrix4()], []);

  useFollowCandidates(
    "cablecar",
    useMemo(
      () =>
        CAR_NAMES.map((name, car): Candidate => ({
          id: String(car + 1),
          label: "Cable car",
          detail: motion.moving
            ? `${name} · going ${car === motion.down ? "down" : "up"}`
            : name,
          moving: motion.moving,
        })),
      [motion]
    )
  );

  const cars = useMemo(() => {
    const { material, lit } = createModelMaterial({ roughness: 0.5 });

    // Seen through the ground in their tunnels, when followed.
    const models = new MovingModels(pack.geometry("car"), material, 2);
    const distant = new MovingModels(pack.geometry("distant"), material, 2);
    seenUnderground(distant.mesh);
    seenUnderground(models.mesh);

    return { models, distant, material, lit };
  }, [pack]);

  const trails = useMemo(
    () =>
      createRunTrails({
        runs: 2,
        segments: MAX_TRAIL_SEGMENTS,
        color: TRAIL_COLOR,
        opacity: TRAIL_OPACITY,
        width: TRAIL_WIDTH,
        fade: TAIL_FADE,
      }),
    []
  );

  /** Which runs the trails are laid down, and from when. */
  const laid = useRef("");

  const today = useRef<{ from: number; until: number; runs: Run[] } | null>(
    null
  );

  useEffect(() => {
    today.current = null;
    laid.current = "";
  }, [timetable, line]);

  useEffect(() => {
    cars.lit.value = lights;
  }, [cars, lights]);

  useEffect(
    () => () => {
      cars.models.dispose();
      cars.distant.dispose();
      cars.material.dispose();
      trails.lines.geometry.dispose();
      trails.material.dispose();
    },
    [cars, trails]
  );

  const renderer = useRenderer();
  const { castsLive, nearShadowLight } = castersFor(renderer);

  useFrame(() => {
    const now = sceneNow();
    let day = today.current;

    if (!day || now < day.from || now >= day.until) {
      day = today.current = dayOf(timetable, line, now);
    }

    // The run under way (or last finished), and the one before it, its
    // trail still fading.
    let run = 0;

    while (run + 1 < day.runs.length && day.runs[run + 1].times[0] <= now) {
      run++;
    }

    const runs = day.runs.slice(Math.max(run - 1, 0), run + 1);
    const key = `${epoch} ${day.from} ${run}`;

    if (laid.current !== key) {
      laid.current = key;
      layTrails(trails, line, runs, epoch);
    }

    trails.playheads.array![0] = trails.playheads.array![1] =
      (now - epoch) / 1000;

    // Before the day's first run, the cars wait for it: car 0 at the top.
    const current = day.runs[run];
    const down = current?.down ?? 0;
    const last = current?.times[current.times.length - 1] ?? -Infinity;
    const moving = now >= (current?.times[0] ?? Infinity) && now < last;

    if (moving !== told.current.moving || down !== told.current.down) {
      told.current = { moving, down };
      setMotion(told.current);
    }

    const watched = followed("cablecar");
    const later = carsAt(day.runs, now + 1000);
    spots.begin();

    carsAt(day.runs, now).forEach((at, car) => {
      const way = line.ways[car];
      place(way, at);
      orient(along.subVectors(front, back), rotation);
      poses[car].compose(centre, rotation, ONE);

      const id = String(car + 1);
      spots.add(id, centre.x, centre.y, centre.z, CAR.length);

      if (id !== watched) return;

      // Facing the way it's going, or last went: down, from `back` to
      // `front`, or up.
      const sign = car === down ? 1 : -1;
      const flat = Math.hypot(along.x, along.z) || 1;

      publish({
        x: centre.x,
        y: centre.y,
        z: centre.z,
        heading: Math.atan2(sign * along.x, -sign * along.z),
        length: CAR.length,
        speed: Math.abs(later[car] - at) * (way.length - CAR.length),
        grade: (sign * along.y) / flat,
      });
    });
  });

  useFrame(({ camera }) => {
    cars.models.begin();
    cars.distant.begin();
    poses.forEach((matrix, car) => {
      centre.setFromMatrixPosition(matrix);
      const distance = camera.position.distanceTo(centre);
      const batch = isNear(CAR.length, distance) ? cars.models : cars.distant;

      if (distance * pixelAngle.value > CAR.length) return;
      batch.add(
        matrix,
        castsLive("cable:" + car, centre, CAR.length * 0.6, told.current.moving)
      );
    });
    cars.models.end(nearShadowLight.shadow.needsUpdate);
    cars.distant.end(nearShadowLight.shadow.needsUpdate);
  }, VISIBILITY_PRIORITY);

  return (
    <>
      <primitive object={cars.distant.mesh} name="distant cable cars" />
      <primitive object={cars.models.mesh} name="cable cars" />
      <primitive object={trails.lines} name="cable car trails" />
    </>
  );
}

/** The top terminus, glazed, so a car's seen standing in it. */
function Terminal({
  models,
  lights,
}: {
  models: Models<unknown>;
  lights: number;
}) {
  const terminal = useMemo(() => createTerminal(models), [models]);

  useFrame(({ camera }) => {
    const metres =
      terminal.body.geometry.boundingBox!.distanceToPoint(camera.position) *
      pixelAngle.value;

    terminal.windows.visible = metres < 2;
    terminal.body.visible = metres < 14;
  }, VISIBILITY_PRIORITY);

  useEffect(() => terminal.light(lights), [terminal, lights]);
  useEffect(() => () => terminal.dispose(), [terminal]);

  return (
    <>
      <primitive object={terminal.body} name="cable car terminal" />
      <primitive object={terminal.windows} name="cable car terminal glass" />
    </>
  );
}

/**
 * The Wellington Cable Car: its track, its top terminus, and its two cars
 * running to Metlink's timetable, there being no live positions for them,
 * with orange trails. `lights` (0..1), how far through lighting-up, lights
 * their windows for night.
 */
export function CableCar({
  models,
  lights = 0,
}: {
  models: Models<CableData>;
  lights?: number;
}) {
  const line = useMemo((): RunningLine => {
    const { ways, stops } = models.metadata;

    const unpack = ({ points, ...rest }: PackedWay): CarWay => ({
      ...rest,
      points: points.map((p) => new Vector3(...p)),
    });

    return { ways: [unpack(ways[0]), unpack(ways[1])], stops };
  }, [models]);

  const timetable = useTimetable();

  return (
    <>
      <Tracks local={models} />
      {!switchedOff("tunnels") && (
        <Bores models={models} name="cable car tunnels" />
      )}
      <Terminal models={models} lights={lights} />
      {timetable && (
        <Cars pack={models} line={line} timetable={timetable} lights={lights} />
      )}
    </>
  );
}
