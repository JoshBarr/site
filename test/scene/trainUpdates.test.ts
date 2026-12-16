// @vitest-environment happy-dom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RailNetwork } from "../../src/components/scene/trains/network";
import { useRuns } from "../../src/components/scene/trains/useRuns";
import type { Train } from "../../src/lib/trains";
import { originIndex } from "../fixtures/terrain";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("keeps the last complete train update during fitting and cancels it on a seek", () => {
  vi.useFakeTimers();
  const index = originIndex();

  const network = new RailNetwork(
    {
      flags: { tunnel: 1, bridge: 2, model: 4 },
      nodes: [0, 0, 0, 0, 500, 0, 0, 1000, 0],
      ways: [[0, 0, 1, 2]],
      platforms: [],
    },
    index
  );

  const stations: [number, number][] = [];
  const epoch = Date.now();

  const train = (id: string): Train => ({
    id,
    line: "JVL",
    direction: 0,
    bearing: 0,
    position: [0, 600],
    time: epoch,
    trail: [
      [0, 400, epoch - 10000],
      [0, 600, epoch],
    ],
  });

  // Each search takes more than the frame's allowance.
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => (now += 3));

  const frame = () =>
    act(() => {
      vi.advanceTimersToNextFrame();
    });

  const { result, rerender } = renderHook(
    ({ trains, time }) => useRuns(trains, network, index, stations, time),
    { initialProps: { trains: [train("a")], time: epoch } }
  );

  const ids = () => result.current.map((run) => run.train.id);

  frame();
  expect(ids()).toEqual([]);
  frame();
  expect(ids()).toEqual(["a"]);
  rerender({ trains: [train("b"), train("c")], time: epoch });
  frame();
  expect(ids()).toEqual(["a"]);
  frame();
  frame();
  expect(ids()).toEqual(["a"]);
  frame();
  expect(ids()).toEqual(["b", "c"]);

  const match = vi.spyOn(network, "candidates");
  rerender({ trains: [train("d"), train("e")], time: epoch });
  frame();
  expect(match).toHaveBeenCalledTimes(2);
  rerender({ trains: [], time: epoch + 1000 });
  expect(ids()).toEqual([]);
  frame();
  expect(match).toHaveBeenCalledTimes(2);
  expect(ids()).toEqual([]);
});
