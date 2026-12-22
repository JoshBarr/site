// @vitest-environment happy-dom
import { Color, Vector3, WebGPURenderer } from "three/webgpu";
import { bindingsFor } from "../../src/components/scene/lighting/bindings";
import { createSunDepth } from "../../src/components/scene/clouds/sunDepth";
import { uniform } from "three/tsl";
import { createCloudShadowMap } from "../../src/components/scene/clouds/shadow";
import { createStagger } from "../../src/components/scene/stagger";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createSkyRest,
  SETTLE,
  skyEmpty,
} from "../../src/components/scene/clouds/clearSky";
import { layersFor } from "../../src/components/scene/clouds/density";
import { shapesFor } from "../../src/components/scene/clouds/layers";
import {
  applyRain,
  createRainUniforms,
} from "../../src/components/scene/clouds/rain";
import { rainFieldFor } from "../../src/components/scene/clouds/rainField";
import type { Conditions } from "../../src/components/scene/weather";
import { sendCompute } from "../../src/components/scene/frame/compute";

// When the clouds' passes rest: under a sky with nothing in it for the
// march to draw, once it's been that way long enough for the history to
// have let go of what it held.

const sky = (cloudCover: number, precipitation = 0): Conditions => ({
  time: new Date(0).toISOString(),
  cloudCover,
  cloudBase: 900,
  visibility: 30000,
  humidity: 0.7,
  precipitation,
  wind: { speed: 7, direction: 340 },
  windAloft: { speed: 10, direction: 340 },
});

const renderer = new WebGPURenderer();
const cloudLayers = layersFor(renderer);
const { deckLid } = cloudLayers;
const rainField = rainFieldFor(renderer);
const rain = createRainUniforms();

/** Sets the sky's uniforms as Clouds does, `shown` or hidden (the map). */
function set(conditions: Conditions, shown = true) {
  const shapes = shapesFor(conditions, shown);

  deckLid.value = shown ? shapes.lid : 0;
  cloudLayers.low.shape.value.set(...shapes.low);
  cloudLayers.mid.shape.value.set(...shapes.mid);
  cloudLayers.cirrus.shape.value.set(...shapes.cirrus);
  applyRain(shown ? conditions : { ...conditions, precipitation: 0 }, rain);
}

afterEach(() => {
  set(sky(0));
  rainField.deck.value = 0;
});

describe("skyEmpty", () => {
  it("is a sky with no cloud and no rain", () => {
    set(sky(0));

    expect(skyEmpty(cloudLayers, rain)).toBe(true);
  });

  it("isn't with a trace of cloud", () => {
    set(sky(0.02));

    expect(skyEmpty(cloudLayers, rain)).toBe(false);
  });

  it("isn't with only a sheet of cirrus", () => {
    set(sky(0));
    cloudLayers.cirrus.shape.value.y = 0.15;

    expect(skyEmpty(cloudLayers, rain)).toBe(false);
  });

  it("isn't while rain's falling, or a deck's closed over where it's measured", () => {
    set(sky(0, 2));

    expect(skyEmpty(cloudLayers, rain)).toBe(false);

    set(sky(0));
    rainField.deck.value = 1;

    expect(skyEmpty(cloudLayers, rain)).toBe(false);
  });

  it("is an overcast sky that's hidden", () => {
    set(sky(1, 4), false);

    expect(skyEmpty(cloudLayers, rain)).toBe(true);
  });
});

describe("createSkyRest", () => {
  it("rests once the sky's been empty long enough for the history to settle", () => {
    const resting = createSkyRest();

    for (let frame = 0; frame < SETTLE; frame++) {
      expect(resting(true)).toBe(false);
    }

    expect(resting(true)).toBe(true);
    expect(resting(true)).toBe(true);
  });

  it("stops the frame there's cloud again, and waits as long the next time", () => {
    const resting = createSkyRest();

    for (let frame = 0; frame <= SETTLE; frame++) resting(true);

    expect(resting(false)).toBe(false);
    expect(resting(true)).toBe(false);

    for (let frame = 1; frame < SETTLE; frame++) resting(true);

    expect(resting(true)).toBe(true);
  });
});

describe("cloud shadow map", () => {
  it("clears once and wakes immediately for each shadow-casting layer", () => {
    renderer.setClearColor(0x123456, 0.5);

    const clear = vi.spyOn(renderer, "clearColor").mockImplementation(() => {
      expect(renderer.getClearColor(new Color()).getHex()).toBe(0xffffff);
      expect(renderer.getClearAlpha()).toBe(1);
    });

    const render = vi.spyOn(renderer, "render").mockImplementation(() => {});
    vi.spyOn(renderer, "setRenderTarget").mockImplementation(() => {});

    const map = createCloudShadowMap(
      uniform(new Vector3(0, 1, 0)),
      cloudLayers
    );

    const schedule = createStagger({ on: true });
    schedule.drive();

    const frame = (delta = 0.01, jump: "cut" | "seek" | null = null) => {
      schedule.begin();
      map.update(renderer, 0, 0, delta, jump, schedule);
    };

    set(sky(0));
    frame();
    frame(1);
    expect(clear).toHaveBeenCalledTimes(1);
    expect(render).not.toHaveBeenCalled();
    expect(renderer.getClearColor(new Color()).getHex()).toBe(0x123456);
    expect(renderer.getClearAlpha()).toBe(0.5);

    for (const add of [
      () => (cloudLayers.low.shape.value.z = 0.2),
      () => (cloudLayers.mid.shape.value.z = 0.2),
      () => (deckLid.value = 0.1),
      () => (rainField.deck.value = 1),
    ]) {
      render.mockClear();
      clear.mockClear();
      add();
      frame();
      expect(render).toHaveBeenCalledTimes(1);
      frame(0.11);
      expect(render).toHaveBeenCalledTimes(1);
      frame(0.11);
      expect(render).toHaveBeenCalledTimes(2);
      frame(0.01, "cut");
      frame(0.01, "seek");
      expect(render).toHaveBeenCalledTimes(4);
      set(sky(0));
      rainField.deck.value = 0;
      frame();
      frame(1);
      expect(render).toHaveBeenCalledTimes(4);
      expect(clear).toHaveBeenCalledTimes(1);
    }
  });
});

it("rebuilds the whole sun-depth volume when moonlight returns", async () => {
  const renderer = new WebGPURenderer();
  // What each frame's compute pass was sent for the map.
  const sent: unknown[] = [];
  vi.spyOn(renderer, "compute").mockImplementation((nodes) => {
    sent.push(...[nodes].flat());
  });
  vi.spyOn(renderer, "compileComputeAsync").mockResolvedValue(undefined);
  const map = createSunDepth(4, false, layersFor(renderer));

  const frame = () => {
    map.update(renderer, 0, 0);
    sendCompute(renderer);
  };

  const { sunIntensity } = bindingsFor(renderer);
  const previous = sunIntensity.value;

  try {
    sunIntensity.value = 1;
    frame();
    await vi.waitFor(() => {
      frame();
      expect(map.ready.value).toBe(1);
    });
    const [whole] = sent;
    expect(whole).toBeDefined();
    frame();
    expect(sent.at(-1)).not.toBe(whole);
    sent.length = 0;

    sunIntensity.value = 0;
    frame();
    expect(sent).toEqual([]);
    expect(map.ready.value).toBe(0);

    sunIntensity.value = 0.001;
    frame();
    expect(sent).toEqual([whole]);
    expect(map.ready.value).toBe(1);
  } finally {
    sunIntensity.value = previous;
    map.dispose();
  }
});
