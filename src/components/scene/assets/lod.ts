// Fine to coarse. The last level is unconditional. An impostor is a
// relightable card and can only be followed by an explicit cull.
interface Level<Id extends string> {
  id: Id;
  kind: "mesh" | "impostor" | "cull";
}

type Projected = {
  /** Projected extent in the lens's pixels, exclusive unless includeMin is set. */
  minPixels?: number;
  includeMin?: boolean;
  maxMetresPerPixel?: never;
  maxDistance?: never;
};

type Metric = {
  minPixels?: never;
  includeMin?: never;
  /** Both limits are exclusive. Distance is in metres, pixels are CSS. */
  maxMetresPerPixel?: number;
  maxDistance?: number;
};

/** The browser and offline baker inspect the same cuts as the renderer. */
export interface LOD<Id extends string> {
  readonly levels: readonly Readonly<Level<Id> & (Projected | Metric)>[];
}

interface PixelLOD<Id extends string> extends LOD<Id> {
  /** Smallest cut first, as displayed in the model browser. */
  readonly thresholds: readonly number[];
  selectPixels(pixels: number): Id;
  /** Compare in world units without rounding a quotient at a boundary. */
  selectExtent(extent: number, metresPerPixel: number): Id;
  /** Invert the last mesh cut for a conservative cell or instance test.
   * Use the largest feature in the cell and the same pixel units as the cut. */
  meshDistance(extent: number, focalPixels: number): number;
  /** Compile once. The caller keeps the previous request per subject and view. */
  withHysteresis(marginPixels: number): (pixels: number, previous?: Id) => Id;
}

export interface MetricLOD<Id extends string> extends LOD<Id> {
  /** Conservative bound for skipping whole chunks and sizing mesh pools. */
  readonly meshReach: number;
  select(distance: number, pixelAngle: number): Id;
  selectSquared(distanceSquared: number, pixelAngle: number, scale: number): Id;
}

/** Compile once per asset. IDs address the owning batcher's draws, which
 * also decide how to fall back if a chosen representation isn't resident. */
export function compileLOD<Id extends string>(
  levels: readonly [Level<Id> & Projected & Metric]
): PixelLOD<Id> & MetricLOD<Id>;
export function compileLOD<Id extends string>(
  levels: readonly (Level<Id> & Projected)[]
): PixelLOD<Id>;
export function compileLOD<Id extends string>(
  levels: readonly (Level<Id> & Metric)[]
): MetricLOD<Id>;
export function compileLOD<Id extends string>(
  levels: readonly (Level<Id> & (Projected | Metric))[]
) {
  if (levels[0]?.kind !== "mesh")
    throw new RangeError("LOD must start with a mesh");

  const ids = new Set<Id>();
  const last = levels.length - 1;
  const projected: { id: Id; pixels: number; inclusive: boolean }[] = [];
  const cuts: { id: Id; metres: number; distance: number }[] = [];
  let meshReach = 0;
  let meshPixels = 0;

  for (let i = 0; i <= last; i++) {
    const { id, kind, minPixels, includeMin, maxMetresPerPixel, maxDistance } =
      levels[i];

    if (!id || ids.has(id)) throw new RangeError("LOD needs unique IDs");
    ids.add(id);

    if (
      (kind === "cull" && i !== last) ||
      (i > 0 && levels[i - 1].kind === "impostor" && kind !== "cull")
    )
      throw new RangeError("Expected meshes, optional impostor, optional cull");

    for (const limit of [minPixels, maxMetresPerPixel, maxDistance])
      if (limit !== undefined && !(limit > 0 && Number.isFinite(limit)))
        throw new RangeError("LOD limits must be finite and positive");

    const metric = maxMetresPerPixel !== undefined || maxDistance !== undefined;

    if (includeMin !== undefined && minPixels === undefined)
      throw new RangeError("includeMin requires a projected size cut");

    if (i === last) {
      if (metric || minPixels !== undefined)
        throw new RangeError("The last LOD must be unconditional");

      if (kind === "mesh") {
        meshReach = Infinity;
        meshPixels = 0;
      }

      break;
    }

    if (minPixels !== undefined) {
      if (metric || cuts.length)
        throw new RangeError("Cannot mix projected and metric LOD cuts");

      if (i > 0 && minPixels >= projected[i - 1].pixels)
        throw new RangeError("Projected LOD sizes must decrease");

      if (kind === "mesh") meshPixels = minPixels;
      projected.push({ id, pixels: minPixels, inclusive: includeMin ?? false });
      continue;
    }

    if (projected.length || !metric)
      throw new RangeError("Use one unit and a limit for every LOD cut");

    const metres = maxMetresPerPixel ?? Infinity;
    const distance = maxDistance ?? Infinity;
    const previous = cuts[i - 1];

    if (
      previous &&
      (metres < previous.metres ||
        distance < previous.distance ||
        (metres === previous.metres && distance === previous.distance))
    )
      throw new RangeError("Metric LOD ranges must expand");

    if (kind === "mesh") meshReach = distance;
    cuts.push({ id, metres, distance });
  }

  const fallback = levels[last].id;

  function selectExtent(extent: number, metresPerPixel: number) {
    for (let i = 0; i < projected.length; i++) {
      const { id, pixels, inclusive } = projected[i];
      const limit = metresPerPixel * pixels;

      if (inclusive ? extent >= limit : extent > limit) return id;
    }

    return fallback;
  }

  function selectPixels(pixels: number) {
    return selectExtent(pixels, 1);
  }

  return {
    levels: Object.freeze(levels.map((level) => Object.freeze({ ...level }))),
    thresholds: Object.freeze(projected.map((cut) => cut.pixels).reverse()),
    meshReach,
    selectPixels,
    selectExtent,
    meshDistance(extent: number, focalPixels: number) {
      return meshPixels ? (extent * focalPixels) / meshPixels : Infinity;
    },
    withHysteresis(marginPixels: number) {
      // Every boundary must still be reachable at zero projected size.
      const smallest = projected.at(-1)?.pixels ?? Infinity;

      if (!(marginPixels >= 0 && marginPixels < smallest))
        throw new RangeError(
          "LOD margin must be nonnegative and below the smallest cut"
        );

      return (pixels: number, previous?: Id) => {
        if (previous === undefined) return selectPixels(pixels);

        // Require extra size to enter a finer level. At the previous
        // level and below, hold until the view clears the lower edge.
        let shift = marginPixels;

        for (let i = 0; i < projected.length; i++) {
          const { id, pixels: cut, inclusive } = projected[i];

          if (id === previous) shift = -marginPixels;

          if (inclusive ? pixels >= cut + shift : pixels > cut + shift)
            return id;
        }

        return fallback;
      };
    },
    select(distance: number, pixelAngle: number) {
      const metres = distance * pixelAngle;

      for (let i = 0; i < cuts.length; i++) {
        const cut = cuts[i];

        if (metres < cut.metres && distance < cut.distance) return cut.id;
      }

      return fallback;
    },
    selectSquared(distanceSquared: number, pixelAngle: number, scale: number) {
      // Scale only the projected-size cut. Preserve the order of operations
      // at equality, and avoid a square root for every surveyed instance.
      for (let i = 0; i < cuts.length; i++) {
        const cut = cuts[i];
        const range = Math.min(cut.distance, (cut.metres * scale) / pixelAngle);

        if (distanceSquared < range * range) return cut.id;
      }

      return fallback;
    },
  };
}
