// Double precision reference for short rays. All colours are linear radiance.
type RGB = readonly [number, number, number];

interface Transport {
  light: RGB;
  transmission: number;
}

const empty: Transport = { light: [0, 0, 0], transmission: 1 };

function checkDistance(distance: number) {
  if (!Number.isFinite(distance) || distance < 0) {
    throw new RangeError("Expected a finite, nonnegative ray length");
  }
}

function checkExtinction(extinction: number) {
  if (!Number.isFinite(extinction) || extinction < 0) {
    throw new RangeError("Expected finite, nonnegative extinction");
  }
}

/** The boundary supplies light travelling towards the observer. */
export function through(front: Transport, behind: RGB): RGB {
  const { light, transmission } = front;

  return [
    light[0] + transmission * behind[0],
    light[1] + transmission * behind[1],
    light[2] + transmission * behind[2],
  ];
}

export function join(near: Transport, far: Transport): Transport {
  return {
    light: through(near, far.light),
    transmission: near.transmission * far.transmission,
  };
}

/** Constant extinction (/m) and emission plus in-scattering (linear RGB/m). */
export function segment(
  length: number,
  extinction: number,
  source: RGB
): Transport {
  checkDistance(length);
  checkExtinction(extinction);
  const tau = length * extinction;
  // Integral of exp(-extinction * s) ds, retaining thin and purely emissive media.
  const weight = tau === 0 ? length : -Math.expm1(-tau) / extinction;

  return {
    light: [source[0] * weight, source[1] * weight, source[2] * weight],
    transmission: Math.exp(-tau),
  };
}

interface Medium {
  /** Signed distances along the ray, metres. Entry can be behind the eye. */
  enter: number;
  exit: number;
  extinction: number;
  source: RGB;
}

/**
 * Integrate from the eye to the first opaque hit, or to the near edge of
 * the distant sky. Inside a cloud both air and cloud act on the same light.
 */
export function integrate(
  distance: number,
  media: readonly Medium[]
): Transport {
  checkDistance(distance);
  const cuts = new Set([0, distance]);

  for (const { enter, exit, extinction } of media) {
    if (!Number.isFinite(enter) || !Number.isFinite(exit) || exit < enter) {
      throw new RangeError("Expected finite, ordered medium boundaries");
    }

    checkExtinction(extinction);

    if (enter > 0 && enter < distance) cuts.add(enter);

    if (exit > 0 && exit < distance) cuts.add(exit);
  }

  const ordered = Array.from(cuts).sort((a, b) => a - b);
  let path = empty;

  for (let i = 1; i < ordered.length; i++) {
    const start = ordered[i - 1];
    const end = ordered[i];
    let extinction = 0;
    const source: [number, number, number] = [0, 0, 0];

    for (const medium of media) {
      if (medium.enter > start || medium.exit <= start) continue;

      extinction += medium.extinction;

      for (let channel = 0; channel < 3; channel++) {
        source[channel] += medium.source[channel];
      }
    }

    path = join(path, segment(end - start, extinction, source));
  }

  return path;
}

type Boundary =
  | { kind: "surface" | "sky"; distance: number; radiance: RGB }
  | { kind: "fogged"; radiance: RGB };

/** A forward colour already at the eye cannot supply a new surface boundary. */
export function atEye(boundary: Boundary, media: readonly Medium[]): RGB {
  if (boundary.kind === "fogged") return boundary.radiance;

  return through(integrate(boundary.distance, media), boundary.radiance);
}
