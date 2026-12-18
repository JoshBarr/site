import { useContext, useEffect, useMemo, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  Matrix4,
  PerspectiveCamera,
  Quaternion,
  Spherical,
  Vector3,
} from "three/webgpu";
import { flightAt, type ViewFlight } from "../frame/flight";
import { watchView } from "../frame/viewHistory";
import { FORECAST_PRIORITY } from "../frameOrder";
import { getMapView } from "../mapView";
import { ForecastConsumers, type PrepareView } from "./forecast";
import {
  createPredictor,
  HORIZONS,
  preparationHint,
  type Forecast,
  type ViewSample,
} from "./prediction";

const LIMIT = 5400;

function recorder(
  camera: PerspectiveCamera,
  record: boolean,
  consumers: Set<PrepareView> | null
) {
  const view = watchView(camera);
  const pivot = new Vector3();
  const radius = new Spherical();
  const flown: [Vector3, Vector3] = [new Vector3(), new Vector3()];
  const matrix = new Matrix4();
  const look = new Quaternion();
  const samples: ViewSample[] = [];
  let next = 0;
  let predict = createPredictor();
  let latest: Forecast[] = [];
  let previous: ViewSample | undefined;

  const handle = {
    get latest() {
      return latest;
    },
    reset() {
      samples.length = next = 0;
      latest = [];
      previous = undefined;
      predict = createPredictor();
      view.accept();
    },
    read() {
      return {
        version: 1,
        samples: samples.slice(next).concat(samples.slice(0, next)),
      };
    },
    save() {
      const blob = new Blob([JSON.stringify(handle.read())], {
        type: "application/json",
      });

      const a = document.createElement("a");
      a.download = "wellington-camera.json";
      a.href = URL.createObjectURL(blob);
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };

  return {
    handle,
    observe(
      time: number,
      controls: Target | null,
      flight: ViewFlight | null,
      ceiling: number
    ) {
      const sample: ViewSample = {
        time,
        eye: camera.position.toArray(),
        rotation: camera.quaternion.toArray(),
        fov: camera.getEffectiveFOV(),
        aspect: camera.aspect,
        near: camera.near,
        far: camera.far,
        pivot: controls?.getTarget(pivot, false).toArray(),
        change: view.change() ?? undefined,
      };

      view.accept();

      if (controls && !flight) {
        const end = controls.getSpherical(radius, true).radius;
        const now = controls.getSpherical(radius, false).radius;

        if (Math.abs(end - now) > 0.01) sample.dollyTo = end;
      }

      if (flight) {
        sample.planned = HORIZONS.map((ahead) => {
          const [p, t] = flightAt(flight, flight.time + ahead, ceiling, flown);
          look.setFromRotationMatrix(matrix.lookAt(p, t, camera.up));

          return {
            eye: p.toArray(),
            rotation: look.toArray(),
            fov: sample.fov,
          };
        });
      }

      latest = predict(sample);

      if (consumers) {
        const hint = preparationHint(previous, sample, latest, getMapView());
        previous = sample;

        for (const prepare of consumers) prepare(hint, sample);
      }

      if (record) {
        samples[next] = sample;
        next = (next + 1) % LIMIT;
      }
    },
  };
}

interface Target {
  getTarget(out: Vector3, end: boolean): Vector3;
  getSpherical(out: Spherical, end: boolean): Spherical;
}

declare global {
  var __prediction: ReturnType<typeof recorder>["handle"] | undefined;
}

// Only ?predict retains a trace. ?treeahead also uses the final pose.
// Read its final transform without updating matrices or advancing controls.
export default function PredictionRecorder({
  record,
  controls,
  flight,
  ceiling,
}: {
  record: boolean;
  controls: RefObject<Target | null>;
  flight: RefObject<ViewFlight | null>;
  ceiling: RefObject<number>;
}) {
  const camera = useThree((state) => state.camera);
  const consumers = useContext(ForecastConsumers);

  const observer = useMemo(
    () =>
      camera instanceof PerspectiveCamera
        ? recorder(camera, record, consumers)
        : null,
    [camera, record, consumers]
  );

  useEffect(() => {
    if (!observer || !record) return;
    globalThis.__prediction = observer.handle;

    return () => {
      if (globalThis.__prediction === observer.handle)
        globalThis.__prediction = undefined;
    };
  }, [observer, record]);

  useFrame(({ clock }) => {
    observer?.observe(
      clock.elapsedTime,
      controls.current,
      flight.current,
      ceiling.current
    );
  }, FORECAST_PRIORITY);

  return null;
}
