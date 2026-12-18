import {
  Quaternion,
  Vector3,
  type QuaternionTuple,
  type Vector3Tuple,
} from "three/webgpu";

// Seconds of real camera motion. A paused world clock can still have a
// moving camera. These are trial horizons, independent of the frame rate.
export const HORIZONS = [0.25, 0.75, 1.5] as const;

export interface Pose {
  eye: Vector3Tuple;
  rotation: QuaternionTuple;
  /** Effective vertical field of view, degrees. */
  fov: number;
}

export interface ViewSample extends Pose {
  time: number;
  aspect: number;
  near: number;
  far: number;
  pivot?: Vector3Tuple;
  /** The controls know the requested zoom distance during a dolly. */
  dollyTo?: number;
  change?: "cut" | "seek";
  /** Only what the flight already knows at this instant, in horizon order. */
  planned?: Pose[];
}

export interface Forecast extends Pose {
  ahead: number;
  source: "hold" | "motion" | "orbit" | "flight" | "dolly";
  /** A relative weight for experiments, not a probability. */
  confidence: number;
}

// Ignore a suspended tab, time reversal or a lens discontinuity. A marked
// cut is significant even if its new position is only a metre away.
export function discontinuity(a: ViewSample, b: ViewSample) {
  const dt = b.time - a.time;

  const zoom =
    Math.tan((a.fov * Math.PI) / 360) / Math.tan((b.fov * Math.PI) / 360);

  return (
    !!b.change ||
    dt <= 0 ||
    dt > 0.25 ||
    zoom >= 2 ||
    zoom <= 0.5 ||
    Math.abs(a.aspect - b.aspect) > 0.001
  );
}

/** Keep the lead short during exploration. Only a known flight has a
 * reliable destination beyond the next quarter second. */
export function preparationHint(
  previous: ViewSample | undefined,
  now: ViewSample,
  forecasts: Forecast[],
  map: boolean
) {
  if (map || !previous || discontinuity(previous, now)) return null;
  const [short, long] = forecasts;
  const guess = short.source === "flight" ? long : short;

  return guess.confidence >= 0.15 ? guess : null;
}

const vector = (v: Vector3Tuple) => new Vector3().fromArray(v);
const rotation = (q: QuaternionTuple) => new Quaternion().fromArray(q);

function angularRate(from: Pose, to: Pose, seconds: number) {
  const turn = rotation(to.rotation).multiply(rotation(from.rotation).invert());
  const axis = new Vector3(turn.x, turn.y, turn.z);
  // q and -q describe the same orientation. Take the short way round.
  const angle = 2 * Math.atan2(axis.length(), Math.abs(turn.w));

  return axis.setLength((turn.w < 0 ? -angle : angle) / seconds);
}

function mismatch(a: Vector3, b: Vector3, floor: number) {
  return Math.min(1, a.distanceTo(b) / Math.max(floor, a.length(), b.length()));
}

function smooth(rate: Vector3, next: Vector3, weight: number) {
  // Don't extrapolate momentum after a stop or through a reversal.
  if (next.lengthSq() < 1e-10 || rate.dot(next) <= 0) rate.copy(next);
  else rate.lerp(next, weight);
}

export type Strategy = "linear" | "motion" | "planned";

/** One observer per camera. No survey, scene objects or streaming state. */
export function createPredictor(strategy: Strategy = "planned") {
  let previous: ViewSample | undefined;
  const velocity = new Vector3();
  const angular = new Vector3();
  let zoom = 0;
  let consistency = 0;

  return function predict(sample: ViewSample): Forecast[] {
    const prior = previous;
    previous = sample;
    const reset = !prior || discontinuity(prior, sample);
    const eye = vector(sample.eye);
    let orbit: Vector3 | undefined;

    if (reset || (prior.planned && !sample.planned && strategy === "planned")) {
      velocity.setScalar(0);
      angular.setScalar(0);
      zoom = consistency = 0;
    } else {
      const dt = sample.time - prior.time;
      const last = vector(prior.eye);
      const v = eye.clone().sub(last).divideScalar(dt);
      const w = angularRate(prior, sample, dt);
      const z = (sample.fov - prior.fov) / dt;

      const error = Math.max(
        mismatch(velocity, v, 5),
        mismatch(angular, w, 0.1),
        Math.abs(z - zoom) / Math.max(5, Math.abs(z), Math.abs(zoom))
      );

      consistency = Math.min(1 - error, consistency + dt / 0.2);
      // Walk and camera controls have already eased speed or zoom.
      // Filtering those again biases every estimate towards the last turn.
      velocity.copy(v);
      zoom = z;

      // A stationary target and constant radius distinguish a camera
      // orbit from a pan, dolly or a turn about the eye itself.
      if (
        strategy !== "linear" &&
        sample.pivot &&
        prior.pivot &&
        w.lengthSq() > 1e-8
      ) {
        const centre = vector(sample.pivot);

        if (
          centre.distanceTo(vector(prior.pivot)) < 0.001 &&
          last
            .sub(centre)
            .applyQuaternion(
              rotation(sample.rotation).multiply(
                rotation(prior.rotation).invert()
              )
            )
            .add(centre)
            .distanceTo(eye) < 0.001
        )
          orbit = centre;
      }

      // Smooth drag jitter around a verified orbit. Otherwise follow the
      // measured rotation, even when the eye is completely stationary.
      if (orbit) smooth(angular, w, 1 - Math.exp(-dt / 0.1));
      else angular.copy(w);
    }

    return HORIZONS.map((ahead, i) => {
      const plan = strategy === "planned" && sample.planned?.[i];

      if (plan) return { ...plan, ahead, source: "flight", confidence: 1 };

      if (reset || (!velocity.lengthSq() && !angular.lengthSq() && !zoom))
        return {
          eye: sample.eye,
          rotation: sample.rotation,
          fov: sample.fov,
          ahead,
          source: "hold",
          confidence: 0,
        };

      // During a change of course trust only a short continuation. Bound
      // turns so a mouse flick cannot imply several laps of the harbour.
      const lead =
        strategy === "linear"
          ? ahead
          : Math.min(
              ahead,
              0.1 + Math.min(1, 1.5 * consistency) * ahead,
              Math.PI / 2 / Math.max(1e-6, angular.length())
            );

      const turn = new Quaternion().setFromAxisAngle(
        angular.clone().normalize(),
        angular.length() * lead
      );

      // Without a verified pivot, looking around needn't change the
      // direction of travel. Extrapolate translation independently.
      const future = eye.clone();
      let source: Forecast["source"] = "motion";

      if (
        strategy !== "linear" &&
        sample.dollyTo !== undefined &&
        sample.pivot &&
        prior.pivot
      ) {
        // Zoom can travel kilometres in a fraction of a second on the
        // map. Bound radial motion by the commanded distance. The target
        // itself can still be moving sideways.
        const centre = vector(sample.pivot);
        const last = vector(prior.pivot);
        const ratio = lead / (sample.time - prior.time);
        const radius = eye.distanceTo(centre);
        const change = ratio * (radius - vector(prior.eye).distanceTo(last));
        const end = sample.dollyTo - radius;

        const travel = Math.max(
          Math.min(0, end),
          Math.min(Math.max(0, end), change)
        );

        future
          .sub(centre)
          .setLength(radius + travel)
          .applyQuaternion(turn)
          .add(centre);
        future.addScaledVector(centre.sub(last), ratio);
        source = "dolly";
      } else if (orbit) {
        future.sub(orbit).applyQuaternion(turn).add(orbit);
        source = "orbit";
      } else future.addScaledVector(velocity, lead);

      return {
        eye: future.toArray(),
        rotation: turn
          .multiply(rotation(sample.rotation))
          .normalize()
          .toArray(),
        fov: Math.min(179, Math.max(0.01, sample.fov + zoom * lead)),
        ahead,
        source,
        confidence: (consistency * (lead / ahead)) / (1 + ahead),
      };
    });
  };
}
