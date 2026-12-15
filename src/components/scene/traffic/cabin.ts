import {
  BLACK_ROOF,
  Coachwork,
  TINT,
  GLASS,
  PAINT,
  TRIM,
  type Point,
} from "./coachwork";
import type { Profile, Station } from "./carProfiles";

// Monotone Hermite slopes keep the roof tangent through each station and
// flatten it at its highest point. A steep tailgate stays inside the ends.
function heightAt(roof: Station[], i: number, t: number, field: 1 | 2 | 3) {
  const slope = (j: number) =>
    (roof[j + 1][field] - roof[j][field]) / (roof[j + 1][0] - roof[j][0]);

  const tangent = (j: number) => {
    if (!j) return slope(0);

    if (j === roof.length - 1) return slope(j - 1);

    const a = slope(j - 1),
      c = slope(j);

    return a * c > 0 ? (2 * a * c) / (a + c) : 0;
  };

  const a = roof[i],
    c = roof[i + 1],
    span = c[0] - a[0];

  return (
    a[field] +
    (c[field] - a[field]) * t * t * (3 - 2 * t) +
    span * t * (1 - t) * ((1 - t) * tangent(i) - t * tangent(i + 1))
  );
}

export function cabin(
  b: Coachwork,
  p: Profile,
  belt: (z: number) => number,
  side: (z: number) => number
) {
  const { roof, rake } = p;
  const sections: Point[][] = [];
  const finishes: number[][] = [];

  for (let i = 0; i < roof.length; i++) {
    const a = roof[i],
      c = roof[i + 1] ?? a;

    const steps =
      b.detail && c !== a
        ? Math.min(5, Math.ceil((c[0] - a[0]) / (p.roofStep ?? 0.117)))
        : 1;

    const panel = a[4];

    const tint =
      panel === "paint"
        ? PAINT
        : panel === "post"
          ? TRIM
          : panel === "tint"
            ? TINT
            : GLASS;

    const top =
      a[5] === "seal" ? TRIM : a[5] ? GLASS : p.blackRoof ? BLACK_ROOF : PAINT;

    for (let j = 0; j < steps; j++) {
      const t = j / steps;

      const sample = (field: 1 | 2 | 3) =>
        j ? heightAt(roof, i, t, field) : a[field];

      const z = a[0] + (c[0] - a[0]) * t;
      const shift = (a[6] ?? 0) * (1 - t) + (c[6] ?? 0) * t;

      const h = sample(1),
        base = belt(z) - 0.012;

      const gap = h - base;
      const cap = h - Math.min(0.047, gap * 0.16);

      const bottom = Math.max(
        base + gap * 0.044,
        Math.min(cap - gap * 0.095, sample(2))
      );

      const head = Math.max(
        bottom + gap * 0.024,
        Math.min(cap - gap * 0.033, sample(3))
      );

      const inset = Math.min(p.bow ? 0.026 : 0.018, gap * 0.027);
      const foot = side(z) - (p.bow ? 0.079 + 0.008 * z * z : 0.072);

      const at = (y: number, offset = 0, depth = 0): Point => [
        foot - rake * (y - base) - depth,
        y,
        z + offset,
      ];

      const shoulder = at(cap, shift);
      const rail = Math.min(0.066, gap * 0.176);
      const edge = shoulder[0] - rail;
      // A narrower black gasket follows both edges of the aperture.
      const trim = panel === "paint" ? PAINT : TRIM;

      const flank: Point[] = b.detail
        ? [
            at(base),
            at(bottom - inset),
            at(bottom, 0, 0.005),
            at(head, shift, 0.005),
            at(head + inset, shift),
            shoulder,
            [edge, h - 0.021 * Math.min(1, gap / 0.18), z + shift],
            [edge - 0.037, h - 0.012 * Math.min(1, gap / 0.18), z + shift],
          ]
        : [at(base), at(bottom), at(head, shift), [edge, h, z + shift]];

      const railTone = p.darkRails && a[5] ? TRIM : PAINT;
      const pillar = p.darkPillars && a[5] && z > 0 ? TRIM : PAINT;

      const tones = b.detail
        ? [PAINT, trim, tint, trim, pillar, railTone, a[5] ? TRIM : PAINT, top]
        : [PAINT, tint, railTone, top];

      // A bowed screen catches the sky across its width. Keep only the
      // centre sample at medium distance, with the same curved outline.
      let bow = 0;

      if (p.bow) {
        bow =
          z > 0
            ? p.bow[0] * Math.min(1, z / 0.9)
            : -p.bow[1] * Math.max(0, (-z - 0.95) / 1.1);

        if (b.detail) {
          for (const t of [0.75, 0.44]) {
            flank.push([
              t * (edge - 0.037),
              h - 0.012 * t * t,
              z + shift + bow * (1 - t * t),
            ]);
            tones.push(top);
          }
        }
      }

      const outer = flank.toReversed().map(([x, y, z]): Point => [-x, y, z]);

      const sill = b.detail ? 2 : 1;
      b.sideGlass(flank[sill], flank[sill + 1]);
      b.sideGlass(outer.at(-sill - 1)!, outer.at(-sill - 2)!);

      sections.push([...flank, [0, h, z + shift + bow], ...outer]);
      finishes.push([...tones, ...tones.toReversed(), TRIM]);
    }
  }

  b.cap(sections[0], PAINT, true);

  for (let i = 1; i < sections.length; i++)
    b.skin(sections[i - 1], sections[i], finishes[i - 1]);
  b.cap(sections.at(-1)!, PAINT);
}
