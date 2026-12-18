import { describe, expect, it, vi } from "vitest";
import { Quaternion, Vector3 } from "three/webgpu";
import {
  flightAt,
  type ViewFlight,
} from "../../src/components/scene/frame/flight";
import {
  createPredictor,
  HORIZONS,
  preparationHint,
  type ViewSample,
} from "../../src/components/scene/world/prediction";

const up = new Vector3(0, 1, 0);

const sample = (time: number, x = 0): ViewSample => ({
  time,
  eye: [x, 0, 0],
  rotation: [0, 0, 0, 1],
  fov: 50,
  aspect: 1.6,
  near: 1,
  far: 20000,
});

describe("a camera's future views", () => {
  it("issues short exploration hints, longer flight hints and none at a break", () => {
    const predict = createPredictor();

    for (let i = 0; i < 5; i++) predict(sample(i / 10, i * 10));
    const previous = sample(0.4, 40);
    const now = sample(0.5, 50);
    const moving = predict(now);
    expect(preparationHint(previous, now, moving, false)).toBe(moving[0]);
    const reversal = sample(0.6, 40);
    expect(preparationHint(now, reversal, predict(reversal), false)).toBeNull();

    const flying = {
      ...sample(0.7, 30),
      planned: HORIZONS.map((t) => sample(0.7 + t, 30 - t * 100)),
    };

    const forecasts = predict(flying);
    expect(preparationHint(reversal, flying, forecasts, false)).toBe(
      forecasts[1]
    );
    expect(preparationHint(reversal, flying, forecasts, true)).toBeNull();
    expect(
      preparationHint(reversal, { ...flying, change: "cut" }, forecasts, false)
    ).toBeNull();
    expect(
      preparationHint(reversal, { ...flying, time: 10 }, forecasts, false)
    ).toBeNull();
    expect(preparationHint(undefined, flying, forecasts, false)).toBeNull();
  });

  it("uses elapsed time, including irregular ticks and a stationary camera", () => {
    const predict = createPredictor();
    expect(predict(sample(0, 7)).every((p) => p.source === "hold")).toBe(true);

    for (const t of [0.04, 0.1, 0.22, 0.37]) predict(sample(t, 7 + t * 400));
    const views = predict(sample(0.5, 207));
    expect(views.map((p) => p.ahead)).toEqual(HORIZONS);

    for (const view of views)
      expect(view.eye[0]).toBeCloseTo(207 + 400 * view.ahead);
    expect(views[0].confidence).toBeGreaterThan(views[2].confidence);
    expect(predict(sample(0.51, 207))[2].eye).toEqual([207, 0, 0]);
  });

  it("drops confidence and momentum immediately on reversal", () => {
    const predict = createPredictor();

    for (let i = 0; i < 6; i++) predict(sample(i / 10, i * 10));
    const forward = predict(sample(0.6, 60))[1];
    const back = predict(sample(0.7, 50))[1];
    expect(back.eye[0]).toBeLessThan(50);
    expect(back.eye[0]).toBeGreaterThan(0);
    expect(back.confidence).toBeLessThan(forward.confidence);
  });

  it("turns about a stationary pivot, including quaternion sign changes", () => {
    const predict = createPredictor();

    const at = (time: number): ViewSample => {
      const q = new Quaternion().setFromAxisAngle(up, time);

      return {
        ...sample(time),
        pivot: [0, 0, 0],
        eye: new Vector3(0, 0, 100).applyQuaternion(q).toArray(),
        rotation: q.toArray(),
      };
    };

    for (let i = 0; i < 10; i++) predict(at(i / 10));
    const now = at(1);
    const [x, y, z, w] = now.rotation;
    now.rotation = [-x, -y, -z, -w];
    const view = predict(now)[1];
    expect(view.source).toBe("orbit");
    expect(
      new Vector3(...view.eye).distanceTo(new Vector3(...at(1.75).eye))
    ).toBeLessThan(1e-6);
    expect(
      new Quaternion(...view.rotation).angleTo(
        new Quaternion(...at(1.75).rotation)
      )
    ).toBeLessThan(1e-6);
  });

  it("can pan and zoom without translating or orbiting the eye", () => {
    const predict = createPredictor();

    for (let i = 0; i < 12; i++) {
      const t = i / 10;

      const view = predict({
        ...sample(t),
        rotation: new Quaternion().setFromAxisAngle(up, t / 2).toArray(),
        fov: 50 - t * 5,
        pivot: [0, 0, -20],
      })[0];

      if (i !== 10) continue;
      expect(view.source).toBe("motion");
      expect(view.eye).toEqual([0, 0, 0]);
      expect(view.fov).toBeCloseTo(43.75);
      expect(
        new Quaternion(...view.rotation).angleTo(
          new Quaternion().setFromAxisAngle(up, 0.625)
        )
      ).toBeLessThan(1e-6);
    }
  });

  it.each([
    { change: "cut" as const },
    { change: "seek" as const },
    { time: 3 },
    { time: 0.1 },
    { fov: 5 },
    { aspect: 2 },
  ])("resets on %o", (update) => {
    const predict = createPredictor();
    predict(sample(0, 0));
    predict(sample(0.1, 100));
    const views = predict({ ...sample(0.2, 1000), ...update });
    expect(views.every((v) => v.source === "hold" && v.eye[0] === 1000)).toBe(
      true
    );
  });

  it("accepts a known future, then discards it when the pilot takes control", () => {
    const predict = createPredictor();
    const motion = createPredictor("motion");

    const now = {
      ...sample(0),
      planned: HORIZONS.map((t) => sample(t, 10 * t)),
    };

    expect(predict(now)[1]).toMatchObject({
      source: "flight",
      eye: [7.5, 0, 0],
    });
    expect(motion(now)[1].source).toBe("hold");
    expect(predict(sample(0.1, 5))[2]).toMatchObject({
      source: "hold",
      eye: [5, 0, 0],
    });
  });
});

describe("sampling a scripted trip without moving the scene", () => {
  it("honours the cloud ceiling and early aim, clamps at arrival and never lands", () => {
    const flight: ViewFlight = {
      from: [new Vector3(0, 10, 0), new Vector3(0, 0, -10)],
      to: [new Vector3(100, 10, 0), new Vector3(100, 0, -10)],
      arc: 100,
      duration: 2,
      time: 0.25,
      arrive: vi.fn(),
    };

    const out: [Vector3, Vector3] = [new Vector3(), new Vector3()];
    flightAt(flight, 1, 60, out);
    expect(out[0].toArray()).toEqual([50, 60, 0]);
    expect(out[1]).toEqual(flight.to[1]);
    flightAt(flight, 3, 60, out);
    expect(out[0].distanceTo(flight.to[0])).toBeLessThan(1e-10);
    flightAt({ ...flight, pivot: true }, 1, 60, out);
    expect(out[0].y).toBe(10);
    expect(flight.time).toBe(0.25);
    expect(flight.from[0].x).toBe(0);
    expect(flight.arrive).not.toHaveBeenCalled();
  });
});
