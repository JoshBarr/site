import { describe, expect, it } from "vitest";
import { createBacklog } from "../../src/components/scene/backlog";

// What can wait, held back while the GPU has frames in hand.

/** A GPU that finishes what it's told to, oldest first. */
function slowQueue() {
  const waiting: (() => void)[] = [];

  return {
    queue: {
      onSubmittedWorkDone: () =>
        new Promise<undefined>((resolve) =>
          waiting.push(() => resolve(undefined))
        ),
    },
    async finish(frames: number) {
      for (const done of waiting.splice(0, frames)) done();
      await Promise.resolve();
    },
  };
}

describe("a GPU that's fallen behind", () => {
  it("holds nothing back while it's keeping up", async () => {
    const { queue, finish } = slowQueue();
    const backlog = createBacklog(queue);
    expect(backlog.hold()).toBe(false);

    for (let frame = 0; frame < 20; frame++) {
      expect(backlog.hold()).toBe(false);
      await finish(1);
    }
  });

  it("holds back what can wait until it's caught up", async () => {
    const { queue, finish } = slowQueue();
    const backlog = createBacklog(queue);
    const held = [1, 2, 3, 4].map(() => backlog.hold());
    expect(held).toEqual([false, false, true, true]);
    await finish(3);
    expect(backlog.hold()).toBe(false);
  });

  it("lets a frame through now and then all the same", () => {
    const backlog = createBacklog(slowQueue().queue);
    const held = Array.from({ length: 16 }, () => backlog.hold());
    expect(held.slice(2, 8)).not.toContain(false);
    expect(held[8]).toBe(false);
    expect(held.slice(9, 15)).not.toContain(false);
    expect(held[15]).toBe(false);
  });

  it("gives up where waiting doesn't help, until it's caught up again", async () => {
    const { queue, finish } = slowQueue();
    const backlog = createBacklog(queue);

    for (let frame = 0; frame < 122; frame++) backlog.hold();
    const later = Array.from({ length: 50 }, () => backlog.hold());
    expect(later).not.toContain(true);

    await finish(172);
    const again = [1, 2, 3].map(() => backlog.hold());
    expect(again).toEqual([false, false, true]);
  });

  it("is never behind where there's no telling", () => {
    const backlog = createBacklog(null);
    const held = Array.from({ length: 10 }, () => backlog.hold());
    expect(held).not.toContain(true);
  });
});
