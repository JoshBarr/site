import { describe, expect, it } from "vitest";
import {
  createFollowing,
  type Task,
} from "../../src/components/scene/buses/following";
import type { Run } from "../../src/components/scene/buses/run";
import type { Bus } from "../../src/lib/buses";

// Buses followed along their routes a few a frame (buses/following.ts),
// not all in the frame the feed's answer arrived in. Here following a bus
// takes a millisecond of a clock the test keeps.

const bus = (id: string): Bus => ({
  id,
  route: "14",
  direction: 0,
  position: [0, 0],
  bearing: null,
  time: 0,
  trail: [[0, 0, 0]],
});

function setup() {
  let clock = 0;
  const followed: string[] = [];

  const task: Task = {
    ready: () => true,
    follow(b) {
      clock += 1;
      followed.push(b.id);

      // SAFETY: only who it's of is looked at here.
      return { bus: b } as Run;
    },
    from: undefined,
  };

  return {
    following: createFollowing(() => clock),
    task,
    followed,
    spend: (ms: number) => (clock += ms),
  };
}

const ids = (runs: Run[] | null) => runs?.map((run) => run.bus.id);

describe("following buses a few a frame", () => {
  it("spends no more than a frame's share on them, and hands them all over together", () => {
    const { following, task, followed } = setup();
    following.take(["a", "b", "c", "d", "e"].map(bus));

    expect(following.work(2, task)).toBeNull();
    expect(followed).toEqual(["a", "b"]);
    expect(following.work(2, task)).toBeNull();
    expect(followed).toEqual(["a", "b", "c", "d"]);
    expect(ids(following.work(2, task))).toEqual(["a", "b", "c", "d", "e"]);

    // And then there's nothing to do.
    expect(following.work(2, task)).toBeNull();
    expect(followed).toHaveLength(5);
  });

  it("has nothing to do before there are buses", () => {
    const { following, task } = setup();

    expect(following.work(2, task)).toBeNull();
  });

  it("follows one a frame however long each takes", () => {
    const { following, task, followed } = setup();
    following.take(["a", "b"].map(bus));

    expect(following.work(0, task)).toBeNull();
    expect(followed).toEqual(["a"]);
    expect(ids(following.work(0, task))).toEqual(["a", "b"]);
  });

  it("keeps the run of a bus there's nothing new about", () => {
    const { following, task, followed } = setup();
    const [a, b] = ["a", "b"].map(bus);
    following.take([a, b]);
    const first = following.work(10, task);

    // The feed's next answer: the same `a`, and `b` with a new fix.
    following.take([a, { ...b, time: 20_000 }]);
    const second = following.work(10, task);

    expect(followed).toEqual(["a", "b", "b"]);
    expect(second?.[0]).toBe(first?.[0]);
    expect(second?.[1]).not.toBe(first?.[1]);
  });

  it("hands nothing over when every run's the one it handed over last", () => {
    const { following, task } = setup();
    const buses = ["a", "b"].map(bus);
    following.take(buses);
    expect(following.work(10, task)).toHaveLength(2);

    following.take([...buses]);
    expect(following.work(10, task)).toBeNull();

    // One fewer is news.
    following.take([buses[0]]);
    expect(ids(following.work(10, task))).toEqual(["a"]);
  });

  it("makes every run again when what they're made from changes", () => {
    const { following, task, followed } = setup();
    const buses = ["a", "b"].map(bus);
    following.take(buses);
    following.work(10, task);

    // The highways have loaded, say.
    following.take(buses);
    following.work(10, { ...task, from: "roads" });

    expect(followed).toEqual(["a", "b", "a", "b"]);
  });

  it("starts over on a new answer, keeping what it had done", () => {
    const { following, task, followed } = setup();
    const [a, b, c] = ["a", "b", "c"].map(bus);
    following.take([a, b, c]);
    expect(following.work(2, task)).toBeNull();

    following.take([c, b, a]);
    expect(ids(following.work(2, task))).toEqual(["c", "b", "a"]);
    expect(followed).toEqual(["a", "b", "c"]);
  });

  it("leaves out a bus there's nothing to place by, and asks again next time", () => {
    const { following, task } = setup();
    const [a, b] = ["a", "b"].map(bus);
    let asked = 0;

    const lost: Task = {
      ...task,
      follow(of) {
        if (of !== b) return task.follow(of);
        asked++;

        return null;
      },
    };

    following.take([a, b]);
    expect(ids(following.work(10, lost))).toEqual(["a"]);

    following.take([b, a]);
    expect(following.work(10, lost)).toBeNull();
    expect(asked).toBe(2);
  });

  it("does what's to be done before a bus can be followed a piece at a time", () => {
    const { following, task, followed, spend } = setup();
    let shapes = 3;

    // Its route's shapes, a millisecond and a half each to put together.
    const cold: Task = {
      ...task,
      ready() {
        if (!shapes) return true;
        shapes--;
        spend(1.5);

        return false;
      },
    };

    following.take([bus("a")]);

    expect(following.work(2, cold)).toBeNull();
    expect(shapes).toBe(1);
    expect(followed).toEqual([]);
    expect(ids(following.work(2, cold))).toEqual(["a"]);
  });

  it("forgets the runs of buses that have gone", () => {
    const { following, task, followed } = setup();
    const [a, b] = ["a", "b"].map(bus);
    following.take([a, b]);
    following.work(10, task);
    following.take([a]);
    following.work(10, task);

    // Back again, the same as it was: followed afresh all the same.
    following.take([a, b]);
    following.work(10, task);

    expect(followed).toEqual(["a", "b", "b"]);
  });
});
