import {
  levelsFor,
  previewAngle,
  type Detail,
  type PreviewModel,
} from "../../src/components/scene/models/preview";

type Visible = Exclude<Detail, "Hidden">;

export interface Cut {
  fine: Visible;
  coarse: Visible;
  start: number;
  end: number;
}

/** Authored hard cuts and actual overlap intervals, in ascending CSS pixels.
 * Never compare a model with an intentional cull or a fallback. */
export function cutsFor(item: PreviewModel, height: number) {
  const angle = previewAngle(height);

  const sizes =
    item.thresholds instanceof Function
      ? item.thresholds(angle)
      : item.thresholds;

  const levels = levelsFor(item);
  const cuts: Cut[] = [];

  if (item.overlap) {
    for (let i = 1; i < sizes.length; i++) {
      const start = sizes[i - 1],
        end = sizes[i];

      if (end <= start) continue;
      const active = item.overlap(item.length / ((start + end) * 0.5 * angle));

      for (let j = 1; j < active.length; j++) {
        const fine = active[j - 1],
          coarse = active[j];

        const prior = cuts.find(
          (c) => c.fine === fine && c.coarse === coarse && c.end === start
        );

        if (prior) prior.end = end;
        else cuts.push({ fine, coarse, start, end });
      }
    }
  } else {
    if (sizes.length !== levels.length - 1)
      throw Error("Ambiguous cuts for " + item.name);

    for (let i = 0; i < sizes.length; i++) {
      const fine = levels[levels.length - i - 2],
        coarse = levels[levels.length - i - 1];

      if (fine === "Hidden" || coarse === "Hidden") continue;
      cuts.push({ fine, coarse, start: sizes[i], end: sizes[i] });
    }
  }

  return cuts;
}

export interface Trial {
  pair?: string;
  candidate?: string;
  frame?: number;
  height: number;
  dpr: number;
  sizes?: number[];
}

// A trial can remove a mesh tier or change the atlas size. Keep the
// authored transition's grid and fine draw identical for both runs.
export function planTrial(item: PreviewModel, options: Trial) {
  const { height, dpr, pair, frame, candidate, sizes } = options;
  const levels = levelsFor(item);

  if (frame !== undefined && !item.atlas?.frames.includes(frame))
    throw Error(item.name + " cannot bake " + frame + " px frames");

  if (candidate && !pair) throw Error("Choose the transition with --pair");

  const selected = cutsFor(item, height).filter(
    (c) => !pair || c.fine + "-" + c.coarse === pair
  );

  const cuts = selected
    .map((cut) => {
      let { coarse } = cut;

      if (candidate) {
        const level = levels.find((id) => id === candidate);

        if (
          !level ||
          level === "Hidden" ||
          levels.indexOf(level) <= levels.indexOf(coarse)
        )
          throw Error(
            "Expected a visible level after " + coarse + " for " + item.name
          );
        coarse = level;
      }

      const { start, end } = cut;

      const grid = sizes ?? [
        start * 0.5,
        start * 0.75,
        start,
        (start + end) / 2,
        end,
        end * 1.25,
        end * 1.5,
      ];

      const steps = Array.from(new Set(grid)).sort((a, b) => a - b);

      return { ...cut, coarse, steps };
    })
    .filter((c) => frame === undefined || c.coarse === "Far");

  if (!cuts.length) throw Error("No matching visible cuts for " + item.name);

  const frames = new Set<number>();

  for (const cut of cuts) {
    if (cut.coarse !== "Far" || !item.bakeInfo) continue;

    for (const pixels of cut.steps)
      frames.add(frame ?? item.bakeInfo(pixels * dpr).size);
  }

  return { cuts, recipe: item.atlas?.recipe, frames: [...frames] };
}

export interface Capture {
  /** Linear RGBA8, same model and lighting, only the clear colour changes. */
  black: Uint8Array;
  white: Uint8Array;
  /** Self-lit windows and hull glow against black with all lights off. */
  emission?: Uint8Array;
}

const clamp = (x: number) => Math.min(1, Math.max(0, x));

const srgb = (x: number) =>
  x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;

// Alpha-to-coverage and alpha testing don't necessarily store the sample
// fraction in output alpha. The uncovered samples transmit the clear colour.
function coverage({ black, white, emission }: Capture, size: number) {
  const n = size * size;

  if (
    black.length !== n * 4 ||
    white.length !== n * 4 ||
    (emission && emission.length !== n * 4)
  )
    throw Error("Mismatched readback");
  const mask = new Float32Array(n);
  let area = 0;

  for (let i = 0; i < n; i++) {
    const j = i * 4;

    const r = white[j] - black[j],
      g = white[j + 1] - black[j + 1],
      b = white[j + 2] - black[j + 2];

    if (Math.max(r, g, b) - Math.min(r, g, b) > 2 || Math.min(r, g, b) < -1)
      throw Error("Unstable black/white coverage capture");

    const a = clamp(1 - (r + g + b) / 765);

    if (a < 0.01) continue;

    if (i < size || i >= n - size || i % size === 0 || i % size === size - 1)
      throw Error("Clipped model. Increase the capture margin.");
    area += a;
    mask[i] = a;
  }

  if (!area) throw Error("No silhouette in capture");

  return { mask, area };
}

// Boundary samples include holes in thin structures. Use the exact nearest
// edge in both directions, including gaps between the leaves of a tree.
function outline(mask: Float32Array, side: number) {
  const points: number[] = [];

  for (let i = 0; i < mask.length; i++) {
    if (
      mask[i] &&
      (!mask[i - 1] || !mask[i + 1] || !mask[i - side] || !mask[i + side])
    )
      points.push(i);
  }

  return points;
}

function distances(a: number[], b: number[], side: number) {
  const rows: number[][] = Array.from({ length: side }, () => []);

  for (const i of b) rows[Math.floor(i / side)].push(i % side);

  return a
    .map((i) => {
      const x = i % side,
        y = Math.floor(i / side);

      let min = Infinity;

      // Foliage can have thousands of edge pixels. Search nearby rows
      // first, stopping as soon as the vertical offset alone is too large.
      for (let d = 0; d < side && d * d < min; d++) {
        for (let r = y - d; r <= y + d; r += Math.max(1, 2 * d)) {
          if (r < 0 || r >= side) continue;

          for (const col of rows[r])
            min = Math.min(min, (col - x) ** 2 + d * d);
        }
      }

      return Math.sqrt(min);
    })
    .sort((a, b) => a - b);
}

export function compareLOD(
  fine: Capture,
  coarse: Capture,
  size: number,
  dpr: number
) {
  if (!Number.isInteger(size) || size < 3 || !Number.isFinite(dpr) || dpr <= 0)
    throw Error("Invalid capture grid");

  if (!!fine.emission !== !!coarse.emission)
    throw Error("Missing emission capture");

  const a = coverage(fine, size),
    b = coverage(coarse, size);

  const left = outline(a.mask, size),
    right = outline(b.mask, size);

  const forward = distances(left, right, size),
    backward = distances(right, left, size);

  const percentile = (list: number[]) =>
    list[Math.ceil(list.length * 0.95) - 1];

  let common = 0,
    colour = 0,
    glow = 0,
    glowError = 0,
    lostLight = 0;

  const diff = new Uint8ClampedArray(size * size * 4);

  for (let i = 0; i < a.mask.length; i++) {
    const x = a.mask[i],
      y = b.mask[i],
      shared = Math.min(x, y);

    common += shared;

    let tone = 0,
      light = 0;

    for (let k = 0; k < 3; k++) {
      const j = 4 * i + k;

      if (shared)
        tone +=
          Math.abs(
            srgb(clamp(fine.black[j] / (255 * x))) -
              srgb(clamp(coarse.black[j] / (255 * y)))
          ) / 3;

      if (fine.emission && coarse.emission) {
        const p = fine.emission[j] / 255,
          q = coarse.emission[j] / 255;

        glow += Math.max(p, q) / 3;
        lostLight += Math.max(0, p - q) / 3;
        light += Math.abs(p - q) / 3;
      }
    }

    colour += tone * shared;
    glowError += light;
    // Orange for missing area, blue for extra area, grey for colour, pink for light.
    const grey = shared * tone * 3;
    diff[i * 4] = 255 * (grey + Math.max(0, x - y) + light * 3);
    diff[i * 4 + 1] = 255 * (grey + Math.abs(x - y) * 0.44);
    diff[i * 4 + 2] = 255 * (grey + Math.max(0, y - x) + light * 2);
    diff[i * 4 + 3] = 255;
  }

  const metrics = {
    edge95: Math.max(percentile(forward), percentile(backward)) / dpr,
    edgeMax: Math.max(forward.at(-1)!, backward.at(-1)!) / dpr,
    area: a.area / (dpr * dpr),
    lost: (a.area - common) / a.area,
    gained: (b.area - common) / a.area,
    coverage: 1 - common / (a.area + b.area - common),
    colour: common ? colour / common : 1,
    emission: glow ? glowError / glow : null,
    emissionArea: fine.emission ? glowError / (dpr * dpr) : null,
    lostLight: glow ? lostLight / glow : null,
  };

  return { metrics, diff, fine: a.mask, coarse: b.mask };
}

export type Metrics = ReturnType<typeof compareLOD>["metrics"];
