// The daytime sky as the air makes it: sunlight scattered once on its way
// down, by the air itself (Rayleigh) and by the haze in it (Mie), and some of
// it taken out by the ozone high above both, worked out on a round Earth so
// it holds through sunset and twilight. Luminance only: the scene is grey.
// Everything's relative to the sun above the air, 1.
//
// It gives the scene one account of the light where it had a handful of
// constants: how strong the sun is through the air at its height, how much
// the sky adds and from where, and what the haze glows with.

const off = (
  new URLSearchParams(globalThis.location?.search ?? "").get("off") ?? ""
).split(",");

const EARTH = 6_371_000;

/** Above this, m, there's too little air to count. */
const TOP = 60_000;

/**
 * The air's scattering at sea level, per metre, weighted by how bright the
 * eye finds each colour (5.8, 13.5 and 33.1e-6 for red, green and blue), and
 * the height it thins by e over, m.
 */
const AIR = 1.33e-5;
const AIR_HEIGHT = 8000;

/**
 * A reported visibility is through air and haze together, so what it says
 * is taken out of the light a metre has the air's share in it: the haze is
 * the rest. ?off=airshare for the air counted on top of it, as it was: 5%
 * too much haze in 10 km air, 29% in 50.
 */
const airShared = !off.includes("airshare");

/**
 * What the ozone takes out of the light a metre where it's thickest, weighted
 * as the air's is (0.65, 1.88 and 0.09e-6: it takes the middle of what the
 * eye sees, and scatters none of it on). It's a layer from 10 km up to 40,
 * thickest halfway, as sky models have it (Bruneton's, Hillaire's): 15 km of
 * it straight up, which takes 2.5% of a high sun, an eighth of one 8° up and
 * half the sky's light in twilight, when the sun's rays come the length of
 * it. ?off=ozone for the sky without.
 */
const OZONE = off.includes("ozone") ? 0 : 1.49e-6;
const OZONE_FROM = 10_000;
const OZONE_TO = 40_000;

/** Of the light the haze takes out of a ray, the share it scatters on. */
const HAZE_ALBEDO = 0.92;

/**
 * How forward the haze scatters (Henyey-Greenstein's g), as the scene's haze
 * glows toward the sun.
 */
export const HAZE_FORWARD = 0.7;

/**
 * And the narrow lobe on top of that one (its g), with this share of the
 * light: the bright ring of air close round the sun or the moon, and what
 * makes a shaft of sun between clouds stand out looked up along. The
 * clouds' (PEAK in ../clouds/cloudNode.ts) is 0.9; in the haze that drew
 * too tight a spot, so this is halfway from the broad lobe to it.
 */
export const HAZE_PEAK = 0.8;
export const HAZE_PEAK_SHARE = 0.1;

/** Whether the haze has its narrow lobe: ?off=hazepeak for the look without. */
export const hazePeaked = !off.includes("hazepeak");

/** Of the light landing on it, what the land and sea send back up. */
export const GROUND = 0.1;

// The table: for each direction, by its height above the horizon and how far
// round from the sun it is, how much sunlight the air and the haze along it
// scatter toward the eye, each less its phase function (which is sharp
// toward the sun, where the table's coarse), and how much they'd scatter of
// an even light.

/** Directions across the table: round from the sun's bearing to opposite. */
export const BEARINGS = 16;

/**
 * And up it, from the horizon to overhead, closer together near the horizon,
 * where the sky changes fastest: row j is (j / (ELEVATIONS - 1))² of the way.
 */
export const ELEVATIONS = 32;

/** Values a direction: air, haze, even light, and one spare. */
export const CHANNELS = 4;

/** Steps along each direction's ray. */
const STEPS = 24;

// How much air a ray passes, from a height in a direction, comes up at
// every step of every direction. For air that thins by e every H metres, it's
// what a level path would pass at the ray's start, H·exp(-h / H) a metre,
// times a factor (Chapman's function) that depends on the ray's slant and
// only a little on the height: 1 straight up, about 35 along the horizon.
// One over it is nearly a straight line in the slant's cosine, so a small
// table of that, read between its entries, is close.

const SLANTS = 33;
const HEIGHTS = 12;

interface Columns {
  /** The height air thins by e over, m. */
  scale: number;
  /** One over the factor, by height then by the slant's cosine, 0..1. */
  inverse: Float32Array;
}

/** A ray's height, m, `distance` along it from `height` at slant `cosine`. */
function heightAlong(height: number, cosine: number, distance: number) {
  const r = EARTH + height;

  return (
    Math.sqrt(r * r + 2 * r * cosine * distance + distance * distance) - EARTH
  );
}

function columnsFor(scale: number): Columns {
  const inverse = new Float32Array(HEIGHTS * SLANTS);
  const steps = 96;

  for (let i = 0; i < HEIGHTS; i++) {
    const height = TOP * (i / (HEIGHTS - 1)) ** 2;
    const r = EARTH + height;
    // Twelve scale heights up there's nothing left.
    const top = r + 12 * scale;

    for (let j = 0; j < SLANTS; j++) {
      const cosine = j / (SLANTS - 1);

      const reach =
        -r * cosine + Math.sqrt(r * r * cosine * cosine + top * top - r * r);

      let sum = 0;

      for (let k = 0; k < steps; k++) {
        const distance = (reach * (k + 0.5)) / steps;

        sum += Math.exp(
          -(heightAlong(height, cosine, distance) - height) / scale
        );
      }

      inverse[i * SLANTS + j] = scale / ((sum * reach) / steps);
    }
  }

  return { scale, inverse };
}

/**
 * The air a ray passes from `height` up at slant `cosine` (0 level, 1
 * straight up), as metres of sea-level air.
 */
function columnUp({ scale, inverse }: Columns, height: number, cosine: number) {
  const row = Math.sqrt(Math.min(Math.max(height / TOP, 0), 1)) * (HEIGHTS - 1);
  const i = Math.min(Math.floor(row), HEIGHTS - 2);
  const column = Math.min(Math.max(cosine, 0), 1) * (SLANTS - 1);
  const j = Math.min(Math.floor(column), SLANTS - 2);
  const u = row - i;
  const v = column - j;
  const at = i * SLANTS + j;

  const factor =
    (inverse[at] * (1 - v) + inverse[at + 1] * v) * (1 - u) +
    (inverse[at + SLANTS] * (1 - v) + inverse[at + SLANTS + 1] * v) * u;

  return (scale * Math.exp(-height / scale)) / factor;
}

/**
 * The same for any slant: one that dips below level passes its lowest point
 * and climbs out again, unless the ground's in the way (Infinity).
 */
function column(columns: Columns, height: number, cosine: number) {
  if (cosine >= 0) return columnUp(columns, height, cosine);

  const lowest =
    (EARTH + height) * Math.sqrt(Math.max(1 - cosine * cosine, 0)) - EARTH;

  if (lowest < 0) return Infinity;

  return 2 * columnUp(columns, lowest, 0) - columnUp(columns, height, -cosine);
}

const air = columnsFor(AIR_HEIGHT);

// The ozone doesn't thin with height like that, but it's a layer a ray's
// length in can be had exactly: as shells, each of one thickness of ozone,
// and a ray's length inside a sphere is a square root.

const SHELLS = 10;

/** How thick the ozone is `height` m up, of its thickest. */
const ozoneAt = (height: number) =>
  Math.max(
    1 -
      Math.abs(height - (OZONE_FROM + OZONE_TO) / 2) /
        ((OZONE_TO - OZONE_FROM) / 2),
    0
  );

/** Each shell's outer radius from the Earth's centre, squared, m². */
const shellSquares = Float64Array.from(
  { length: SHELLS },
  (_, k) =>
    (EARTH + OZONE_FROM + ((OZONE_TO - OZONE_FROM) * (k + 1)) / SHELLS) ** 2
);

/** How thick the ozone is in each, of its thickest. */
const shellOzone = Float64Array.from({ length: SHELLS }, (_, k) =>
  ozoneAt(OZONE_FROM + ((OZONE_TO - OZONE_FROM) * (k + 0.5)) / SHELLS)
);

/**
 * Of a ray that passes the Earth's centre at the root of `nearest`, `middle`
 * m on from where it starts, the length inside the sphere of the root of
 * `square` round it.
 */
function inside(nearest: number, middle: number, square: number) {
  if (square <= nearest) return 0;

  const half = Math.sqrt(square - nearest);

  return Math.max(middle + half, 0) - Math.max(middle - half, 0);
}

/**
 * The ozone a ray passes from `height` at slant `cosine` (1 straight up,
 * under 0 dipping), as metres of it at its thickest. The ground's not in its
 * way: the air's column says when it is.
 */
export function ozoneColumn(height: number, cosine: number) {
  const r = EARTH + height;
  const nearest = r * r * (1 - cosine * cosine);
  const middle = -r * cosine;
  let within = inside(nearest, middle, (EARTH + OZONE_FROM) ** 2);
  let sum = 0;

  for (let k = 0; k < SHELLS; k++) {
    const under = within;

    within = inside(nearest, middle, shellSquares[k]);
    sum += shellOzone[k] * (within - under);
  }

  return sum;
}

/** The haze's columns, by the height it thins over: it's seldom changed. */
const hazes = new Map<number, Columns>();

function hazeColumns(scale: number) {
  let columns = hazes.get(scale);

  if (!columns) {
    columns = columnsFor(scale);
    hazes.set(scale, columns);
  }

  return columns;
}

/** The air the sky's worked out through. */
export interface Air {
  /**
   * What's taken out of the light a metre at sea level, as the visibility
   * has it (see ../haze.ts): the haze's, and the air's own with it.
   */
  haze: number;
  /** The height it thins by e over, m. */
  hazeHeight: number;
}

export interface SkyLight {
  /**
   * BEARINGS × ELEVATIONS × CHANNELS, by elevation then bearing: (air's
   * scattering, haze's, both of an even light, 0) along each direction.
   */
  table: Float32Array;
  /** The sun's light through the air, of what it is above it. */
  sun: number;
  /** The sky's light on level ground, as a share of the sun above the air. */
  sky: number;
  /**
   * The even light the air and haze are lit by besides the sun (the sky
   * around them, and the ground), as radiance: what `table`'s third value
   * scatters.
   */
  around: number;
}

/** The air's phase function, by the cosine of the angle from the sun. */
export const airPhase = (cosine: number) =>
  (3 / (16 * Math.PI)) * (1 + cosine * cosine);

/** Henyey-Greenstein's phase function, of forwardness g. */
const lobe = (cosine: number, g: number) =>
  (1 - g * g) / (4 * Math.PI * Math.pow(1 + g * g - 2 * g * cosine, 1.5));

/**
 * The haze's broad lobe alone, for what takes in a stretch of sky: the
 * narrow one's light is the same, and gathered into a few degrees a grid
 * of bearings can't find and a camera's whole view hardly holds.
 */
export const hazePhaseBroad = (cosine: number) => lobe(cosine, HAZE_FORWARD);

/** The haze's: its broad lobe and, with it, the narrow one. */
function hazePhase(cosine: number) {
  const broad = hazePhaseBroad(cosine);

  return hazePeaked
    ? broad * (1 - HAZE_PEAK_SHARE) + lobe(cosine, HAZE_PEAK) * HAZE_PEAK_SHARE
    : broad;
}

/** The sun's disc is half a degree across: it sets over this, radians. */
const DISC = (0.27 * Math.PI) / 180;

/** Elevation of the table's row `j`, radians. */
export const elevationOf = (j: number) =>
  (Math.PI / 2) * (j / (ELEVATIONS - 1)) ** 2;

/** Of each of the table's columns, the cosine of its bearing from the sun's. */
const bearingCosines = Float64Array.from({ length: BEARINGS }, (_, i) =>
  Math.cos((Math.PI * i) / (BEARINGS - 1))
);

/** Of each of its rows, the cosine and sine of its elevation. */
const rowCosines = Float64Array.from({ length: ELEVATIONS }, (_, j) =>
  Math.cos(elevationOf(j))
);

const rowSines = Float64Array.from({ length: ELEVATIONS }, (_, j) =>
  Math.sin(elevationOf(j))
);

/** A row of the table being added up. */
const fromAir = new Float64Array(BEARINGS);
const fromHaze = new Float64Array(BEARINGS);

/**
 * The sky with the sun `altitude` degrees up (or down: the sky's lit for a
 * while after it sets) through `air`.
 */
export function skyLight(
  altitude: number,
  { haze: reported, hazeHeight }: Air
): SkyLight {
  const haze = airShared ? Math.max(reported - AIR, 0) : reported;
  const mist = hazeColumns(hazeHeight);
  const up = (altitude * Math.PI) / 180;
  const sunX = Math.cos(up);
  const sunY = Math.sin(up);

  /** Optical depth from `height` toward where the slant's `cosine` is. */
  const depth = (height: number, cosine: number) => {
    const through = column(air, height, cosine);

    // Behind the Earth, whatever the haze.
    if (through === Infinity) return Infinity;

    return (
      AIR * through +
      haze * column(mist, height, cosine) +
      (OZONE && OZONE * ozoneColumn(height, cosine))
    );
  };

  const table = new Float32Array(BEARINGS * ELEVATIONS * CHANNELS);

  for (let j = 0; j < ELEVATIONS; j++) {
    const elevation = elevationOf(j);
    const rise = Math.sin(elevation);
    const run = Math.cos(elevation);

    // To where the ray leaves the air.
    const reach =
      -EARTH * rise +
      Math.sqrt(EARTH * EARTH * rise * rise + TOP * TOP + 2 * EARTH * TOP);

    let through = 1;
    let even = 0;
    let last = 0;

    fromAir.fill(0);
    fromHaze.fill(0);

    // How high a step is, and so what air it's in, is the same whichever
    // way the ray's facing. Only the sun's angle to it isn't. (A ray at a
    // time, working it all out for each, was 4 ms every tick of the clock.)
    for (let k = 0; k < STEPS; k++) {
      // Short steps first, where the haze is.
      const next = reach * ((k + 1) / STEPS) ** 3;
      const middle = (last + next) / 2;
      const length = next - last;

      last = next;

      // From the Earth's centre, the eye being on its surface.
      const along = run * middle;
      const y = EARTH + rise * middle;
      const r = Math.sqrt(along * along + y * y);
      const height = Math.max(r - EARTH, 0);

      const byAir = AIR * Math.exp(-height / AIR_HEIGHT);
      const byHaze = haze * Math.exp(-height / hazeHeight);
      const taken = byAir + byHaze + OZONE * ozoneAt(height);

      if (taken * length < 1e-9) continue;

      // What the step scatters toward the eye of what reaches it, and
      // what's left of that by the time it gets here.
      const kept = Math.exp(-taken * length);
      const shown = (through * (1 - kept)) / taken;

      through *= kept;
      even += (byAir + byHaze * HAZE_ALBEDO) * shown;

      for (let i = 0; i < BEARINGS; i++) {
        const sunCosine = (along * bearingCosines[i] * sunX + y * sunY) / r;
        const lit = Math.exp(-depth(height, sunCosine));

        fromAir[i] += byAir * lit * shown;
        fromHaze[i] += byHaze * HAZE_ALBEDO * lit * shown;
      }
    }

    for (let i = 0; i < BEARINGS; i++) {
      const at = (j * BEARINGS + i) * CHANNELS;

      table[at] = fromAir[i];
      table[at + 1] = fromHaze[i];
      table[at + 2] = even;
    }
  }

  // The sun through the air, fading as its disc crosses the horizon.
  const above = Math.min(Math.max((up + DISC) / (2 * DISC), 0), 1);
  const sun = above * Math.exp(-depth(0, Math.max(sunY, 0)));

  // What the sky sheds on level ground: its radiance times the sine of its
  // elevation, over the dome. The table's rows aren't evenly spaced.
  let once = 0;
  let evenly = 0;

  for (let j = 0; j < ELEVATIONS; j++) {
    const elevation = elevationOf(j);

    const span =
      (elevationOf(Math.min(j + 1, ELEVATIONS - 1)) -
        elevationOf(Math.max(j - 1, 0))) /
      2;

    const solid = Math.cos(elevation) * Math.sin(elevation) * span;

    for (let i = 0; i < BEARINGS; i++) {
      const bearing = (Math.PI * i) / (BEARINGS - 1);

      // Both sides of the sun; the end columns are half a step each.
      const width =
        ((i === 0 || i === BEARINGS - 1 ? 1 : 2) * Math.PI) / (BEARINGS - 1);

      const cosine =
        Math.cos(elevation) * Math.cos(bearing) * sunX +
        Math.sin(elevation) * sunY;

      const at = (j * BEARINGS + i) * CHANNELS;

      once +=
        (table[at] * airPhase(cosine) +
          table[at + 1] * hazePhaseBroad(cosine)) *
        solid *
        width;

      evenly += table[at + 2] * solid * width;
    }
  }

  // Light scattered more than once, roughly: the air's lit too by the sky
  // around it and the ground under it, evenly. The sky's own share of that
  // comes back round, so it's solved for: sky = once + around · evenly, and
  // around = ((1 + GROUND) · sky + GROUND · the sun on the ground) / 2π.
  const ground = GROUND * sun * Math.max(sunY, 0);
  const back = ((1 + GROUND) * evenly) / (2 * Math.PI);
  const sky = (once + (ground * evenly) / (2 * Math.PI)) / (1 - back);
  const around = ((1 + GROUND) * sky + ground) / (2 * Math.PI);

  return { table, sun, sky, around };
}

/** The sky's radiance toward a row and column of `light`'s table. */
export function radianceAt(
  light: SkyLight,
  altitude: number,
  row: number,
  bearing: number
) {
  const up = (altitude * Math.PI) / 180;

  const cosine =
    rowCosines[row] * bearingCosines[bearing] * Math.cos(up) +
    rowSines[row] * Math.sin(up);

  const at = (row * BEARINGS + bearing) * CHANNELS;

  return (
    light.table[at] * airPhase(cosine) +
    light.table[at + 1] * hazePhase(cosine) +
    light.table[at + 2] * light.around
  );
}
