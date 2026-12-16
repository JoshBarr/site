import { rendererKey } from "./rendererKey";
import { Matrix4, Mesh, Vector3 } from "three/webgpu";
import { describe, expect, it, vi } from "vitest";
import {
  NEAR_SHADOW_LAYER,
  shadowMode,
} from "../../src/components/scene/environment";
import { BuildingIndex } from "../../src/components/scene/buildings/manifest";
import { MidCoverage } from "../../src/components/scene/buildings/midCoverage";
import {
  MovingBounds,
  NearActivity,
  rotorSpan,
  snapMargin,
  stableCentre,
  stableExtent,
  trackingSpan,
} from "../../src/components/scene/landmarks/cascades";
import {
  LiveRegion,
  castersFor,
} from "../../src/components/scene/landmarks/liveShadow";
import { createTurbineObject } from "../../src/components/scene/landmarks/WindTurbines";
import {
  E_44,
  SWT_2_3_82,
} from "../../src/components/scene/landmarks/turbineModels";

const {
  beginLiveFrame,
  requestLiveShadow,
  liveShadowLight,
  liveBounds,
  nearShadowLight,
} = castersFor(rendererKey());

describe("cached cascades", () => {
  it("defaults to the adaptive split and preserves the comparison modes", () => {
    const select = (query: string, virtual = false) =>
      shadowMode(new URLSearchParams(query), virtual);

    expect(select("")).toBe("split");
    expect(select("csm=split")).toBe("split");
    expect(select("csm")).toBe("cached");
    expect(select("csm=off")).toBe("classic");
    expect(select("liveshadows")).toBe("live");
    expect(select("vsm=world&csm=split", true)).toBe("virtual");
  });

  it("keeps the previous grid through small reversals and can jump several steps", () => {
    expect(stableCentre(51, 100, 0)).toBe(0);
    expect(stableCentre(76, 100, 0)).toBe(100);
    expect(stableCentre(61, 100, 0)).toBe(0);
    expect(stableCentre(49, 100, 100)).toBe(100);
    expect(stableCentre(-465, 100, 100)).toBe(-500);
    expect(stableCentre(45, 0, 100)).toBe(45);
  });

  it("keeps a target inside the mid map at the limit of grid reuse", () => {
    const half = 400;
    const step = 100;

    for (let x = -2000; x <= 2000; x++) {
      const target = x + half - snapMargin(step);
      const old = Math.round((x - 30) / step) * step;
      const next = stableCentre(x, step, old);
      expect(Math.abs(target - next)).toBeLessThanOrEqual(half);
    }
  });

  it("expands as soon as coverage runs out and delays shrinking", () => {
    expect(stableExtent(513, 2, 512)).toBe(1024);
    expect(stableExtent(511, 2, 1024)).toBe(1024);
    expect(stableExtent(470, 2, 1024)).toBe(512);
  });

  it("retains motion requests while waiting for a turn and wakes after a load", () => {
    const activity = new NearActivity();
    const view = new Matrix4();
    const projection = new Matrix4();
    const interval = () => activity.interval(view, projection, 1, false);
    activity.rendered(view, projection, 1);
    expect(interval()).toBe(1);
    view.makeTranslation(1, 0, 0);
    expect(interval()).toBe(0.2);
    activity.request();
    expect(interval()).toBe(0.1);
    expect(interval()).toBe(0.1);
    activity.rendered(view, projection, 1);
    expect(interval()).toBe(1);
    expect(activity.interval(view, projection, 2, false)).toBe(0.1);
    expect(activity.interval(view, projection, 1, true)).toBe(0.1);
    projection.makeScale(2, 2, 1);
    expect(interval()).toBe(0.2);
  });

  it("fits both rotor models at a finer pitch with room for admission", () => {
    for (const { rotorRadius, overhang } of [E_44, SWT_2_3_82]) {
      const region = new LiveRegion();
      const hub = new Vector3(200, 450, -600);
      const extent = rotorSpan(rotorRadius, overhang);
      expect(extent).toBeLessThan(128);
      region.begin(true, hub, extent / 2);
      expect(region.owns("rotor", hub, rotorRadius + overhang, true)).toBe(
        true
      );
    }
  });

  it("includes motion overlapping a map edge but ignores distant casters", () => {
    const activity = new NearActivity();
    const clip = new Matrix4().makeScale(0.01, 0.01, 0.01);
    expect(activity.intersects(new Vector3(111, 0, 0), 10, clip, 100)).toBe(
      false
    );
    expect(activity.intersects(new Vector3(109, 0, 0), 10, clip, 100)).toBe(
      true
    );
  });

  it("draws contiguous sites by model in the near pass and keeps every camera instance", () => {
    nearShadowLight.position.set(0, 0, 300);
    nearShadowLight.updateMatrixWorld();
    const { camera } = nearShadowLight.shadow;
    Object.assign(camera, { left: -100, right: 100, top: 100, bottom: -100 });
    camera.updateProjectionMatrix();

    const farms = [
      { model: SWT_2_3_82, positions: [0, 40, 800, -30] },
      { model: E_44, positions: [800, 0] },
    ];

    const turbines = createTurbineObject(
      farms.map(({ model, positions }) => ({
        model,
        positions: positions.map((x): [number, number, number] => [x, 0, 0]),
      })),
      true,
      true
    );

    turbines.selectCasters?.(nearShadowLight);
    const main = turbines.object.children[0];
    const near = turbines.object.getObjectByName("near turbines");

    if (!(near instanceof Mesh && main instanceof Mesh))
      throw new Error("Missing pooled turbine pass");

    expect(main.layers.isEnabled(NEAR_SHADOW_LAYER)).toBe(false);
    expect(near.layers.mask).toBe(1 << NEAR_SHADOW_LAYER);
    expect(near.geometry.attributes.pose).toBe(main.geometry.attributes.pose);
    const args = main.geometry.indirect.array;
    expect([args[1], args[6]]).toEqual([4, 2]);
    const draws = near.geometry.indirect.array;
    expect(near.geometry.indirectOffset).toEqual([0, 20, 40]);
    expect([draws[1], draws[4], draws[6], draws[9]]).toEqual([2, 0, 1, 3]);
    expect([draws[10], draws[11], draws[12], draws[14]]).toEqual([
      args[5],
      1,
      args[7],
      5,
    ]);
    turbines.dispose();
  });

  it("reserves room for a followed plane between ownership decisions", () => {
    const speed = 140;
    const length = 60;
    const region = new LiveRegion();
    region.begin(true, new Vector3(), trackingSpan(length, speed) / 2);
    expect(
      region.owns(
        "plane",
        new Vector3(speed * 0.15, 0, 0),
        length * 0.65 + 10,
        true
      )
    ).toBe(true);
    expect(trackingSpan(12, 15)).toBe(64);
  });
});

describe("moving shadow groups", () => {
  it("waits for the camera to settle only for distant groups", () => {
    const bounds = new MovingBounds();
    const focus = new Vector3();
    const eye = new Vector3();

    const take = (distance: number) => {
      bounds.include(new Vector3(distance, 0, 0), 8);

      return bounds.take(focus, 1200, eye);
    };

    bounds.updateView(true, 1);
    expect(take(150)).toBe(64);
    expect(take(1000)).toBe(0);
    bounds.updateView(false, 0.2);
    expect(take(1000)).toBe(0);
    bounds.updateView(false, 0.06);
    expect(take(1000)).toBe(64);
    bounds.updateView(true, 0.01);
    expect(take(1000)).toBe(0);
  });

  it("admits a moving group with clearance and consumes its bounds only once", () => {
    const bounds = new MovingBounds();
    const focus = new Vector3();
    const region = new LiveRegion();
    const first = new Vector3(900, 0, 80);
    const second = new Vector3(1000, 0, 80);
    bounds.include(first, 8);
    bounds.include(second, 8);
    const width = bounds.take(focus, 1200, first);
    expect(width).toBe(160);
    expect(focus.x).toBeCloseTo(950);
    expect(bounds.take(new Vector3(), 1200, first)).toBe(0);
    region.begin(true, focus, width / 2);
    expect(region.owns("first", first, 8, true)).toBe(true);
    second.x += 6;
    expect(region.owns("second", second, 8, true)).toBe(true);
    second.x += 40;
    expect(region.owns("miss", second, 8, true)).toBe(false);
  });

  it("declines groups that lose resolution or cover too much of the scene", () => {
    const group = new MovingBounds();
    const focus = new Vector3();
    group.include(focus, 150);
    expect(group.take(focus, 1200, focus)).toBe(0);
    group.include(focus, 300);
    expect(group.take(focus, 16000, focus)).toBe(0);
    group.include(focus, 8);
    expect(group.take(focus, 1200, focus)).toBe(64);
  });

  it("reuses depth until the next tick but refreshes on refit or fast motion", () => {
    const shadow = liveShadowLight.shadow;
    beginLiveFrame(0.2, 0, true);
    requestLiveShadow(true);
    expect(shadow.needsUpdate).toBe(true);
    beginLiveFrame(0.2, 0.06);
    requestLiveShadow(true);
    expect(liveBounds.value.z).toBe(0.2);
    expect(shadow.needsUpdate).toBe(false);
    beginLiveFrame(0.2, 0.05);
    requestLiveShadow(true);
    expect(shadow.needsUpdate).toBe(true);
    beginLiveFrame(0.1, 0.01, true);
    requestLiveShadow(true);
    expect(shadow.needsUpdate).toBe(true);
    beginLiveFrame(0.1, 0.01);
    requestLiveShadow(true);
    expect(shadow.needsUpdate).toBe(false);
    requestLiveShadow();
    expect(shadow.needsUpdate).toBe(true);
    beginLiveFrame(0.1, 0.01);
    expect(liveBounds.value.z).toBe(0);
    beginLiveFrame(0.1, 0.01);
    requestLiveShadow(true);
    expect(shadow.needsUpdate).toBe(true);
    beginLiveFrame(0);
  });
});

describe("mid-map coverage", () => {
  const index = new BuildingIndex({
    origin: [0, 0],
    rootSize: 2048,
    attribution: "",
    encoding: { rel: { min: 0, range: 1 }, ground: { min: 0, range: 1 } },
    levels: [5, 7].map((level) => ({
      level,
      error: 0,
      tiles: [0, 1].map((x) => [x, 0, 0, 0, 1, 1, 0, 0, 1, 1]),
    })),
  });

  const [parent, other] = index.roots;
  const [a, b] = parent.children;

  it("retains a caster across a camera turn and discards evicted ranges", () => {
    const mid = new MidCoverage();
    mid.begin();
    mid.include(a);
    mid.refresh(() => true);
    mid.begin();
    expect(mid.missing).toBe(false);
    mid.include(b);
    expect(mid.missing).toBe(true);
    const draw = vi.fn(() => true);
    mid.refresh(draw);
    expect(draw.mock.calls).toEqual([[a]]);
    mid.begin();
    mid.include(a);
    expect(mid.missing).toBe(false);
    mid.refresh(() => false);
    mid.begin();
    mid.include(b);
    expect(mid.missing).toBe(true);
  });

  it("keeps a tile seen between refreshes and never draws both LODs", () => {
    for (const [old, current] of [
      [parent, a],
      [a, parent],
    ]) {
      const mid = new MidCoverage();
      mid.begin();
      mid.include(old);
      mid.refresh(() => true);
      mid.begin();
      mid.include(other);
      mid.begin();
      mid.include(current);
      const draw = vi.fn(() => true);
      mid.refresh(draw);
      expect(draw.mock.calls).toEqual([[other]]);
      mid.begin();
      mid.include(other);
      expect(mid.missing).toBe(false);
      mid.include(old);
      expect(mid.missing).toBe(true);
    }
  });
});
