import { describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three/webgpu";
import { scheduleFor } from "../../src/components/scene/stagger";
import { createStillView } from "../../src/components/scene/stillView";

// What's made for a view kept while the camera's still, a few frames at most.

/** A camera with its matrices as a frame would have them. */
function camera() {
  const made = new PerspectiveCamera(50, 16 / 9, 1, 1000);

  made.position.set(0, 100, 200);
  made.updateMatrixWorld();

  return made;
}

/** How many of `frames` frames make it again, made whenever it won't stand. */
function made(
  view: ReturnType<typeof createStillView>,
  frames: number,
  each: (frame: number) => void = () => {},
  size: (frame: number) => [number, number] = () => [1920, 1080]
) {
  const when: number[] = [];

  for (let frame = 0; frame < frames; frame++) {
    each(frame);

    const [width, height] = size(frame);

    if (!view.stands(width, height)) {
      view.made(width, height);
      when.push(frame);
    }
  }

  return when;
}

describe("a still view", () => {
  it("is made on the first frame, then every few with the camera still", () => {
    expect(made(createStillView(camera(), 4), 12)).toEqual([0, 4, 8]);
  });

  it("is made every frame while the camera moves, and kept once it stops", () => {
    const eye = camera();

    const when = made(createStillView(eye, 4), 12, (frame) => {
      if (frame >= 2 && frame < 6) {
        eye.position.x += 1;
        eye.updateMatrixWorld();
      }
    });

    // Moved on frames 2 to 5: each of those, then four frames on from the
    // last.
    expect(when).toEqual([0, 2, 3, 4, 5, 9]);
  });

  it("takes its own turn of the few frames, where the scene counts them", () => {
    const eye = camera();
    const views = [0, 1, 2].map((turn) => createStillView(eye, 4, turn));
    const when: number[][] = [[], [], []];
    const stagger = scheduleFor(eye);
    const release = stagger.drive();

    try {
      for (let frame = 0; frame < 12; frame++) {
        stagger.begin();

        // Moved on the first three frames: all made on each of those.
        if (frame < 3) {
          eye.position.x += 1;
          eye.updateMatrixWorld();
        }

        views.forEach((view, turn) => {
          if (!view.stands(1920, 1080)) {
            view.made(1920, 1080);
            when[turn].push(frame);
          }
        });
      }
    } finally {
      release();
    }

    // The scene's frames count from 1: turn 0 is on its 4th, 8th and 12th.
    expect(when).toEqual([
      [0, 1, 2, 3, 7, 11],
      [0, 1, 2, 4, 8],
      [0, 1, 2, 5, 9],
    ]);
  });

  it("is made again when the lens changes", () => {
    const eye = camera();

    const when = made(createStillView(eye, 8), 6, (frame) => {
      if (frame === 3) {
        eye.fov = 30;
        eye.updateProjectionMatrix();
      }
    });

    expect(when).toEqual([0, 3]);
  });

  it("allows one small step for a depth-tested map on a busy frame", () => {
    const eye = camera();
    const map = createStillView(eye, 4);

    const step = (metres: number, yaw = 0) => {
      eye.position.x += metres;
      eye.rotateY(yaw);
      eye.updateMatrixWorld();
    };

    expect(map.stands(1920, 1080, 5)).toBe(false);
    map.made(1920, 1080);
    step(4, 0.01);
    expect(map.stands(1920, 1080, 5)).toBe(true);
    expect(map.stands(1920, 1080, 5)).toBe(false);

    map.made(1920, 1080);
    step(6);
    expect(map.stands(1920, 1080, 5)).toBe(false);
    map.made(1920, 1080);
    step(0, 0.02);
    expect(map.stands(1920, 1080, 5)).toBe(false);
    map.made(1920, 1080);
    step(1);
    expect(map.stands(960, 540, 5)).toBe(false);
    map.made(1920, 1080);
    eye.fov = 55;
    eye.updateProjectionMatrix();
    expect(map.stands(1920, 1080, 5)).toBe(false);
  });

  it("is made again when the size it's drawn at changes", () => {
    const when = made(
      createStillView(camera(), 8),
      6,
      () => {},
      (frame) => (frame < 2 ? [1920, 1080] : [1280, 720])
    );

    expect(when).toEqual([0, 2]);
  });

  it("is made every frame when it's kept for one", () => {
    expect(made(createStillView(camera(), 1), 4)).toEqual([0, 1, 2, 3]);
  });

  it("isn't taken as made until it's said to be", () => {
    const view = createStillView(camera(), 4);

    // Asked and not made, as while what makes it isn't ready.
    expect(view.stands(1920, 1080)).toBe(false);
    expect(view.stands(1920, 1080)).toBe(false);

    view.made(1920, 1080);

    expect(view.stands(1920, 1080)).toBe(true);
  });
});

it("bounds accumulated translation, roll and age against the producing view", () => {
  const eye = camera();
  const map = createStillView(eye, 4, 1, { movingFrames: 2, degrees: 0.25 });

  const stands = () => {
    eye.updateMatrixWorld();

    return map.stands(1920, 1080, 4);
  };

  map.made(1920, 1080);
  eye.position.x += 3;
  expect(stands()).toBe(true);
  eye.position.x += 2;
  expect(stands()).toBe(false);

  map.made(1920, 1080);
  eye.rotateZ(0.005);
  expect(stands()).toBe(false);
  map.made(1920, 1080);
  eye.position.x += 1;
  expect([stands(), stands(), stands()]).toEqual([true, true, false]);
});
