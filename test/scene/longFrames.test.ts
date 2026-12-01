import { describe, expect, it } from "vitest";
import { createLongFrames } from "../../src/components/scene/longFrames";

// Which frames ran long, and what the frames before them held.

function logged(limit: number | null = 25) {
  const lines: string[] = [];
  const frames = createLongFrames({ limit, log: (line) => lines.push(line) });

  return { frames, lines };
}

describe("long frames", () => {
  it("logs a gap over the limit with what the two frames before held", () => {
    const { frames, lines } = logged();

    frames.frame(0);
    frames.note("turn near");
    frames.frame(16);
    frames.note("tiles 3 (812 KB, 1.9 ms, 0 left)");
    frames.note("chunk first drawn (9.5 MB)");
    // The frame that drew the chunk took 44 ms to hand over to the next.
    frames.frame(60);
    frames.frame(76);

    expect(lines).toEqual([
      "[long frame] 44 ms · last: tiles 3 (812 KB, 1.9 ms, 0 left), " +
        "chunk first drawn (9.5 MB) · before: turn near",
    ]);
    expect(frames.frames).toEqual([
      {
        at: 60,
        ms: 44,
        last: [
          "tiles 3 (812 KB, 1.9 ms, 0 left)",
          "chunk first drawn (9.5 MB)",
        ],
        before: ["turn near"],
      },
    ]);
  });

  it("says so when nothing was noted", () => {
    const { frames, lines } = logged();

    frames.frame(0);
    frames.frame(40);

    expect(lines).toEqual(["[long frame] 40 ms · nothing noted"]);
  });

  it("counts long frames of those drawn, by what was noted", () => {
    const { frames } = logged();

    frames.frame(0);
    frames.note("turn near");
    frames.frame(30);
    frames.note("tiles 2 (300 KB, 0.4 ms, 1 left)");
    frames.frame(46);
    frames.note("tiles 1 (90 KB, 0.1 ms, 0 left)");
    frames.note("spare chunk sent (9.5 MB)");
    frames.frame(90);
    frames.frame(130);

    expect(frames.summary()).toEqual({
      long: 3,
      drawn: 4,
      by: {
        "turn near": 1,
        tiles: 2,
        "spare chunk sent": 2,
      },
      noted: { "turn near": 1, tiles: 2, "spare chunk sent": 1 },
    });
  });

  it("leaves out the gap over a tab that was behind", () => {
    const { frames, lines } = logged();

    frames.frame(0);
    // Hidden: this frame's start isn't one to measure from.
    frames.frame(16, false);
    frames.frame(600);
    frames.frame(616);
    // And a gap too long to be a frame at all.
    frames.frame(5000);

    expect(lines).toEqual([]);
    expect(frames.summary()).toMatchObject({ long: 0, drawn: 2 });
  });

  it("keeps and logs nothing unless asked", () => {
    const { frames, lines } = logged(null);

    frames.note("turn near");
    frames.frame(0);
    frames.frame(100);

    expect(frames.on).toBe(false);
    expect(frames.noted).toEqual([]);
    expect(lines).toEqual([]);
    expect(frames.frames).toEqual([]);
  });
});
