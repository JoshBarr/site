// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { WebGPURenderer } from "three/webgpu";
import { rainFieldFor } from "../../src/components/scene/clouds/rainField";
import { bindingsFor } from "../../src/components/scene/lighting/bindings";
import {
  type CloudWeather,
  useCloudWeather,
} from "../../src/components/scene/clouds/useCloudWeather";

const conditions = {
  time: "2026-11-10T00:00:00Z",
  cloudCover: 0.65,
  cloudBase: 900,
  visibility: 30000,
  humidity: 0.7,
  precipitation: 2,
  wind: { speed: 7, direction: 340 },
  windAloft: { speed: 10, direction: 340 },
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("keeps one rain binding through observations, map view and return to forecast", () => {
  // Exercise weather updates before the baked noise arrives.
  vi.stubGlobal("fetch", () => new Promise(() => {}));
  vi.useFakeTimers();
  const renderer = new WebGPURenderer();
  const field = rainFieldFor(renderer);
  const { rainfall } = bindingsFor(renderer);
  const step = vi.spyOn(field, "stepRainField");
  const initialProps: CloudWeather = { conditions, radar: [] };

  const { result, rerender } = renderHook(
    (props: CloudWeather) => useCloudWeather(renderer, props),
    { initialProps }
  );

  const { rain } = result.current;
  const forecast = rain.extinction.value;
  expect(forecast).toBeGreaterThan(0);
  expect(rainfall.value).toBe(2);
  act(() => vi.advanceTimersByTime(1000));
  expect(step).toHaveBeenCalledOnce();

  const gauges = [{ x: 0, z: 0, rate: 4 }];
  rerender({ conditions, gauges });
  expect(result.current.precipitation).toBe(4);
  // The roads are wet by what's measured, not by the forecast.
  expect(rainfall.value).toBe(4);
  expect(rain.extinction.value).toBeGreaterThan(forecast);
  expect(field.deck.value).toBe(1);
  act(() => vi.advanceTimersByTime(2000));
  expect(step).toHaveBeenCalledOnce();

  rerender({ conditions, gauges, hidden: true });
  expect(rain.extinction.value).toBe(0);
  expect(rainfall.value).toBe(0);
  expect(field.deck.value).toBe(0);
  rerender({ conditions, gauges: [{ ...gauges[0], rate: 0 }] });
  expect(result.current.precipitation).toBe(0);
  expect(rainfall.value).toBe(0);
  rerender({ conditions });
  expect(result.current.rain).toBe(rain);
  expect(rain.extinction.value).toBe(forecast);
});
