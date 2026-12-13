// npx jiti scripts/trees/occupancy.ts [--frames]
// Source texels passing the shader's alpha test. Counts are before
// compression, filtering, view blending, reprojection and occlusion.
import {
  ATLAS_WIDTH,
  atlasCorner,
  bakeAtlas,
  CUT,
  FRAME,
  FRAMES,
  LEVELS,
} from "../../src/components/scene/trees/impostor";
import { SPECIES, VARIANTS } from "../../src/components/scene/trees/species";
import {
  stem,
  shoulder,
  crown,
  tip,
  spread,
} from "../../src/components/scene/trees/cards";

const levels = bakeAtlas();
const frames = process.argv.includes("--frames");

console.log(
  "species,mip,variant,i,j,texels,visible,fillPercent,outsideHex,outsideTriangle"
);

for (const [kind, species] of SPECIES.entries()) {
  for (const [mip, bytes] of levels.entries()) {
    const size = FRAME >> mip;
    const cutoff = 255 * (CUT[0] + ((CUT[1] - CUT[0]) * mip) / (LEVELS - 1));
    let total = 0;
    let lost = 0;
    let missing = 0;

    const report = (
      id: string,
      count: number,
      solid: number,
      clipped: number,
      outside: number
    ) =>
      console.log(
        [
          species.name,
          mip,
          id,
          count,
          solid,
          ((100 * solid) / count).toFixed(2),
          clipped,
          outside,
        ].join(",")
      );

    for (let variant = 0; variant < VARIANTS; variant++) {
      const [left, bottom] = atlasCorner(kind * VARIANTS + variant);

      for (let j = 0; j < FRAMES; j++) {
        for (let i = 0; i < FRAMES; i++) {
          let solid = 0;
          let clipped = 0;
          let outside = 0;

          for (let y = 0; y < size; y++) {
            const row =
              ((bottom + j) * size + y) * (ATLAS_WIDTH >> mip) +
              (left + i) * size;

            const at = (2 * y + 1) / size - 1;

            const width =
              stem + (crown - stem) * Math.min(1, (at + 1) / (1 + shoulder));

            const triangle = (spread * (at - tip)) / (1 - tip);

            for (let x = 0; x < size; x++) {
              if (bytes[(row + x) * 4 + 3] <= cutoff) continue;
              solid++;
              const across = Math.abs((2 * x + 1) / size - 1);

              if (across > width) clipped++;

              if (across > triangle) outside++;
            }
          }

          if (frames)
            report(
              [variant, i, j].join(","),
              size * size,
              solid,
              clipped,
              outside
            );
          total += solid;
          lost += clipped;
          missing += outside;
        }
      }
    }

    if (!frames)
      report(
        "all,*,*",
        VARIANTS * FRAMES ** 2 * size ** 2,
        total,
        lost,
        missing
      );
  }
}
