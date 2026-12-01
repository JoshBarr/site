import { describe, expect, it } from "vitest";
import { Vector3 } from "three/webgpu";
import { snap } from "../../src/components/scene/landmarks/nearShadow";

// The shadow maps that follow the view are fitted again only when their
// centre crosses a step: across the light's view, and along it.

describe("a shadow map's centre", () => {
  it("holds still across and in depth until it crosses a step", () => {
    const at = (x: number, y: number, z: number) => {
      const centre = new Vector3(x, y, z);
      snap(centre, 100, 400);

      return centre;
    };

    const first = at(1010, -2020, 5030);

    // A walk's worth of frames: the target a few metres on each way.
    expect(at(1013, -2018, 5036).equals(first)).toBe(true);
    expect(at(1040, -2049, 5190).equals(first)).toBe(true);
    expect(first.toArray()).toEqual([1000, -2000, 5200]);

    // Past half a step in depth alone, it's a new fit.
    expect(at(1010, -2020, 5430).toArray()).toEqual([1000, -2000, 5600]);
  });

  it("leaves the depth as it falls with no step given", () => {
    const centre = new Vector3(1010, -2020, 5030);
    snap(centre, 100);

    expect(centre.toArray()).toEqual([1000, -2000, 5030]);
  });
});
